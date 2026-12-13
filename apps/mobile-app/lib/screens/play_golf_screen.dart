import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../core/theme/editorial_theme.dart';
import '../services/play_golf_service.dart';
import 'my_rounds_screen.dart';

enum _PlayGolfView { hub, normalSetup, miniCreate, miniJoin, tourLobby, liveScorecard }

class PlayGolfScreen extends StatefulWidget {
  final String? initialMiniId;
  final String? initialRoundId;
  final String? currentUserId;

  const PlayGolfScreen({
    super.key,
    this.initialMiniId,
    this.initialRoundId,
    this.currentUserId,
  });

  @override
  State<PlayGolfScreen> createState() => _PlayGolfScreenState();
}

class _PlayGolfScreenState extends State<PlayGolfScreen> {
  final PlayGolfService _service = PlayGolfService.instance;

  _PlayGolfView _view = _PlayGolfView.hub;
  bool _loading = true;
  bool _submitting = false;

  List<PlayGolfCourse> _courses = [];
  List<Map<String, dynamic>> _rounds = [];
  List<Map<String, dynamic>> _minis = [];

  // Normal Round setup
  PlayGolfCourse? _selectedCourse;
  String _holesMode = 'FULL_18';

  // Mini Tournament setup
  final TextEditingController _miniNameCtrl = TextEditingController();
  String _miniFormat = 'STROKE_PLAY';
  int _miniMaxPlayers = 16;
  bool _scheduleLater = false;
  DateTime? _scheduledDate;
  TimeOfDay? _scheduledTime;

  // Join with code
  final TextEditingController _joinCodeCtrl = TextEditingController();
  Map<String, dynamic>? _lookupMini;
  bool _lookingUp = false;
  String? _lookupError;

  // Active Tour Lobby or Scorecard
  Map<String, dynamic>? _activeMini;
  Map<String, dynamic>? _activeRound;
  bool _isMiniScorecard = false;
  final Map<int, int> _holeScores = {};
  int _currentHoleIdx = 0;

  @override
  void initState() {
    super.initState();
    _courses = _service.cachedCourses;
    if (_service.sessions != null) {
      _rounds = _service.sessions!.rounds;
      _minis = _service.sessions!.minis;
      _loading = false;
    }
    _service.addListener(_onSessionsChanged);
    _bootstrap();
  }

  @override
  void dispose() {
    _service.removeListener(_onSessionsChanged);
    _miniNameCtrl.dispose();
    _joinCodeCtrl.dispose();
    super.dispose();
  }

  void _onSessionsChanged() {
    final snap = _service.sessions;
    if (snap != null && mounted) {
      setState(() {
        _rounds = snap.rounds;
        _minis = snap.minis;
      });
    }
  }

