import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../core/api/api_client.dart';
import '../core/theme/editorial_theme.dart';
import '../services/play_golf_service.dart';
import 'play_golf_screen.dart';

class MyRoundsScreen extends StatefulWidget {
  final String? currentUserId;

  const MyRoundsScreen({super.key, this.currentUserId});

  @override
  State<MyRoundsScreen> createState() => _MyRoundsScreenState();
}

class _MyRoundsScreenState extends State<MyRoundsScreen> {
  final ApiClient _api = ApiClient();
  final PlayGolfService _playGolf = PlayGolfService.instance;

  static List<Map<String, dynamic>>? _cachedRegistrations;

  String _tab = 'upcoming'; // upcoming | past
  bool _loading = false;
  List<Map<String, dynamic>> _registrations = [];
  List<Map<String, dynamic>> _rounds = [];
  List<Map<String, dynamic>> _minis = [];

  @override
  void initState() {
    super.initState();
    _registrations = _cachedRegistrations ?? [];
    if (_playGolf.sessions != null) {
      _rounds = _playGolf.sessions!.rounds;
      _minis = _playGolf.sessions!.minis;
    }
    _loading = _cachedRegistrations == null && _playGolf.sessions == null;
    _playGolf.addListener(_onSessionsChanged);
    _refresh();
  }

  @override
  void dispose() {
    _playGolf.removeListener(_onSessionsChanged);
    super.dispose();
  }

  void _onSessionsChanged() {
    final s = _playGolf.sessions;
    if (s != null && mounted) {
      setState(() {
        _rounds = s.rounds;
        _minis = s.minis;
      });
    }
  }