  Future<void> _bootstrap() async {
    try {
      final results = await Future.wait([
        _service.listCourses(),
        _service.fetchMySessions(force: true),
      ]);
      if (!mounted) return;
      final courses = results[0] as List<PlayGolfCourse>;
      final snap = results[1] as PlayGolfSessionsSnapshot;
      setState(() {
        _courses = courses;
        if (_selectedCourse == null && courses.isNotEmpty) {
          _selectedCourse = courses.first;
        }
        _rounds = snap.rounds;
        _minis = snap.minis;
        _loading = false;
      });

      if (widget.initialMiniId != null) {
        await _openMiniById(widget.initialMiniId!);
      } else if (widget.initialRoundId != null) {
        await _openRoundById(widget.initialRoundId!);
      }
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  Map<String, dynamic>? get _ongoingRound {
    for (final r in _rounds) {
      if ((r['status'] ?? '').toString().toUpperCase() == 'IN_PROGRESS') return r;
    }
    return null;
  }

  Map<String, dynamic>? get _ongoingMini {
    for (final m in _minis) {
      if ((m['status'] ?? '').toString().toUpperCase() == 'IN_PROGRESS') return m;
    }
    return null;
  }

  List<Map<String, dynamic>> get _upcomingMinis => _minis
      .where((m) => (m['status'] ?? '').toString().toUpperCase() == 'LOBBY')
      .toList();

  void _showSnack(String msg, {bool error = false}) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(msg, style: EditorialText.sans(size: 13, color: Colors.white)),
        backgroundColor: error ? EditorialColors.danger : EditorialColors.forest,
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
      ),
    );
  }

  String _extractDioError(Object e, String fallback) {
    if (e is DioException) {
      final data = e.response?.data;
      if (data is Map && data['message'] != null) {
        final m = data['message'];
        return m is List ? m.join(' ') : m.toString();
      }
    }
    return fallback;
  }

  Future<void> _openRoundById(String id) async {
    setState(() => _loading = true);
    try {
      final detail = await _service.getRound(id);
      _loadScorecardState(detail, isMini: false);
    } catch (e) {
      _showSnack(_extractDioError(e, 'Could not load round'), error: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _openMiniById(String id) async {
    setState(() => _loading = true);
    try {
      final detail = await _service.getMiniTournament(id);
      if (!mounted) return;
      final status = (detail['status'] ?? '').toString().toUpperCase();
      if (status == 'IN_PROGRESS') {
        _loadScorecardState(detail, isMini: true);
      } else {
        setState(() {
          _activeMini = detail;
          _view = _PlayGolfView.tourLobby;
        });
      }
    } catch (e) {
      _showSnack(_extractDioError(e, 'Could not load tournament lobby'), error: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _loadScorecardState(Map<String, dynamic> detail, {required bool isMini}) {
    _holeScores.clear();
    final rawScores = detail['scores'] ?? detail['myScores'];
    if (rawScores is Map) {
      rawScores.forEach((k, v) {
        final h = int.tryParse(k.toString());
        final s = v is num ? v.toInt() : int.tryParse(v.toString());
        if (h != null && s != null && s > 0) _holeScores[h] = s;
      });
    }
    setState(() {
      _isMiniScorecard = isMini;
      if (isMini) {
        _activeMini = detail;
      } else {
        _activeRound = detail;
      }
      _currentHoleIdx = 0;
      _view = _PlayGolfView.liveScorecard;
    });
  }

  Future<void> _handleStartNormalRound() async {
    if (_selectedCourse == null || _submitting) return;
    bool forfeitExisting = false;
    if (_ongoingRound != null || _ongoingMini != null) {
      final ok = await showEditorialConfirmSheet(
        context: context,
        icon: Icons.warning_amber_rounded,
        title: 'Replace Ongoing Game?',
        message: 'You already have an ongoing game. Starting a new round will close your current ongoing session.',
        confirmLabel: 'Start New Round',
        destructive: true,
      );
      if (ok != true) return;
      forfeitExisting = true;
    }

    setState(() => _submitting = true);
    try {
      final created = await _service.startRound(
        courseId: _selectedCourse!.id,
        holesMode: _holesMode,
        forfeitCurrent: forfeitExisting,
      );
      _loadScorecardState(created, isMini: false);
    } catch (e) {
      _showSnack(_extractDioError(e, 'Unable to start round'), error: true);
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Future<void> _handleCreateMini() async {
    if (_selectedCourse == null || _miniNameCtrl.text.trim().isEmpty || _submitting) return;
    String? scheduledIso;
    if (_scheduleLater) {
      if (_scheduledDate == null || _scheduledTime == null) {
        _showSnack('Select both a date and tee-off time for scheduled tours.', error: true);
        return;
      }
      final dt = DateTime(
        _scheduledDate!.year,
        _scheduledDate!.month,
        _scheduledDate!.day,
        _scheduledTime!.hour,
        _scheduledTime!.minute,
      );
      scheduledIso = dt.toIso8601String();
    }

    setState(() => _submitting = true);
    try {
      final created = await _service.createMiniTournament(
        name: _miniNameCtrl.text.trim(),
        courseId: _selectedCourse!.id,
        holesMode: _holesMode,
        format: _miniFormat,
        maxPlayers: _miniMaxPlayers,
        scheduledAtIso: scheduledIso,
      );
      if (!mounted) return;
      setState(() {
        _activeMini = created;
        _view = _PlayGolfView.tourLobby;
      });
      _showSnack('Mini Tournament created! Share code ${created['code'] ?? ''}');
    } catch (e) {
      _showSnack(_extractDioError(e, 'Unable to create mini tournament'), error: true);
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  String _formatJoinCode(String raw) {
    final clean = raw.toUpperCase().replaceAll(RegExp(r'[^A-Z0-9]'), '');
    if (clean.length <= 2) return clean;
    final prefix = clean.substring(0, 2);
    final rest = clean.substring(2, clean.length.clamp(2, 8));
    return '$prefix-$rest';
  }

  Future<void> _lookupJoinCode(String formatted) async {
    if (formatted.length < 9) {
      setState(() {
        _lookupMini = null;
        _lookupError = null;
      });
      return;
    }
    setState(() {
      _lookingUp = true;
      _lookupError = null;
    });
    try {
      final found = await _service.lookupMiniByCode(formatted);
      if (!mounted) return;
      setState(() {
        _lookupMini = found;
        _lookingUp = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _lookupMini = null;
        _lookupError = _extractDioError(e, 'Tournament code not found');
        _lookingUp = false;
      });
    }
  }

  Future<void> _handleJoinMini() async {
    if (_lookupMini == null || _submitting) return;
    bool forfeitExisting = false;
    final isOngoingTarget = (_lookupMini!['status'] ?? '').toString().toUpperCase() == 'IN_PROGRESS';
    if (isOngoingTarget && (_ongoingRound != null || _ongoingMini != null)) {
      final ok = await showEditorialConfirmSheet(
        context: context,
        icon: Icons.warning_amber_rounded,
        title: 'Forfeit Current Game?',
        message: 'This tournament is already ongoing. Joining will withdraw you from your current active game.',
        confirmLabel: 'Forfeit & Join',
        destructive: true,
      );
      if (ok != true) return;
      forfeitExisting = true;
    }

    setState(() => _submitting = true);
    try {
      final joined = await _service.joinMiniByCode(
        _joinCodeCtrl.text.trim(),
        forfeitCurrent: forfeitExisting,
      );
      if (!mounted) return;
      if ((joined['status'] ?? '').toString().toUpperCase() == 'IN_PROGRESS') {
        _loadScorecardState(joined, isMini: true);
      } else {
        setState(() {
          _activeMini = joined;
          _view = _PlayGolfView.tourLobby;
        });
      }
      _showSnack('Joined ${joined['name'] ?? 'Mini Tournament'}!');
    } catch (e) {
      _showSnack(_extractDioError(e, 'Unable to join tournament'), error: true);
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Future<void> _showCoursePicker() async {
    String query = '';
    final picked = await showModalBottomSheet<PlayGolfCourse>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) {
        return StatefulBuilder(
          builder: (ctx, setModalState) {
            final filtered = _courses.where((c) {
              if (query.trim().isEmpty) return true;
              final q = query.toLowerCase();
              return c.name.toLowerCase().contains(q) || c.location.toLowerCase().contains(q);
            }).toList();

            return Container(
              height: MediaQuery.of(ctx).size.height * 0.80,
              decoration: const BoxDecoration(
                color: EditorialColors.cream,
                borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
              ),
              padding: const EdgeInsets.fromLTRB(20, 12, 20, 16),
              child: Column(
                children: [
                  Container(
                    width: 40,
                    height: 4,
                    decoration: BoxDecoration(
                      color: EditorialColors.border(0.20),
                      borderRadius: BorderRadius.circular(99),
                    ),
                  ),
                  const SizedBox(height: 16),
                  Text('Choose a Golf Course', style: EditorialText.serif(size: 20)),
                  const SizedBox(height: 12),
                  TextField(
                    onChanged: (v) => setModalState(() => query = v),
                    decoration: InputDecoration(
                      hintText: 'Search courses or cities...',
                      prefixIcon: const Icon(Icons.search_rounded, color: EditorialColors.moss),
                      filled: true,
                      fillColor: EditorialColors.paper,
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(16),
                        borderSide: BorderSide(color: EditorialColors.border(0.12)),
                      ),
                      enabledBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(16),
                        borderSide: BorderSide(color: EditorialColors.border(0.12)),
                      ),
                    ),
                  ),
                  const SizedBox(height: 12),
                  Expanded(
                    child: ListView.separated(
                      itemCount: filtered.length,
                      separatorBuilder: (_, __) => const SizedBox(height: 8),
                      itemBuilder: (_, i) {
                        final c = filtered[i];
                        final selected = _selectedCourse?.id == c.id;
                        return InkWell(
                          onTap: () => Navigator.of(ctx).pop(c),
                          borderRadius: BorderRadius.circular(18),
                          child: Container(
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              color: selected ? EditorialColors.lime.withOpacity(0.25) : EditorialColors.paper,
                              borderRadius: BorderRadius.circular(18),
                              border: Border.all(
                                color: selected ? EditorialColors.forest : EditorialColors.border(0.10),
                              ),
                            ),
                            child: Row(
                              children: [
                                CourseLogoAvatar(logoUrl: c.clubLogo, name: c.name, size: 44),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        c.name,
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: EditorialText.sans(size: 14, weight: FontWeight.w700),
                                      ),
                                      const SizedBox(height: 2),
                                      Text(
                                        '${c.location} · Par ${c.par}${c.slopeRating != null ? ' · Slope ${c.slopeRating}' : ''}',
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: EditorialText.sans(
                                          size: 12,
                                          color: EditorialColors.forest.withOpacity(0.65),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                if (selected)
                                  const Icon(Icons.check_circle_rounded, color: EditorialColors.forest),
                              ],
                            ),
                          ),
                        );
                      },
                    ),
                  ),
                ],
              ),
            );
          },
        );
      },
    );
    if (picked != null && mounted) {
      setState(() => _selectedCourse = picked);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: EditorialColors.cream,
      appBar: AppBar(
        backgroundColor: EditorialColors.cream,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_ios_new_rounded, size: 18),
          onPressed: () {
            if (_view != _PlayGolfView.hub && widget.initialMiniId == null && widget.initialRoundId == null) {
              setState(() => _view = _PlayGolfView.hub);
            } else {
              Navigator.of(context).pop();
            }
          },
        ),
        title: Text(_titleForView(), style: EditorialText.serif(size: 20)),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator(color: EditorialColors.forest))
          : _buildBody(),
    );
  }

  String _titleForView() {
    switch (_view) {
      case _PlayGolfView.normalSetup:
        return 'Start a Round';
      case _PlayGolfView.miniCreate:
        return 'Create Mini Tour';
      case _PlayGolfView.miniJoin:
        return 'Join Mini Tour';
      case _PlayGolfView.tourLobby:
        return 'Tour Lobby';
      case _PlayGolfView.liveScorecard:
        return 'Live Scorecard';
      case _PlayGolfView.hub:
        return 'Play Golf';
    }
  }

  Widget _buildBody() {
    switch (_view) {
      case _PlayGolfView.normalSetup:
        return _buildNormalSetup();
      case _PlayGolfView.miniCreate:
        return _buildMiniCreate();
      case _PlayGolfView.miniJoin:
        return _buildMiniJoin();
      case _PlayGolfView.tourLobby:
        return _buildTourLobby();
      case _PlayGolfView.liveScorecard:
        return _buildLiveScorecard();
      case _PlayGolfView.hub:
        return _buildHub();
    }
  }

  Widget _buildHub() {
    final ongoing = _ongoingMini ?? _ongoingRound;
    final isOngoingMini = _ongoingMini != null;
    final upcomingCount = _upcomingMinis.length;

    return ListView(
      padding: const EdgeInsets.fromLTRB(20, 8, 20, 32),
      children: [
        if (ongoing != null) ...[
          Text(
            'ONGOING GAME',
            style: EditorialText.sans(
              size: 11,
              weight: FontWeight.w800,
              color: EditorialColors.moss,
              letterSpacing: 1.2,
            ),
          ),
          const SizedBox(height: 8),
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(22),
              border: Border.all(color: EditorialColors.border(0.10)),
            ),
            child: Row(
              children: [
                CourseLogoAvatar(
                  logoUrl: ongoing['courseLogo']?.toString(),
                  name: (ongoing['courseName'] ?? ongoing['name'] ?? 'Golf').toString(),
                  size: 46,
                  radius: 23,
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                            decoration: BoxDecoration(
                              color: EditorialColors.lime,
                              borderRadius: BorderRadius.circular(99),
                            ),
                            child: Text(
                              'ONGOING',
                              style: EditorialText.sans(size: 10, weight: FontWeight.w800),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Text(
                            '${ongoing['holesCompleted'] ?? 0}/${ongoing['holesCount'] ?? 18} Holes',
                            style: EditorialText.sans(
                              size: 12,
                              weight: FontWeight.w600,
                              color: EditorialColors.moss,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Text(
                        (ongoing['name'] ?? ongoing['courseName'] ?? 'Active Round').toString(),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: EditorialText.sans(size: 15, weight: FontWeight.w700),
                      ),
                    ],
                  ),
                ),
                ElevatedButton(
                  onPressed: () => isOngoingMini
                      ? _openMiniById(ongoing['id'].toString())
                      : _openRoundById(ongoing['id'].toString()),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: EditorialColors.forest,
                    foregroundColor: Colors.white,
                    elevation: 0,
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(99)),
                  ),
                  child: Text('Resume', style: EditorialText.sans(size: 13, weight: FontWeight.w700, color: Colors.white)),
                ),
                const SizedBox(width: 6),
                InkWell(
                  onTap: () async {
                    final ok = await showEditorialConfirmSheet(
                      context: context,
                      icon: Icons.close_rounded,
                      title: isOngoingMini ? 'Withdraw from Tour?' : 'Cancel Ongoing Round?',
                      message: isOngoingMini
                          ? 'You will be withdrawn from this ongoing mini tournament.'
                          : 'Your current ongoing round will be cancelled and removed.',
                      confirmLabel: isOngoingMini ? 'Withdraw' : 'Cancel Round',
                      destructive: true,
                    );
                    if (ok == true) {
                      try {
                        if (isOngoingMini) {
                          await _service.leaveMiniTournament(ongoing['id'].toString());
                        } else {
                          await _service.cancelRound(ongoing['id'].toString());
                        }
                        _showSnack('Ongoing game cleared.');
                      } catch (e) {
                        _showSnack(_extractDioError(e, 'Could not cancel game'), error: true);
                      }
                    }
                  },
                  borderRadius: BorderRadius.circular(99),
                  child: Container(
                    width: 36,
                    height: 36,
                    decoration: BoxDecoration(
                      color: EditorialColors.cream,
                      shape: BoxShape.circle,
                      border: Border.all(color: EditorialColors.border(0.10)),
                    ),
                    child: const Icon(Icons.close_rounded, size: 18, color: EditorialColors.forest),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
        ],

        if (upcomingCount > 0) ...[
          InkWell(
            onTap: () => Navigator.of(context).push(
              MaterialPageRoute(builder: (_) => const MyRoundsScreen()),
            ),
            borderRadius: BorderRadius.circular(18),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
              decoration: BoxDecoration(
                color: EditorialColors.paper,
                borderRadius: BorderRadius.circular(18),
                border: Border.all(color: EditorialColors.border(0.10)),
              ),
              child: Row(
                children: [
                  const Icon(Icons.emoji_events_outlined, size: 18, color: EditorialColors.moss),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      '$upcomingCount Upcoming Mini ${upcomingCount == 1 ? 'Tour' : 'Tours'}',
                      style: EditorialText.sans(size: 13, weight: FontWeight.w600),
                    ),
                  ),
                  Text(
                    'View My Tours →',
                    style: EditorialText.sans(
                      size: 13,
                      weight: FontWeight.w700,
                      color: EditorialColors.moss,
                    ).copyWith(decoration: TextDecoration.underline),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 18),
        ],

        _buildModeCard(
          icon: Icons.golf_course_rounded,
          badge: 'CASUAL · PRACTICE',
          title: 'Start a Normal Round',
          subtitle: 'Pick any of our ${_courses.length} golf courses and play Full 18, Front 9, or Back 9 holes with live scoring.',
          cta: 'Select Course',
          onTap: () => setState(() => _view = _PlayGolfView.normalSetup),
        ),
        const SizedBox(height: 14),
        _buildModeCard(
          icon: Icons.emoji_events_rounded,
          badge: 'UP TO 65 PLAYERS · FREE',
          title: 'Host a Mini Tournament',
          subtitle: 'Create an instant or scheduled Stroke Play / Stableford tournament and invite friends with a booking code.',
          cta: 'Create Mini Tour',
          onTap: () => setState(() => _view = _PlayGolfView.miniCreate),
        ),
        const SizedBox(height: 14),
        _buildModeCard(
          icon: Icons.confirmation_number_outlined,
          badge: 'JOIN WITH CODE',
          title: 'Join a Mini Tournament',
          subtitle: 'Have an invite code like OC-XXXXXX? Enter it to join the Tour Lobby instantly.',
          cta: 'Enter Code',
          onTap: () => setState(() => _view = _PlayGolfView.miniJoin),
        ),
      ],
    );
  }

  Widget _buildModeCard({
    required IconData icon,
    required String badge,
    required String title,
    required String subtitle,
    required String cta,
    required VoidCallback onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(24),
      child: Container(
        padding: const EdgeInsets.all(18),
        decoration: BoxDecoration(
          color: EditorialColors.paper,
          borderRadius: BorderRadius.circular(24),
          border: Border.all(color: EditorialColors.border(0.10)),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                EditorialIconTile(icon: icon, size: 46, iconSize: 22),
                const SizedBox(width: 12),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: EditorialColors.lime.withOpacity(0.45),
                    borderRadius: BorderRadius.circular(99),
                  ),
                  child: Text(
                    badge,
                    style: EditorialText.sans(size: 10, weight: FontWeight.w800, letterSpacing: 0.6),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 14),
            Text(title, style: EditorialText.serif(size: 20)),
            const SizedBox(height: 4),
            Text(
              subtitle,
              style: EditorialText.sans(
                size: 13,
                weight: FontWeight.w400,
                color: EditorialColors.forest.withOpacity(0.70),
                height: 1.45,
              ),
            ),
            const SizedBox(height: 14),
            Row(
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                  decoration: BoxDecoration(
                    color: EditorialColors.forest,
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: Text(
                    '$cta →',
                    style: EditorialText.sans(size: 13, weight: FontWeight.w700, color: Colors.white),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildCourseSelectorTile() {
    final c = _selectedCourse;
    return InkWell(
      onTap: _showCoursePicker,
      borderRadius: BorderRadius.circular(20),
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: EditorialColors.paper,
          borderRadius: BorderRadius.circular(20),
          border: Border.all(color: EditorialColors.border(0.12)),
        ),
        child: Row(
          children: [
            CourseLogoAvatar(
              logoUrl: c?.clubLogo,
              name: c?.name ?? 'Golf Course',
              size: 46,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    c?.name ?? 'Tap to select a golf course',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: EditorialText.sans(size: 15, weight: FontWeight.w700),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    c != null ? '${c.location} · Par ${c.par}' : 'Browse ${_courses.length} courses',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: EditorialText.sans(
                      size: 12,
                      color: EditorialColors.forest.withOpacity(0.65),
                    ),
                  ),
                ],
              ),
            ),
            const Icon(Icons.keyboard_arrow_down_rounded, color: EditorialColors.forest),
          ],
        ),
      ),
    );
  }

  Widget _buildHolesSelector() {
    final options = const [
      ('FULL_18', 'Full 18 Holes', 'Complete championship round'),
      ('FRONT_9', 'Front 9 Holes', 'Holes 1–9 quick loop'),
      ('BACK_9', 'Back 9 Holes', 'Holes 10–18 inward loop'),
    ];
    return Column(
      children: options.map((opt) {
        final active = _holesMode == opt.$1;
        return Padding(
          padding: const EdgeInsets.only(bottom: 8),
          child: InkWell(
            onTap: () => setState(() => _holesMode = opt.$1),
            borderRadius: BorderRadius.circular(18),
            child: Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: active ? EditorialColors.forest : EditorialColors.paper,
                borderRadius: BorderRadius.circular(18),
                border: Border.all(color: active ? EditorialColors.forest : EditorialColors.border(0.10)),
              ),
              child: Row(
                children: [
                  Icon(
                    Icons.flag_rounded,
                    size: 20,
                    color: active ? EditorialColors.lime : EditorialColors.moss,
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          opt.$2,
                          style: EditorialText.sans(
                            size: 14,
                            weight: FontWeight.w700,
                            color: active ? Colors.white : EditorialColors.forest,
                          ),
                        ),
                        Text(
                          opt.$3,
                          style: EditorialText.sans(
                            size: 12,
                            color: active
                                ? Colors.white.withOpacity(0.75)
                                : EditorialColors.forest.withOpacity(0.60),
                          ),
                        ),
                      ],
                    ),
                  ),
                  if (active)
                    const Icon(Icons.check_circle_rounded, color: EditorialColors.lime, size: 20),
                ],
              ),
            ),
          ),
        );
      }).toList(),
    );
  }

  Widget _buildNormalSetup() {
    final canStart = _selectedCourse != null && !_submitting;
    return ListView(
      padding: const EdgeInsets.fromLTRB(20, 12, 20, 32),
      children: [
        Text('GOLF COURSE', style: EditorialText.sans(size: 11, weight: FontWeight.w800, color: EditorialColors.moss, letterSpacing: 1.1)),
        const SizedBox(height: 8),
        _buildCourseSelectorTile(),
        const SizedBox(height: 20),
        Text('ROUND LENGTH', style: EditorialText.sans(size: 11, weight: FontWeight.w800, color: EditorialColors.moss, letterSpacing: 1.1)),
        const SizedBox(height: 8),
        _buildHolesSelector(),
        const SizedBox(height: 24),
        SizedBox(
          width: double.infinity,
          child: ElevatedButton(
            onPressed: canStart ? _handleStartNormalRound : null,
            style: ElevatedButton.styleFrom(
              backgroundColor: EditorialColors.forest,
              disabledBackgroundColor: EditorialColors.forest.withOpacity(0.30),
              foregroundColor: Colors.white,
              padding: const EdgeInsets.symmetric(vertical: 16),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
            ),
            child: _submitting
                ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                : Text('Start Round →', style: EditorialText.sans(size: 15, weight: FontWeight.w700, color: Colors.white)),
          ),
        ),
      ],
    );
  }

  Widget _buildMiniCreate() {
    final scheduleValid = !_scheduleLater || (_scheduledDate != null && _scheduledTime != null);
    final canCreate =
        _selectedCourse != null && _miniNameCtrl.text.trim().isNotEmpty && scheduleValid && !_submitting;

    return ListView(
      padding: const EdgeInsets.fromLTRB(20, 12, 20, 32),
      children: [
        Text('TOURNAMENT NAME', style: EditorialText.sans(size: 11, weight: FontWeight.w800, color: EditorialColors.moss, letterSpacing: 1.1)),
        const SizedBox(height: 8),
        TextField(
          controller: _miniNameCtrl,
          onChanged: (_) => setState(() {}),
          decoration: InputDecoration(
            hintText: 'Monthly Medal Competition',
            filled: true,
            fillColor: EditorialColors.paper,
            border: OutlineInputBorder(
              borderRadius: BorderRadius.circular(16),
              borderSide: BorderSide(color: EditorialColors.border(0.12)),
            ),
            enabledBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(16),
              borderSide: BorderSide(color: EditorialColors.border(0.12)),
            ),
          ),
        ),
        const SizedBox(height: 18),
        Text('GOLF COURSE', style: EditorialText.sans(size: 11, weight: FontWeight.w800, color: EditorialColors.moss, letterSpacing: 1.1)),
        const SizedBox(height: 8),
        _buildCourseSelectorTile(),
        const SizedBox(height: 18),
        Text('SCORING FORMAT', style: EditorialText.sans(size: 11, weight: FontWeight.w800, color: EditorialColors.moss, letterSpacing: 1.1)),
        const SizedBox(height: 8),
        Row(
          children: [
            _formatPill('STROKE_PLAY', 'Stroke Play', Icons.sports_golf_rounded),
            const SizedBox(width: 10),
            _formatPill('STABLEFORD', 'Stableford', Icons.stars_rounded),
          ],
        ),
        const SizedBox(height: 18),
        Text('ROUND LENGTH', style: EditorialText.sans(size: 11, weight: FontWeight.w800, color: EditorialColors.moss, letterSpacing: 1.1)),
        const SizedBox(height: 8),
        _buildHolesSelector(),
        const SizedBox(height: 16),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text('PLAYER LIMIT (MAX 65)', style: EditorialText.sans(size: 11, weight: FontWeight.w800, color: EditorialColors.moss, letterSpacing: 1.1)),
            Text('$_miniMaxPlayers players', style: EditorialText.sans(size: 13, weight: FontWeight.w700)),
          ],
        ),
        Slider(
          value: _miniMaxPlayers.toDouble(),
          min: 2,
          max: 65,
          divisions: 63,
          activeColor: EditorialColors.forest,
          onChanged: (v) => setState(() => _miniMaxPlayers = v.round()),
        ),
        const SizedBox(height: 8),
        SwitchListTile(
          contentPadding: EdgeInsets.zero,
          title: Text('Schedule for Later', style: EditorialText.sans(size: 14, weight: FontWeight.w700)),
          subtitle: Text('Set a future tee-off date & time so players can join in advance', style: EditorialText.sans(size: 12, color: EditorialColors.forest.withOpacity(0.65))),
          activeColor: EditorialColors.forest,
          value: _scheduleLater,
          onChanged: (v) => setState(() => _scheduleLater = v),
        ),
        if (_scheduleLater) ...[
          const SizedBox(height: 8),
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: () async {
                    final picked = await showDatePicker(
                      context: context,
                      initialDate: _scheduledDate ?? DateTime.now().add(const Duration(days: 1)),
                      firstDate: DateTime.now(),
                      lastDate: DateTime.now().add(const Duration(days: 365)),
                    );
                    if (picked != null) setState(() => _scheduledDate = picked);
                  },
                  icon: const Icon(Icons.calendar_today_rounded, size: 16),
                  label: Text(
                    _scheduledDate == null
                        ? 'Pick Date'
                        : '${_scheduledDate!.day}/${_scheduledDate!.month}/${_scheduledDate!.year}',
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: () async {
                    final picked = await showTimePicker(
                      context: context,
                      initialTime: _scheduledTime ?? const TimeOfDay(hour: 8, minute: 0),
                    );
                    if (picked != null) setState(() => _scheduledTime = picked);
                  },
                  icon: const Icon(Icons.access_time_rounded, size: 16),
                  label: Text(_scheduledTime == null ? 'Tee Time' : _scheduledTime!.format(context)),
                ),
              ),
            ],
          ),
        ],
        const SizedBox(height: 24),
        SizedBox(
          width: double.infinity,
          child: ElevatedButton(
            onPressed: canCreate ? _handleCreateMini : null,
            style: ElevatedButton.styleFrom(
              backgroundColor: EditorialColors.forest,
              disabledBackgroundColor: EditorialColors.forest.withOpacity(0.30),
              foregroundColor: Colors.white,
              padding: const EdgeInsets.symmetric(vertical: 16),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
            ),
            child: _submitting
                ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                : Text('Create Mini Tournament →', style: EditorialText.sans(size: 15, weight: FontWeight.w700, color: Colors.white)),
          ),
        ),
      ],
    );
  }

  Widget _formatPill(String key, String label, IconData icon) {
    final active = _miniFormat == key;
    return Expanded(
      child: InkWell(
        onTap: () => setState(() => _miniFormat = key),
        borderRadius: BorderRadius.circular(16),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 12),
          decoration: BoxDecoration(
            color: active ? EditorialColors.forest : EditorialColors.paper,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: active ? EditorialColors.forest : EditorialColors.border(0.10)),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(icon, size: 18, color: active ? EditorialColors.lime : EditorialColors.moss),
              const SizedBox(width: 8),
              Text(
                label,
                style: EditorialText.sans(
                  size: 13,
                  weight: FontWeight.w700,
                  color: active ? Colors.white : EditorialColors.forest,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildMiniJoin() {
    final isHost = _lookupMini != null &&
        widget.currentUserId != null &&
        _lookupMini!['hostId']?.toString() == widget.currentUserId;

    return ListView(
      padding: const EdgeInsets.fromLTRB(20, 16, 20, 32),
      children: [
        Text(
          'Enter the tournament invite code shared by your host (e.g. OC-XXXXXX).',
          style: EditorialText.sans(size: 13, color: EditorialColors.forest.withOpacity(0.70)),
        ),
        const SizedBox(height: 16),
        TextField(
          controller: _joinCodeCtrl,
          textAlign: TextAlign.center,
          textCapitalization: TextCapitalization.characters,
          style: EditorialText.serif(size: 26, weight: FontWeight.w700),
          onChanged: (raw) {
            final formatted = _formatJoinCode(raw);
            if (formatted != raw) {
              _joinCodeCtrl.value = TextEditingValue(
                text: formatted,
                selection: TextSelection.collapsed(offset: formatted.length),
              );
            }
            _lookupJoinCode(formatted);
          },
          decoration: InputDecoration(
            hintText: 'OC-XXXXXX',
            filled: true,
            fillColor: Colors.white,
            border: OutlineInputBorder(
              borderRadius: BorderRadius.circular(20),
              borderSide: BorderSide(color: EditorialColors.border(0.14)),
            ),
          ),
        ),
        const SizedBox(height: 18),
        if (_lookingUp)
          const Center(child: Padding(padding: EdgeInsets.all(20), child: CircularProgressIndicator(color: EditorialColors.forest))),
        if (_lookupError != null)
          Text(_lookupError!, textAlign: TextAlign.center, style: EditorialText.sans(size: 13, color: EditorialColors.danger)),
        if (_lookupMini != null) ...[
          Container(
            clipBehavior: Clip.antiAlias,
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(24),
              border: Border.all(color: EditorialColors.border(0.12)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Stack(
                  children: [
                    Container(
                      height: 126,
                      width: double.infinity,
                      decoration: const BoxDecoration(
                        gradient: LinearGradient(
                          colors: [Color(0xFF0F3D2E), Color(0xFF1F6B4F)],
                          begin: Alignment.topLeft,
                          end: Alignment.bottomRight,
                        ),
                      ),
                      child: Image.asset(
                        'assets/images/tournaments/hero_default.jpg',
                        fit: BoxFit.cover,
                        errorBuilder: (_, __, ___) => const Center(
                          child: Icon(Icons.golf_course_rounded, size: 42, color: Color(0xFFC9F26B)),
                        ),
                      ),
                    ),
                    Positioned(
                      top: 12,
                      left: 12,
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                        decoration: BoxDecoration(
                          color: EditorialColors.lime,
                          borderRadius: BorderRadius.circular(99),
                        ),
                        child: Text(
                          '${_lookupMini!['playerCount'] ?? 1} / ${_lookupMini!['maxPlayers'] ?? 16} PLAYERS · ${((_lookupMini!['maxPlayers'] ?? 16) as num).toInt() - ((_lookupMini!['playerCount'] ?? 1) as num).toInt()} SPOTS LEFT',
                          style: EditorialText.sans(size: 10, weight: FontWeight.w800),
                        ),
                      ),
                    ),
                  ],
                ),
                Padding(
                  padding: const EdgeInsets.all(18),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(_lookupMini!['name']?.toString() ?? 'Mini Tournament', style: EditorialText.serif(size: 20)),
                      const SizedBox(height: 6),
                      Row(
                        children: [
                          Text(
                            'Hosted By ',
                            style: EditorialText.sans(size: 13, color: EditorialColors.forest.withOpacity(0.65)),
                          ),
                          Text(
                            '${_lookupMini!['hostName'] ?? 'Host'}',
                            style: EditorialText.sans(size: 13, weight: FontWeight.w700),
                          ),
                          if (isHost) ...[
                            const SizedBox(width: 8),
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                              decoration: BoxDecoration(
                                color: EditorialColors.lime,
                                borderRadius: BorderRadius.circular(99),
                              ),
                              child: Text('You', style: EditorialText.sans(size: 10, weight: FontWeight.w800)),
                            ),
                          ],
                        ],
                      ),
                      const SizedBox(height: 4),
                      Text(
                        '${_lookupMini!['courseName'] ?? ''} · ${_lookupMini!['holesMode'] == 'FRONT_9' ? 'Front 9 Holes' : _lookupMini!['holesMode'] == 'BACK_9' ? 'Back 9 Holes' : 'Full 18 Holes'} · ${_lookupMini!['format'] == 'STABLEFORD' ? 'Stableford' : 'Stroke Play'}',
                        style: EditorialText.sans(size: 12, color: EditorialColors.moss),
                      ),
                      if (_lookupMini!['scheduledAt'] != null) ...[
                        const SizedBox(height: 10),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                          decoration: BoxDecoration(
                            color: EditorialColors.cream,
                            borderRadius: BorderRadius.circular(99),
                            border: Border.all(color: EditorialColors.border(0.10)),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              const Icon(Icons.calendar_today_rounded, size: 12, color: EditorialColors.moss),
                              const SizedBox(width: 6),
                              Text(
                                _lookupMini!['scheduledAt'].toString().split('T').first,
                                style: EditorialText.sans(size: 11, weight: FontWeight.w600),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 18),
          SizedBox(
            width: double.infinity,
            child: ElevatedButton(
              onPressed: (isHost || _submitting) ? null : _handleJoinMini,
              style: ElevatedButton.styleFrom(
                backgroundColor: EditorialColors.forest,
                disabledBackgroundColor: EditorialColors.forest.withOpacity(0.25),
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(vertical: 16),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
              ),
              child: Text(
                isHost ? 'You Created This Tour' : 'Join Mini Tournament →',
                style: EditorialText.sans(size: 15, weight: FontWeight.w700, color: Colors.white),
              ),
            ),
          ),
        ],
      ],
    );
  }

  Widget _buildTourLobby() {
    final mini = _activeMini;
    if (mini == null) return const SizedBox.shrink();
    final participants = (mini['participants'] is List ? mini['participants'] as List : const [])
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
    final code = (mini['code'] ?? '').toString();
    final isHost = widget.currentUserId != null && mini['hostId']?.toString() == widget.currentUserId;
    final canStart = participants.length >= 2 && !_submitting;

    return ListView(
      padding: const EdgeInsets.fromLTRB(20, 12, 20, 32),
      children: [
        Container(
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            color: EditorialColors.forest,
            borderRadius: BorderRadius.circular(24),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text('INVITE CODE', style: EditorialText.sans(size: 10, weight: FontWeight.w800, color: EditorialColors.lime, letterSpacing: 1.2)),
                  InkWell(
                    onTap: () {
                      Clipboard.setData(ClipboardData(text: code));
                      _showSnack('Code $code copied!');
                    },
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: Colors.white.withOpacity(0.14),
                        borderRadius: BorderRadius.circular(99),
                      ),
                      child: Row(
                        children: [
                          Text(code, style: EditorialText.sans(size: 13, weight: FontWeight.w800, color: Colors.white)),
                          const SizedBox(width: 6),
                          const Icon(Icons.copy_rounded, size: 14, color: EditorialColors.lime),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Text(mini['name']?.toString() ?? 'Mini Tournament', style: EditorialText.serif(size: 22, color: Colors.white)),
              const SizedBox(height: 4),
              Text(
                '${mini['courseName'] ?? ''} · ${participants.length}/${mini['maxPlayers'] ?? 16} Players',
                style: EditorialText.sans(size: 13, color: Colors.white.withOpacity(0.78)),
              ),
              const SizedBox(height: 14),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: () {
                        final msg =
                            'Join my Mini Tournament "${mini['name'] ?? 'OpenClubOS Tour'}" at ${mini['courseName'] ?? 'the course'}! Enter code $code in OpenClubOS → Play Golf → Join.';
                        Clipboard.setData(ClipboardData(text: msg));
                        _showSnack('Invite copied! Paste in WhatsApp or SMS to share.');
                      },
                      style: OutlinedButton.styleFrom(
                        foregroundColor: EditorialColors.lime,
                        side: BorderSide(color: EditorialColors.lime.withOpacity(0.55)),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                      ),
                      icon: const Icon(Icons.share_rounded, size: 16),
                      label: Text('Share Invite', style: EditorialText.sans(size: 12, weight: FontWeight.w700, color: EditorialColors.lime)),
                    ),
                  ),
                  if (isHost) ...[
                    const SizedBox(width: 10),
                    OutlinedButton.icon(
                      onPressed: () => _showEditMiniSheet(mini),
                      style: OutlinedButton.styleFrom(
                        foregroundColor: Colors.white,
                        side: BorderSide(color: Colors.white.withOpacity(0.35)),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                      ),
                      icon: const Icon(Icons.edit_rounded, size: 16),
                      label: Text('Edit', style: EditorialText.sans(size: 12, weight: FontWeight.w700, color: Colors.white)),
                    ),
                  ],
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        Align(
          alignment: Alignment.centerRight,
          child: InkWell(
            onTap: () => Navigator.of(context).push(
              MaterialPageRoute(builder: (_) => const MyRoundsScreen()),
            ),
            child: Text(
              'View in Upcomings',
              style: EditorialText.sans(size: 13, weight: FontWeight.w700, color: EditorialColors.moss)
                  .copyWith(decoration: TextDecoration.underline),
            ),
          ),
        ),
        const SizedBox(height: 14),
        Text('PLAYERS IN LOBBY (${participants.length})', style: EditorialText.sans(size: 11, weight: FontWeight.w800, color: EditorialColors.moss, letterSpacing: 1.1)),
        const SizedBox(height: 8),
        ...participants.map((p) => Container(
              margin: const EdgeInsets.only(bottom: 8),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: EditorialColors.paper,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: EditorialColors.border(0.10)),
              ),
              child: Row(
                children: [
                  const EditorialIconTile(icon: Icons.person_rounded, size: 36, iconSize: 18, radius: 12),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      (p['playerName'] ?? p['name'] ?? 'Golfer').toString(),
                      style: EditorialText.sans(size: 14, weight: FontWeight.w600),
                    ),
                  ),
                  if (p['userId']?.toString() == mini['hostId']?.toString())
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                      decoration: BoxDecoration(color: EditorialColors.lime, borderRadius: BorderRadius.circular(99)),
                      child: Text('HOST', style: EditorialText.sans(size: 10, weight: FontWeight.w800)),
                    ),
                ],
              ),
            )),
        const SizedBox(height: 20),
        if (isHost) ...[
          SizedBox(
            width: double.infinity,
            child: ElevatedButton(
              onPressed: canStart
                  ? () async {
                      final ok = await showEditorialConfirmSheet(
                        context: context,
                        icon: Icons.play_arrow_rounded,
                        title: 'Start Mini Tournament?',
                        message: 'All ${participants.length} players in the lobby will move to live hole-by-hole scoring.',
                        confirmLabel: 'Start Now',
                      );
                      if (ok == true) {
                        setState(() => _submitting = true);
                        try {
                          final started = await _service.startMiniTournament(mini['id'].toString());
                          _loadScorecardState(started, isMini: true);
                        } catch (e) {
                          _showSnack(_extractDioError(e, 'Could not start tournament'), error: true);
                        } finally {
                          if (mounted) setState(() => _submitting = false);
                        }
                      }
                    }
                  : null,
              style: ElevatedButton.styleFrom(
                backgroundColor: EditorialColors.forest,
                disabledBackgroundColor: EditorialColors.forest.withOpacity(0.28),
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(vertical: 16),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
              ),
              child: Text(
                participants.length < 2
                    ? 'Need at least 2 players to start'
                    : 'Start Mini Tournament →',
                style: EditorialText.sans(size: 15, weight: FontWeight.w700, color: Colors.white),
              ),
            ),
          ),
        ] else ...[
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Text(
                  'Waiting for host to tee off',
                  style: EditorialText.sans(size: 13, color: EditorialColors.forest.withOpacity(0.70)),
                ),
              ),
              TextButton(
                onPressed: () async {
                  final ok = await showEditorialConfirmSheet(
                    context: context,
                    icon: Icons.exit_to_app_rounded,
                    title: 'Remove Yourself?',
                    message: 'You will be removed from this Mini Tournament lobby.',
                    confirmLabel: 'Remove Me',
                    destructive: true,
                  );
                  if (ok == true) {
                    await _service.leaveMiniTournament(mini['id'].toString());
                    if (mounted) setState(() => _view = _PlayGolfView.hub);
                  }
                },
                child: Text('Remove Me', style: EditorialText.sans(size: 13, weight: FontWeight.w700, color: EditorialColors.danger)),
              ),
            ],
          ),
        ],
      ],
    );
  }

  Future<void> _showEditMiniSheet(Map<String, dynamic> mini) async {
    final nameCtrl = TextEditingController(text: (mini['name'] ?? '').toString());
    int maxPlayers = (mini['maxPlayers'] is num) ? (mini['maxPlayers'] as num).toInt().clamp(2, 65) : 16;
    bool saving = false;

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) {
        return StatefulBuilder(
          builder: (ctx, setModalState) {
            return Container(
              decoration: const BoxDecoration(
                color: EditorialColors.paper,
                borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
              ),
              padding: EdgeInsets.fromLTRB(
                24,
                16,
                24,
                MediaQuery.of(ctx).viewInsets.bottom + MediaQuery.of(ctx).padding.bottom + 24,
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Center(
                    child: Container(
                      width: 40,
                      height: 4,
                      decoration: BoxDecoration(
                        color: EditorialColors.border(0.20),
                        borderRadius: BorderRadius.circular(99),
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),
                  Text('Edit Mini Tournament', style: EditorialText.serif(size: 20)),
                  const SizedBox(height: 14),
                  TextField(
                    controller: nameCtrl,
                    decoration: InputDecoration(
                      labelText: 'Tournament Name',
                      filled: true,
                      fillColor: Colors.white,
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
                    ),
                  ),
                  const SizedBox(height: 14),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text('Max Players (2–65)', style: EditorialText.sans(size: 13, weight: FontWeight.w600)),
                      Text('$maxPlayers players', style: EditorialText.sans(size: 13, weight: FontWeight.w700, color: EditorialColors.moss)),
                    ],
                  ),
                  Slider(
                    value: maxPlayers.toDouble(),
                    min: 2,
                    max: 65,
                    divisions: 63,
                    activeColor: EditorialColors.forest,
                    onChanged: (v) => setModalState(() => maxPlayers = v.round()),
                  ),
                  const SizedBox(height: 12),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton(
                      onPressed: saving
                          ? null
                          : () async {
                              setModalState(() => saving = true);
                              try {
                                final updated = await _service.updateMiniTournament(
                                  mini['id'].toString(),
                                  name: nameCtrl.text.trim(),
                                  maxPlayers: maxPlayers,
                                );
                                if (mounted) {
                                  setState(() => _activeMini = updated);
                                  Navigator.of(ctx).pop();
                                  _showSnack('Mini Tournament updated!');
                                }
                              } catch (e) {
                                _showSnack(_extractDioError(e, 'Could not update tournament'), error: true);
                              } finally {
                                setModalState(() => saving = false);
                              }
                            },
                      style: ElevatedButton.styleFrom(
                        backgroundColor: EditorialColors.forest,
                        foregroundColor: Colors.white,
                        padding: const EdgeInsets.symmetric(vertical: 14),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                      ),
                      child: Text(
                        saving ? 'Saving...' : 'Save Changes',
                        style: EditorialText.sans(size: 14, weight: FontWeight.w700, color: Colors.white),
                      ),
                    ),
                  ),
                ],
              ),
            );
          },
        );
      },
    );
    nameCtrl.dispose();
  }

  Widget _buildLiveScorecard() {
    final session = _isMiniScorecard ? _activeMini : _activeRound;
    if (session == null) return const SizedBox.shrink();
    final rawHoles = session['holes'] is List ? session['holes'] as List : const [];
    final holes = rawHoles.isNotEmpty
        ? rawHoles.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList()
        : List.generate(18, (i) => {'number': i + 1, 'par': 4, 'distance': 390, 'index': i + 1});

    final safeIdx = _currentHoleIdx.clamp(0, holes.length - 1);
    final hole = holes[safeIdx];
    final holeNum = (hole['number'] is num) ? (hole['number'] as num).toInt() : (safeIdx + 1);
    final par = (hole['par'] is num) ? (hole['par'] as num).toInt() : 4;
    final strokes = _holeScores[holeNum] ?? par;

    Future<void> persistScore(int newVal) async {
      setState(() => _holeScores[holeNum] = newVal);
      final res = _isMiniScorecard
          ? await _service.saveMiniHoleScore(
              session['id'].toString(),
              holeNumber: holeNum,
              strokes: newVal,
            )
          : await _service.saveRoundHoleScore(
              session['id'].toString(),
              holeNumber: holeNum,
              strokes: newVal,
            );
      if (res == null) {
        _showSnack('Saved offline — will auto-sync when online.');
      }
    }

    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 12, 20, 24),
      child: Column(
        children: [
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: EditorialColors.forest,
              borderRadius: BorderRadius.circular(24),
            ),
            child: Column(
              children: [
                Text(
                  (session['name'] ?? session['courseName'] ?? 'Active Round').toString(),
                  style: EditorialText.sans(size: 13, weight: FontWeight.w600, color: EditorialColors.lime),
                ),
                const SizedBox(height: 6),
                Text('Hole $holeNum of ${holes.length}', style: EditorialText.serif(size: 28, color: Colors.white)),
                const SizedBox(height: 4),
                Text(
                  'Par $par${hole['distance'] != null ? ' · ${hole['distance']} yds' : ''}',
                  style: EditorialText.sans(size: 13, color: Colors.white.withOpacity(0.78)),
                ),
              ],
            ),
          ),
          const SizedBox(height: 24),
          Container(
            padding: const EdgeInsets.symmetric(vertical: 28, horizontal: 20),
            decoration: BoxDecoration(
              color: EditorialColors.paper,
              borderRadius: BorderRadius.circular(24),
              border: Border.all(color: EditorialColors.border(0.10)),
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceEvenly,
              children: [
                IconButton.filled(
                  onPressed: strokes > 1 ? () => persistScore(strokes - 1) : null,
                  style: IconButton.styleFrom(backgroundColor: EditorialColors.cream, foregroundColor: EditorialColors.forest),
                  icon: const Icon(Icons.remove_rounded, size: 28),
                ),
                Column(
                  children: [
                    Text('$strokes', style: EditorialText.serif(size: 54)),
                    Text('STROKES', style: EditorialText.sans(size: 11, weight: FontWeight.w800, color: EditorialColors.moss, letterSpacing: 1.2)),
                  ],
                ),
                IconButton.filled(
                  onPressed: strokes < 15 ? () => persistScore(strokes + 1) : null,
                  style: IconButton.styleFrom(backgroundColor: EditorialColors.lime, foregroundColor: EditorialColors.forest),
                  icon: const Icon(Icons.add_rounded, size: 28),
                ),
              ],
            ),
          ),
          const Spacer(),
          Row(
            children: [
              Expanded(
                child: OutlinedButton(
                  onPressed: safeIdx > 0 ? () => setState(() => _currentHoleIdx = safeIdx - 1) : null,
                  style: OutlinedButton.styleFrom(
                    padding: const EdgeInsets.symmetric(vertical: 15),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                  ),
                  child: const Text('← Prev Hole'),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: ElevatedButton(
                  onPressed: () async {
                    if (safeIdx < holes.length - 1) {
                      setState(() => _currentHoleIdx = safeIdx + 1);
                    } else {
                      final ok = await showEditorialConfirmSheet(
                        context: context,
                        icon: Icons.flag_circle_rounded,
                        title: 'Finish & Submit Round?',
                        message: 'Submit your completed scorecard for this ${_isMiniScorecard ? 'mini tournament' : 'round'}.',
                        confirmLabel: 'Finish Round',
                      );
                      if (ok == true) {
                        if (_isMiniScorecard) {
                          await _service.finishMiniTournament(session['id'].toString());
                        } else {
                          await _service.finishRound(session['id'].toString());
                        }
                        if (mounted) {
                          _showSnack('Round completed!');
                          setState(() => _view = _PlayGolfView.hub);
                        }
                      }
                    }
                  },
                  style: ElevatedButton.styleFrom(
                    backgroundColor: EditorialColors.forest,
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(vertical: 15),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                  ),
                  child: Text(
                    safeIdx < holes.length - 1 ? 'Next Hole →' : 'Finish Round',
                    style: EditorialText.sans(size: 14, weight: FontWeight.w700, color: Colors.white),
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