  Future<void> _refresh() async {
    try {
      final results = await Future.wait([
        _api.dio.get('/registrations/my').then((r) {
          final raw = r.data is List ? r.data : (r.data?['items'] ?? []);
          return (raw as List)
              .whereType<Map>()
              .map((e) => Map<String, dynamic>.from(e))
              .toList();
        }).catchError((_) => _registrations),
        _playGolf.fetchMySessions(force: true),
      ]);
      if (!mounted) return;
      final regs = results[0] as List<Map<String, dynamic>>;
      final snap = results[1] as PlayGolfSessionsSnapshot;
      _cachedRegistrations = regs;
      setState(() {
        _registrations = regs;
        _rounds = snap.rounds;
        _minis = snap.minis;
        _loading = false;
      });
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  List<Map<String, dynamic>> get _activeMinis => _minis.where((m) {
        final s = (m['status'] ?? '').toString().toUpperCase();
        return s == 'LOBBY' || s == 'IN_PROGRESS';
      }).toList();

  List<Map<String, dynamic>> get _pastMinis => _minis.where((m) {
        final s = (m['status'] ?? '').toString().toUpperCase();
        return s == 'COMPLETED' || s == 'CANCELLED';
      }).toList();

  List<Map<String, dynamic>> get _ongoingRounds => _rounds
      .where((r) => (r['status'] ?? '').toString().toUpperCase() == 'IN_PROGRESS')
      .toList();

  List<Map<String, dynamic>> get _pastRounds => _rounds
      .where((r) => (r['status'] ?? '').toString().toUpperCase() != 'IN_PROGRESS')
      .toList();

  List<Map<String, dynamic>> get _upcomingOfficial => _registrations.where((reg) {
        final t = reg['tournament'] is Map ? reg['tournament'] as Map : const {};
        final st = (t['status'] ?? reg['status'] ?? '').toString().toUpperCase();
        return st != 'COMPLETED' && st != 'CANCELLED';
      }).toList();

  List<Map<String, dynamic>> get _pastOfficial => _registrations.where((reg) {
        final t = reg['tournament'] is Map ? reg['tournament'] as Map : const {};
        final st = (t['status'] ?? reg['status'] ?? '').toString().toUpperCase();
        return st == 'COMPLETED' || st == 'CANCELLED';
      }).toList();

  @override
  Widget build(BuildContext context) {
    final upcomingTotal = _ongoingRounds.length + _activeMinis.length + _upcomingOfficial.length;
    final pastTotal = _pastRounds.length + _pastMinis.length + _pastOfficial.length;

    return Scaffold(
      backgroundColor: EditorialColors.cream,
      appBar: AppBar(
        backgroundColor: EditorialColors.cream,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_ios_new_rounded, size: 18),
          onPressed: () => Navigator.of(context).pop(),
        ),
        title: Text('My Rounds', style: EditorialText.serif(size: 20)),
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 4, 20, 12),
            child: Container(
              padding: const EdgeInsets.all(4),
              decoration: BoxDecoration(
                color: EditorialColors.paper,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: EditorialColors.border(0.10)),
              ),
              child: Row(
                children: [
                  _segTab('upcoming', 'Upcoming ($upcomingTotal)'),
                  _segTab('past', 'Past ($pastTotal)'),
                ],
              ),
            ),
          ),
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator(color: EditorialColors.forest))
                : RefreshIndicator(
                    color: EditorialColors.forest,
                    onRefresh: _refresh,
                    child: _tab == 'upcoming' ? _buildUpcomingList() : _buildPastList(),
                  ),
          ),
        ],
      ),
    );
  }

  Widget _segTab(String key, String label) {
    final active = _tab == key;
    return Expanded(
      child: InkWell(
        onTap: () => setState(() => _tab = key),
        borderRadius: BorderRadius.circular(12),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 11),
          decoration: BoxDecoration(
            color: active ? EditorialColors.forest : Colors.transparent,
            borderRadius: BorderRadius.circular(12),
          ),
          alignment: Alignment.center,
          child: Text(
            label,
            style: EditorialText.sans(
              size: 13,
              weight: FontWeight.w700,
              color: active ? Colors.white : EditorialColors.forest.withOpacity(0.65),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildUpcomingList() {
    if (_ongoingRounds.isEmpty && _activeMinis.isEmpty && _upcomingOfficial.isEmpty) {
      return ListView(
        padding: const EdgeInsets.all(32),
        children: [
          const SizedBox(height: 40),
          const Center(child: EditorialIconTile(icon: Icons.event_available_rounded, size: 76, iconSize: 34, radius: 24)),
          const SizedBox(height: 18),
          Text('No Upcoming Rounds Yet', textAlign: TextAlign.center, style: EditorialText.serif(size: 20)),
          const SizedBox(height: 8),
          Text(
            'Start a Normal Round, host or join a Mini Tournament, or register for a club tournament to see it here.',
            textAlign: TextAlign.center,
            style: EditorialText.sans(size: 13, color: EditorialColors.forest.withOpacity(0.65), height: 1.5),
          ),
        ],
      );
    }

    return ListView(
      padding: const EdgeInsets.fromLTRB(20, 4, 20, 32),
      children: [
        if (_ongoingRounds.isNotEmpty || _activeMinis.isNotEmpty) ...[
          Text(
            'PLAY GOLF · ACTIVE (${_ongoingRounds.length + _activeMinis.length})',
            style: EditorialText.sans(size: 11, weight: FontWeight.w800, color: EditorialColors.moss, letterSpacing: 1.1),
          ),
          const SizedBox(height: 8),
          ..._ongoingRounds.map(_buildOngoingRoundCard),
          ..._activeMinis.map(_buildMiniCard),
          const SizedBox(height: 16),
        ],
        if (_upcomingOfficial.isNotEmpty) ...[
          Text(
            'OFFICIAL TOURNAMENTS (${_upcomingOfficial.length})',
            style: EditorialText.sans(size: 11, weight: FontWeight.w800, color: EditorialColors.moss, letterSpacing: 1.1),
          ),
          const SizedBox(height: 8),
          ..._upcomingOfficial.map(_buildOfficialCard),
        ],
      ],
    );
  }

  Widget _buildOngoingRoundCard(Map<String, dynamic> r) {
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(22),
        border: Border.all(color: EditorialColors.border(0.10)),
      ),
      child: Row(
        children: [
          CourseLogoAvatar(logoUrl: r['courseLogo']?.toString(), name: (r['courseName'] ?? 'Round').toString(), size: 46, radius: 23),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(color: EditorialColors.lime, borderRadius: BorderRadius.circular(99)),
                  child: Text('ONGOING ROUND', style: EditorialText.sans(size: 10, weight: FontWeight.w800)),
                ),
                const SizedBox(height: 4),
                Text(
                  (r['courseName'] ?? 'Normal Round').toString(),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: EditorialText.serif(size: 16),
                ),
              ],
            ),
          ),
          ElevatedButton(
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute(
                builder: (_) => PlayGolfScreen(
                  initialRoundId: r['id'].toString(),
                  currentUserId: widget.currentUserId,
                ),
              ),
            ),
            style: ElevatedButton.styleFrom(
              backgroundColor: EditorialColors.navy,
              foregroundColor: Colors.white,
              elevation: 0,
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(99)),
            ),
            child: Text('Resume', style: EditorialText.sans(size: 13, weight: FontWeight.w700, color: Colors.white)),
          ),
        ],
      ),
    );
  }

  Widget _buildMiniCard(Map<String, dynamic> m) {
    final status = (m['status'] ?? '').toString().toUpperCase();
    final isOngoing = status == 'IN_PROGRESS';
    final code = (m['code'] ?? '').toString();

    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(22),
        border: Border.all(color: EditorialColors.border(0.10)),
      ),
      child: Row(
        children: [
          CourseLogoAvatar(logoUrl: m['courseLogo']?.toString(), name: (m['name'] ?? 'Mini Tour').toString(), size: 46, radius: 23),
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
                        color: isOngoing ? EditorialColors.lime : const Color(0xFFFEF3C7),
                        borderRadius: BorderRadius.circular(99),
                      ),
                      child: Text(
                        isOngoing ? 'ONGOING' : 'MINI TOURNAMENT',
                        style: EditorialText.sans(size: 9, weight: FontWeight.w800),
                      ),
                    ),
                    if (code.isNotEmpty) ...[
                      const SizedBox(width: 6),
                      InkWell(
                        onTap: () {
                          Clipboard.setData(ClipboardData(text: code));
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(content: Text('Copied $code')),
                          );
                        },
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                          decoration: BoxDecoration(
                            color: EditorialColors.cream,
                            borderRadius: BorderRadius.circular(99),
                          ),
                          child: Text(code, style: EditorialText.sans(size: 10, weight: FontWeight.w700)),
                        ),
                      ),
                    ],
                  ],
                ),
                const SizedBox(height: 5),
                Text(
                  (m['name'] ?? 'Mini Tournament').toString(),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: EditorialText.serif(size: 16),
                ),
                Text(
                  (m['courseName'] ?? '').toString(),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: EditorialText.sans(size: 12, color: EditorialColors.forest.withOpacity(0.60)),
                ),
              ],
            ),
          ),
          ElevatedButton(
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute(
                builder: (_) => PlayGolfScreen(
                  initialMiniId: m['id'].toString(),
                  currentUserId: widget.currentUserId,
                ),
              ),
            ),
            style: ElevatedButton.styleFrom(
              backgroundColor: EditorialColors.navy,
              foregroundColor: Colors.white,
              elevation: 0,
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(99)),
            ),
            child: Text(
              isOngoing ? 'Resume' : 'Lobby',
              style: EditorialText.sans(size: 12, weight: FontWeight.w700, color: Colors.white),
            ),
          ),
          const SizedBox(width: 6),
          InkWell(
            onTap: () async {
              final ok = await showEditorialConfirmSheet(
                context: context,
                icon: Icons.close_rounded,
                title: isOngoing ? 'Withdraw from Tour?' : 'Leave Mini Tournament?',
                message: 'Are you sure you want to remove yourself from "${m['name'] ?? 'this tournament'}"?',
                confirmLabel: isOngoing ? 'Withdraw' : 'Remove Me',
                destructive: true,
              );
              if (ok == true) {
                await _playGolf.leaveMiniTournament(m['id'].toString());
              }
            },
            borderRadius: BorderRadius.circular(99),
            child: Container(
              width: 34,
              height: 34,
              decoration: BoxDecoration(
                color: EditorialColors.cream,
                shape: BoxShape.circle,
                border: Border.all(color: EditorialColors.border(0.10)),
              ),
              child: const Icon(Icons.close_rounded, size: 16, color: EditorialColors.forest),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildOfficialCard(Map<String, dynamic> reg) {
    final t = reg['tournament'] is Map ? Map<String, dynamic>.from(reg['tournament']) : <String, dynamic>{};
    final name = (t['name'] ?? reg['tournamentName'] ?? 'Club Tournament').toString();
    final courseName = (t['course']?['name'] ?? t['courseName'] ?? '').toString();
    final logoUrl = (t['course']?['coverImage'] ?? t['club']?['logo'])?.toString();
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: EditorialColors.paper,
        borderRadius: BorderRadius.circular(22),
        border: Border.all(color: EditorialColors.border(0.10)),
      ),
      child: Row(
        children: [
          CourseLogoAvatar(logoUrl: logoUrl, name: name, size: 46, radius: 14),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(name, maxLines: 1, overflow: TextOverflow.ellipsis, style: EditorialText.serif(size: 16)),
                if (courseName.isNotEmpty)
                  Text(courseName, maxLines: 1, overflow: TextOverflow.ellipsis, style: EditorialText.sans(size: 12, color: EditorialColors.moss)),
              ],
            ),
          ),
          const Icon(Icons.chevron_right_rounded, color: EditorialColors.forest),
        ],
      ),
    );
  }

  Widget _buildPastList() {
    final total = _pastRounds.length + _pastMinis.length + _pastOfficial.length;
    if (total == 0) {
      return ListView(
        padding: const EdgeInsets.all(32),
        children: [
          const SizedBox(height: 40),
          const Center(child: EditorialIconTile(icon: Icons.history_rounded, size: 76, iconSize: 34, radius: 24)),
          const SizedBox(height: 18),
          Text('No Past Rounds Yet', textAlign: TextAlign.center, style: EditorialText.serif(size: 20)),
        ],
      );
    }
    return ListView(
      padding: const EdgeInsets.fromLTRB(20, 4, 20, 32),
      children: [
        ..._pastMinis.map(_buildMiniCard),
        ..._pastRounds.map(_buildOngoingRoundCard),
        ..._pastOfficial.map(_buildOfficialCard),
      ],
    );
  }
}
