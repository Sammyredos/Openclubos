import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:hive_flutter/hive_flutter.dart';
import '../core/api/api_client.dart';
import '../core/formatters.dart';
import '../widgets/skeleton_loader.dart';

class HandicapTrackerScreen extends StatefulWidget {
  final String handicapIndex;
  final String? userId;
  final bool initialPopulatedDemo;

  const HandicapTrackerScreen({
    super.key,
    this.handicapIndex = '0.0',
    this.userId,
    this.initialPopulatedDemo = false,
  });

  @override
  State<HandicapTrackerScreen> createState() => _HandicapTrackerScreenState();
}

class _HandicapTrackerScreenState extends State<HandicapTrackerScreen>
    with SingleTickerProviderStateMixin {
  final ApiClient _apiClient = ApiClient();

  late AnimationController _chartAnimationController;
  late Animation<double> _chartAnimation;

  String _selectedPeriod = '3M';
  bool _showAllRounds = false;
  bool _isLoading = true;
  bool _isPopulatedDemo = false;
  Map<String, dynamic>? _profileData;

  static const List<Map<String, dynamic>> _dummyWhsRounds = [
    {
      'day': '18',
      'month': 'JUL',
      'courseName': 'Pebble Beach Golf Links',
      'gross': 71,
      'diff': '10.8',
      'esrAdjustment': 0.0,
      'status': 'COUNTED',
    },
    {
      'day': '11',
      'month': 'JUL',
      'courseName': 'Spyglass Hill Golf Course',
      'gross': 78,
      'diff': '11.4',
      'esrAdjustment': 0.0,
      'status': 'COUNTED',
    },
    {
      'day': '03',
      'month': 'JUL',
      'courseName': 'Spanish Bay Golf Links',
      'gross': 84,
      'diff': '14.2',
      'esrAdjustment': 0.0,
      'status': 'EXCLUDED',
    },
    {
      'day': '24',
      'month': 'JUN',
      'courseName': 'Olympic Club (Lake Course)',
      'gross': 76,
      'diff': '11.1',
      'esrAdjustment': 0.0,
      'status': 'COUNTED',
    },
    {
      'day': '15',
      'month': 'JUN',
      'courseName': 'Pasatiempo Golf Club',
      'gross': 79,
      'diff': '12.0',
      'esrAdjustment': 0.0,
      'status': 'COUNTED',
    },
    {
      'day': '02',
      'month': 'JUN',
      'courseName': 'TPC Harding Park',
      'gross': 82,
      'diff': '13.6',
      'esrAdjustment': 0.0,
      'status': 'EXCLUDED',
    },
  ];

  @override
  void initState() {
    super.initState();
    _chartAnimationController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 900),
    );
    _chartAnimation = CurvedAnimation(
      parent: _chartAnimationController,
      curve: Curves.easeOutCubic,
    );
    _chartAnimationController.forward();
    _isPopulatedDemo = widget.initialPopulatedDemo;
    _fetchHandicapProfile();
  }

  @override
  void dispose() {
    _chartAnimationController.dispose();
    super.dispose();
  }

  Future<void> _fetchHandicapProfile({bool silent = false}) async {
    if (!silent && mounted) {
      setState(() => _isLoading = true);
    }

    try {
      String? targetUserId = widget.userId;
      if (targetUserId == null || targetUserId.isEmpty) {
        if (Hive.isBoxOpen('auth_box')) {
          final box = Hive.box('auth_box');
          final userMap = box.get('user');
          if (userMap is Map && userMap['id'] != null) {
            targetUserId = userMap['id'].toString();
          }
        }
      }

      Map<String, dynamic>? fetched;
      try {
        final meRes = await _apiClient.dio.get('/scores/handicap/me');
        if (meRes.statusCode == 200 && meRes.data is Map) {
          fetched = Map<String, dynamic>.from(meRes.data as Map);
        }
      } catch (_) {}

      if (fetched == null && targetUserId != null && targetUserId.isNotEmpty) {
        try {
          final profRes = await _apiClient.dio.get('/scores/handicap/profile/$targetUserId');
          if (profRes.statusCode == 200 && profRes.data is Map) {
            fetched = Map<String, dynamic>.from(profRes.data as Map);
          }
        } catch (_) {}
      }

      if (mounted && fetched != null) {
        setState(() {
          _profileData = fetched;
          _isLoading = false;
        });
        _chartAnimationController.forward(from: 0.0);
        return;
      }
    } catch (_) {}

    if (mounted) {
      setState(() => _isLoading = false);
    }
  }

  bool get _isEmptyState => !_hasMinimumTwentyRounds && !_isPopulatedDemo;

  String get _formattedIndex {
    final dbIdx = _profileData?['handicapIndex'];
    if (dbIdx != null) {
      final parsedDb = double.tryParse(dbIdx.toString());
      if (parsedDb != null && parsedDb > 0) return formatHandicap(parsedDb);
    }
    final parsed = double.tryParse(widget.handicapIndex);
    if (parsed != null && parsed > 0) return formatHandicap(parsed);
    if (widget.handicapIndex.trim().startsWith('+')) {
      return formatHandicap(widget.handicapIndex);
    }
    if (Hive.isBoxOpen('auth_box')) {
      final userMap = Hive.box('auth_box').get('user');
      if (userMap is Map) {
        final isPro = userMap['isPro'] == true ||
            userMap['classification']?.toString().toUpperCase() == 'PROFESSIONAL' ||
            userMap['category']?.toString().toUpperCase() == 'PRO';
        if (isPro) return '0.0';
      }
    }
    return _isEmptyState ? '36.0' : '11.8';
  }

  List<Map<String, dynamic>> get _activeRounds {
    final raw = _profileData?['recentRounds'];
    if (raw is List && raw.isNotEmpty) {
      return raw.map<Map<String, dynamic>>((r) {
        final map = r is Map ? r : const {};
        final diffVal = double.tryParse((map['scoreDifferential'] ?? 0).toString()) ?? 0.0;
        final esrVal = double.tryParse((map['esrAdjustment'] ?? 0).toString()) ?? 0.0;
        final isCounted = map['status'] == 'COUNTED' || map['isCounting'] == true;
        return {
          'day': (map['day'] ?? '01').toString(),
          'month': (map['month'] ?? 'JAN').toString(),
          'courseName': (map['courseName'] ?? 'Golf Course').toString(),
          'gross': map['grossScore'] ?? 72,
          'diff': diffVal.toStringAsFixed(1),
          'esrAdjustment': esrVal,
          'status': isCounted ? 'COUNTED' : 'EXCLUDED',
        };
      }).toList();
    }
    if (_isPopulatedDemo) {
      return _dummyWhsRounds;
    }
    return const [];
  }

  bool get _hasPlayedRounds => _activeRounds.isNotEmpty;

  int get _totalRoundsCount {
    final profileRounds =
        int.tryParse((_profileData?['roundsCount'] ?? 0).toString()) ?? 0;
    final actual = profileRounds > _activeRounds.length
        ? profileRounds
        : _activeRounds.length;
    if (_isPopulatedDemo && actual < 20) return 20;
    return actual;
  }

  bool get _hasMinimumTwentyRounds {
    final profileRounds =
        int.tryParse((_profileData?['roundsCount'] ?? 0).toString()) ?? 0;
    return profileRounds >= 20;
  }

  String get _bestRoundDisplay {
    final best = _profileData?['bestRoundGross'];
    if (best != null) return best.toString();
    final rounds = _activeRounds;
    if (rounds.isNotEmpty) {
      final minGross = rounds
          .map((r) => int.tryParse(r['gross'].toString()) ?? 72)
          .reduce((a, b) => a < b ? a : b);
      return minGross.toString();
    }
    return '71';
  }

  String get _averageGrossDisplay {
    final avg = _profileData?['averageGross'];
    if (avg != null) {
      final parsed = double.tryParse(avg.toString());
      if (parsed != null) return parsed.toStringAsFixed(1);
    }
    if (_isPopulatedDemo && (_profileData?['recentRounds'] as List?)?.isEmpty != false) {
      return '79.4';
    }
    final rounds = _activeRounds;
    if (rounds.isNotEmpty) {
      final sum = rounds
          .map((r) => double.tryParse(r['gross'].toString()) ?? 72.0)
          .reduce((a, b) => a + b);
      return (sum / rounds.length).toStringAsFixed(1);
    }
    return '79.4';
  }

  String get _countedRoundsDisplay {
    final counted = _profileData?['countedRoundsCount'];
    if (counted != null && int.tryParse(counted.toString()) != null && int.parse(counted.toString()) > 0) {
      return counted.toString();
    }
    if (_isPopulatedDemo) return '8';
    if (_hasPlayedRounds) {
      return _activeRounds.where((r) => r['status'] == 'COUNTED').length.toString();
    }
    return '8';
  }

  String get _trendDirection {
    if (_isPopulatedDemo && (_profileData?['trendDirection'] == null)) return 'DOWN';
    if (!_hasPlayedRounds) return 'ESTABLISHING';
    return (_profileData?['trendDirection'] ?? 'DOWN').toString();
  }

  String get _updatedAgoText {
    if (_isPopulatedDemo && (_profileData?['updatedAgoText'] == null)) {
      return 'Updated 2 days ago';
    }
    if (!_hasPlayedRounds) {
      return 'Establishing ($_totalRoundsCount/20 rounds)';
    }
    return (_profileData?['updatedAgoText'] ?? 'Updated 2 days ago').toString();
  }

  List<Map<String, dynamic>> get _filteredTrendSeries {
    final raw = _profileData?['indexTrend'];
    if (raw is List && raw.isNotEmpty) {
      final all = raw.map<Map<String, dynamic>>((e) => Map<String, dynamic>.from(e as Map)).toList();
      final cutoffDays = _selectedPeriod == '3M' ? 90 : _selectedPeriod == '6M' ? 180 : 365;
      final cutoff = DateTime.now().subtract(Duration(days: cutoffDays));
      final filtered = all.where((pt) {
        final dtStr = (pt['recordedAt'] ?? pt['date'] ?? '').toString();
        final dt = DateTime.tryParse(dtStr);
        return dt != null ? dt.isAfter(cutoff) : true;
      }).toList();
      return filtered.isNotEmpty ? filtered : all;
    }
    if (_isPopulatedDemo) {
      if (_selectedPeriod == '6M') {
        return const [
          {'label': 'FEB 02', 'index': 13.8},
          {'label': 'MAR 14', 'index': 13.4},
          {'label': 'APR 22', 'index': 13.1},
          {'label': 'MAY 19', 'index': 12.6},
          {'label': 'JUN 18', 'index': 12.2},
          {'label': 'TODAY', 'index': 11.8},
        ];
      }
      if (_selectedPeriod == '1Y') {
        return const [
          {'label': 'AUG 10', 'index': 14.4},
          {'label': 'OCT 25', 'index': 13.9},
          {'label': 'JAN 12', 'index': 13.5},
          {'label': 'APR 05', 'index': 12.9},
          {'label': 'JUN 15', 'index': 12.3},
          {'label': 'TODAY', 'index': 11.8},
        ];
      }
      return const [
        {'label': 'MAY 12', 'index': 13.2},
        {'label': 'MAY 28', 'index': 12.9},
        {'label': 'JUN 11', 'index': 12.6},
        {'label': 'JUN 24', 'index': 12.3},
        {'label': 'JUL 08', 'index': 12.1},
        {'label': 'TODAY', 'index': 11.8},
      ];
    }
    return const [];
  }

  @override
  Widget build(BuildContext context) {
    if (_isLoading && _profileData == null) {
      return const HandicapTrackerSkeleton();
    }

    final rounds = _activeRounds;
    final visibleRounds = _showAllRounds ? rounds : rounds.take(3).toList();
    final trendPoints = _filteredTrendSeries;
    final trendValues = trendPoints
        .map((pt) => double.tryParse((pt['index'] ?? 0).toString()) ?? 0.0)
        .toList();

    final roundsSubtitle = trendPoints.isNotEmpty
        ? '${trendPoints.length} ${trendPoints.length == 1 ? 'round' : 'rounds'} in window'
        : '0 rounds recorded';
    final startAxisLabel = trendPoints.isNotEmpty
        ? (trendPoints.first['label'] ?? trendPoints.first['date'] ?? '').toString()
        : '';
    final endAxisLabel = trendPoints.length >= 2
        ? (trendPoints.last['label'] ?? trendPoints.last['date'] ?? '').toString()
        : trendPoints.length == 1
            ? 'TODAY'
            : '';

    final lowIndex = _profileData?['lowHandicapIndex'];
    final esrApplied = _profileData?['esrApplied'] == true;
    final esrAdj = _profileData?['esrAdjustment'] ?? 0;
    final softCapApplied = _profileData?['softCapApplied'] == true;
    final hardCapApplied = _profileData?['hardCapApplied'] == true;

    if (_isEmptyState) {
      final emptyRoundsCount = _totalRoundsCount.clamp(0, 19);
      final progressFraction = emptyRoundsCount / 20.0;
      String bestCalculated = '-';
      if (emptyRoundsCount > 0) {
        final rawRounds = _profileData?['recentRounds'];
        if (rawRounds is List && rawRounds.isNotEmpty) {
          final diffs = rawRounds
              .map((r) => r is Map ? double.tryParse((r['scoreDifferential'] ?? '').toString()) : null)
              .whereType<double>()
              .toList();
          if (diffs.isNotEmpty) {
            bestCalculated = diffs.reduce((a, b) => a < b ? a : b).toStringAsFixed(1);
          }
        }
        if (bestCalculated == '-') {
          bestCalculated = _formattedIndex;
        }
      }
      final hcpAccuracy = emptyRoundsCount >= 15
          ? 'High'
          : emptyRoundsCount >= 5
              ? 'Medium'
              : 'Low';

      return Scaffold(
        backgroundColor: const Color(0xFFF4F6F3),
        body: SafeArea(
          child: Column(
            children: [
              // Sticky Top Navigation Header (App Default Crisp White Header, No Filter or Info Buttons)
              Container(
                width: double.infinity,
                padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 14),
                decoration: const BoxDecoration(
                  color: Colors.white,
                  border: Border(
                    bottom: BorderSide(color: Color(0xFFF1F5F9), width: 1),
                  ),
                ),
                child: Center(
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 440),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        GestureDetector(
                          onTap: () => Navigator.of(context).pop(),
                          child: Container(
                            width: 40,
                            height: 40,
                            decoration: BoxDecoration(
                              color: Colors.white,
                              shape: BoxShape.circle,
                              border: Border.all(color: const Color(0xFFE2E8F0)),
                              boxShadow: const [
                                BoxShadow(
                                  color: Color(0x0D000000),
                                  blurRadius: 2,
                                  offset: Offset(0, 1),
                                ),
                              ],
                            ),
                            child: const Center(
                              child: Icon(
                                Icons.arrow_back_rounded,
                                size: 20,
                                color: Color(0xFF0F172A),
                              ),
                            ),
                          ),
                        ),
                        Text(
                          'Handicap',
                          style: GoogleFonts.plusJakartaSans(
                            fontSize: 17,
                            fontWeight: FontWeight.w700,
                            color: const Color(0xFF0F172A),
                            letterSpacing: -0.3,
                          ),
                        ),
                        const SizedBox(width: 40, height: 40),
                      ],
                    ),
                  ),
                ),
              ),

              Expanded(
                child: RefreshIndicator(
                  color: const Color(0xFF00C853),
                  onRefresh: () => _fetchHandicapProfile(silent: true),
                  child: SingleChildScrollView(
                    physics: const AlwaysScrollableScrollPhysics(
                      parent: BouncingScrollPhysics(),
                    ),
                    child: Center(
                      child: ConstrainedBox(
                        constraints: BoxConstraints(
                          maxWidth: MediaQuery.of(context).size.width > 600 ? 580 : 440,
                        ),
                        child: Padding(
                          padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              // 1. Deep Green Handicap Hero Card (Matches 3rd Attached Card Background)
                              Container(
                                width: double.infinity,
                                padding: const EdgeInsets.all(24),
                                decoration: BoxDecoration(
                                  gradient: const LinearGradient(
                                    begin: Alignment.topLeft,
                                    end: Alignment.bottomRight,
                                    colors: [
                                      Color(0xFF073824),
                                      Color(0xFF052417),
                                      Color(0xFF02180F),
                                    ],
                                  ),
                                  borderRadius: BorderRadius.circular(28),
                                  border: Border.all(color: const Color(0xFF0D3826)),
                                  boxShadow: [
                                    BoxShadow(
                                      color: const Color(0xFF052417).withOpacity(0.20),
                                      blurRadius: 32,
                                      offset: const Offset(0, 14),
                                    ),
                                  ],
                                ),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      'CURRENT HCP\nINDEX',
                                      style: GoogleFonts.plusJakartaSans(
                                        fontSize: 10.5,
                                        fontWeight: FontWeight.w700,
                                        letterSpacing: 1.2,
                                        height: 1.25,
                                        color: const Color(0xFF00C853),
                                      ),
                                    ),
                                    const SizedBox(height: 18),
                                    Row(
                                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                      crossAxisAlignment: CrossAxisAlignment.center,
                                      children: [
                                        Row(
                                          crossAxisAlignment: CrossAxisAlignment.baseline,
                                          textBaseline: TextBaseline.alphabetic,
                                          children: [
                                            Text(
                                              _formattedIndex,
                                              style: GoogleFonts.plusJakartaSans(
                                                fontSize: 52,
                                                fontWeight: FontWeight.w700,
                                                color: Colors.white,
                                                letterSpacing: -1.2,
                                                height: 1.0,
                                              ),
                                            ),
                                            const SizedBox(width: 10),
                                            Text(
                                              'Index',
                                              style: GoogleFonts.plusJakartaSans(
                                                fontSize: 14,
                                                fontWeight: FontWeight.w600,
                                                color: Colors.white.withOpacity(0.60),
                                              ),
                                            ),
                                          ],
                                        ),
                                        GestureDetector(
                                          onTap: () async {
                                            final shareText = 'My OpenClub Handicap Index is $_formattedIndex. Track your handicap and live tournament rounds on OpenClub!';
                                            await Clipboard.setData(ClipboardData(text: shareText));
                                            if (context.mounted) {
                                              ScaffoldMessenger.of(context).showSnackBar(
                                                SnackBar(
                                                  backgroundColor: const Color(0xFF009A60),
                                                  behavior: SnackBarBehavior.floating,
                                                  shape: RoundedRectangleBorder(
                                                    borderRadius: BorderRadius.circular(12),
                                                  ),
                                                  content: Row(
                                                    children: [
                                                      const Icon(
                                                        Icons.check_circle_rounded,
                                                        color: Colors.white,
                                                        size: 18,
                                                      ),
                                                      const SizedBox(width: 8),
                                                      Expanded(
                                                        child: Text(
                                                          'Handicap Index $_formattedIndex copied to clipboard!',
                                                          style: GoogleFonts.plusJakartaSans(
                                                            fontSize: 12.5,
                                                            fontWeight: FontWeight.w600,
                                                            color: Colors.white,
                                                          ),
                                                        ),
                                                      ),
                                                    ],
                                                  ),
                                                ),
                                              );
                                            }
                                          },
                                          child: Container(
                                            width: 36,
                                            height: 36,
                                            decoration: BoxDecoration(
                                              color: Colors.white.withOpacity(0.12),
                                              shape: BoxShape.circle,
                                              border: Border.all(
                                                color: Colors.white.withOpacity(0.18),
                                              ),
                                            ),
                                            child: const Center(
                                              child: Icon(
                                                Icons.ios_share_rounded,
                                                size: 16,
                                                color: Colors.white,
                                              ),
                                            ),
                                          ),
                                        ),
                                      ],
                                    ),
                                    const SizedBox(height: 14),
                                    Text(
                                      'OpenClub Handicap',
                                      style: GoogleFonts.plusJakartaSans(
                                        fontSize: 12,
                                        fontWeight: FontWeight.w500,
                                        color: Colors.white.withOpacity(0.60),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              const SizedBox(height: 16),

                              // 2. Handicap Progress Card (Matches Current HCP Index Gradient)
                              Container(
                                width: double.infinity,
                                padding: const EdgeInsets.all(22),
                                decoration: BoxDecoration(
                                  gradient: const LinearGradient(
                                    begin: Alignment.topLeft,
                                    end: Alignment.bottomRight,
                                    colors: [
                                      Color(0xFF073824),
                                      Color(0xFF052417),
                                      Color(0xFF02180F),
                                    ],
                                  ),
                                  borderRadius: BorderRadius.circular(16),
                                  border: Border.all(color: const Color(0xFF0D3826)),
                                ),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      'Handicap Progress',
                                      style: GoogleFonts.plusJakartaSans(
                                        fontSize: 16,
                                        fontWeight: FontWeight.w700,
                                        color: Colors.white,
                                      ),
                                    ),
                                    const SizedBox(height: 6),
                                    Text(
                                      'Add 20 rounds to your history to get the most accurate handicap.',
                                      style: GoogleFonts.plusJakartaSans(
                                        fontSize: 13,
                                        fontWeight: FontWeight.w400,
                                        color: const Color(0xFF8FAEA2),
                                        height: 1.4,
                                      ),
                                    ),
                                    const SizedBox(height: 28),

                                    // Circular 0/20 Progress Ring (Wired to emptyRoundsCount / 20)
                                    Center(
                                      child: SizedBox(
                                        width: 120,
                                        height: 120,
                                        child: Stack(
                                          alignment: Alignment.center,
                                          children: [
                                            SizedBox(
                                              width: 120,
                                              height: 120,
                                              child: CircularProgressIndicator(
                                                value: progressFraction > 0 ? progressFraction : 0.0,
                                                strokeWidth: 9,
                                                backgroundColor: Colors.white.withOpacity(0.16),
                                                valueColor: const AlwaysStoppedAnimation<Color>(
                                                  Color(0xFF00C853),
                                                ),
                                              ),
                                            ),
                                            RichText(
                                              text: TextSpan(
                                                children: [
                                                  TextSpan(
                                                    text: '$emptyRoundsCount',
                                                    style: GoogleFonts.plusJakartaSans(
                                                      fontSize: 22,
                                                      fontWeight: FontWeight.w700,
                                                      color: Colors.white,
                                                    ),
                                                  ),
                                                  TextSpan(
                                                    text: '/20',
                                                    style: GoogleFonts.plusJakartaSans(
                                                      fontSize: 20,
                                                      fontWeight: FontWeight.w400,
                                                      color: Colors.white.withOpacity(0.80),
                                                    ),
                                                  ),
                                                ],
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                    ),
                                    const SizedBox(height: 28),

                                    // Bottom 2 Columns: Best calculated | HCP accuracy
                                    Row(
                                      children: [
                                        Expanded(
                                          child: Column(
                                            children: [
                                              Text(
                                                bestCalculated,
                                                style: GoogleFonts.plusJakartaSans(
                                                  fontSize: 18,
                                                  fontWeight: FontWeight.w700,
                                                  color: Colors.white,
                                                ),
                                              ),
                                              const SizedBox(height: 4),
                                              Text(
                                                'Best calculated',
                                                style: GoogleFonts.plusJakartaSans(
                                                  fontSize: 12,
                                                  fontWeight: FontWeight.w400,
                                                  color: const Color(0xFF8FAEA2),
                                                ),
                                              ),
                                            ],
                                          ),
                                        ),
                                        Expanded(
                                          child: Column(
                                            children: [
                                              Text(
                                                hcpAccuracy,
                                                style: GoogleFonts.plusJakartaSans(
                                                  fontSize: 18,
                                                  fontWeight: FontWeight.w700,
                                                  color: Colors.white,
                                                ),
                                              ),
                                              const SizedBox(height: 4),
                                              Text(
                                                'HCP accuracy',
                                                style: GoogleFonts.plusJakartaSans(
                                                  fontSize: 12,
                                                  fontWeight: FontWeight.w400,
                                                  color: const Color(0xFF8FAEA2),
                                                ),
                                              ),
                                            ],
                                          ),
                                        ),
                                      ],
                                    ),
                                  ],
                                ),
                              ),
                              const SizedBox(height: 16),

                              // 3. Soft Mint Empty Notice Card (Matches 4th Attached Official Index Card Design)
                              Container(
                                width: double.infinity,
                                padding: const EdgeInsets.all(16),
                                decoration: BoxDecoration(
                                  color: const Color(0xFFE8F8EE).withOpacity(0.85),
                                  borderRadius: BorderRadius.circular(16),
                                  border: Border.all(
                                    color: const Color(0xFF00C853).withOpacity(0.20),
                                  ),
                                ),
                                child: Row(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Container(
                                      width: 44,
                                      height: 44,
                                      decoration: BoxDecoration(
                                        color: Colors.white,
                                        borderRadius: BorderRadius.circular(14),
                                        boxShadow: [
                                          BoxShadow(
                                            color: Colors.black.withOpacity(0.04),
                                            blurRadius: 4,
                                            offset: const Offset(0, 1),
                                          ),
                                        ],
                                      ),
                                      child: const Center(
                                        child: Icon(
                                          Icons.flag_rounded,
                                          size: 20,
                                          color: Color(0xFF00C853),
                                        ),
                                      ),
                                    ),
                                    const SizedBox(width: 14),
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            emptyRoundsCount == 0 ? 'Get Started' : 'Building Your Index',
                                            style: GoogleFonts.plusJakartaSans(
                                              fontSize: 14,
                                              fontWeight: FontWeight.w700,
                                              color: const Color(0xFF0F172A),
                                            ),
                                          ),
                                          const SizedBox(height: 4),
                                          Text(
                                            emptyRoundsCount == 0
                                                ? 'Play your first rounds with OpenClub to start calculating your OpenClub Handicap.'
                                                : '$emptyRoundsCount of 20 rounds played. Play ${20 - emptyRoundsCount} more ${20 - emptyRoundsCount == 1 ? 'round' : 'rounds'} with OpenClub to unlock full handicap analytics.',
                                            style: GoogleFonts.plusJakartaSans(
                                              fontSize: 12,
                                              fontWeight: FontWeight.w500,
                                              color: const Color(0xFF64748B),
                                              height: 1.45,
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      );
    }

    return Scaffold(
      backgroundColor: const Color(0xFFF4F6F3),
      body: SafeArea(
        child: Column(
          children: [
            // Sticky Top Navigation Header (No Filter or Info Buttons)
            Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 14),
              decoration: const BoxDecoration(
                color: Colors.white,
                border: Border(
                  bottom: BorderSide(color: Color(0xFFF1F5F9), width: 1),
                ),
              ),
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 440),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      GestureDetector(
                        onTap: () => Navigator.of(context).pop(),
                        child: Container(
                          width: 40,
                          height: 40,
                          decoration: BoxDecoration(
                            color: Colors.white,
                            shape: BoxShape.circle,
                            border: Border.all(color: const Color(0xFFE2E8F0)),
                            boxShadow: const [
                              BoxShadow(
                                color: Color(0x0D000000),
                                blurRadius: 2,
                                offset: Offset(0, 1),
                              ),
                            ],
                          ),
                          child: const Center(
                            child: Icon(
                              Icons.arrow_back_rounded,
                              size: 20,
                              color: Color(0xFF0F172A),
                            ),
                          ),
                        ),
                      ),
                      Text(
                        'Handicap',
                        style: GoogleFonts.plusJakartaSans(
                          fontSize: 17,
                          fontWeight: FontWeight.w700,
                          color: const Color(0xFF0F172A),
                          letterSpacing: -0.3,
                        ),
                      ),
                      const SizedBox(width: 40, height: 40),
                    ],
                  ),
                ),
              ),
            ),

            // Main Scrollable Body with Pull-to-Refresh
            Expanded(
              child: RefreshIndicator(
                color: const Color(0xFF00C853),
                onRefresh: () => _fetchHandicapProfile(silent: true),
                child: SingleChildScrollView(
                  physics: const AlwaysScrollableScrollPhysics(
                    parent: BouncingScrollPhysics(),
                  ),
                  child: Center(
                    child: ConstrainedBox(
                      constraints: BoxConstraints(
                        maxWidth: MediaQuery.of(context).size.width > 600 ? 580 : 440,
                      ),
                      child: Padding(
                        padding: const EdgeInsets.fromLTRB(16, 20, 16, 32),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                                  // 1. Current HCP Index Hero Card
                                  Container(
                                    width: double.infinity,
                                    padding: const EdgeInsets.all(24),
                                    decoration: BoxDecoration(
                                      gradient: const LinearGradient(
                                        begin: Alignment.topLeft,
                                        end: Alignment.bottomRight,
                                        colors: [
                                          Color(0xFF073824),
                                          Color(0xFF052417),
                                          Color(0xFF02180F),
                                        ],
                                      ),
                                      borderRadius: BorderRadius.circular(28),
                                      border: Border.all(color: const Color(0xFF0D3826)),
                                      boxShadow: [
                                        BoxShadow(
                                          color: const Color(0xFF002B24).withOpacity(0.20),
                                          blurRadius: 32,
                                          offset: const Offset(0, 14),
                                        ),
                                      ],
                                    ),
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        // Top Row: CURRENT HCP INDEX + Status Pill
                                        Row(
                                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                          children: [
                                            Text(
                                              'CURRENT HCP\nINDEX',
                                              style: GoogleFonts.plusJakartaSans(
                                                fontSize: 10.5,
                                                fontWeight: FontWeight.w700,
                                                letterSpacing: 1.2,
                                                height: 1.25,
                                                color: const Color(0xFF00C853),
                                              ),
                                            ),
                                            Container(
                                              padding: const EdgeInsets.symmetric(
                                                horizontal: 14,
                                                vertical: 6,
                                              ),
                                              decoration: BoxDecoration(
                                                color: const Color(0xFF00C853).withOpacity(0.15),
                                                borderRadius: BorderRadius.circular(24),
                                                border: Border.all(
                                                  color: const Color(0xFF00C853).withOpacity(0.25),
                                                ),
                                              ),
                                              child: Row(
                                                mainAxisSize: MainAxisSize.min,
                                                children: [
                                                  Icon(
                                                    _trendDirection == 'ESTABLISHING'
                                                        ? Icons.workspace_premium_rounded
                                                        : _trendDirection == 'UP'
                                                            ? Icons.trending_up_rounded
                                                            : Icons.trending_down_rounded,
                                                    size: 15,
                                                    color: const Color(0xFF00C853),
                                                  ),
                                                  const SizedBox(width: 6),
                                                  Text(
                                                    _trendDirection == 'ESTABLISHING'
                                                        ? 'ESTABLISHING\n$_totalRoundsCount/3 ROUNDS'
                                                        : _trendDirection == 'UP'
                                                            ? 'TRENDING\nUP'
                                                            : _trendDirection == 'DOWN'
                                                                ? 'TRENDING\nDOWN'
                                                                : 'STABLE\nINDEX',
                                                    style: GoogleFonts.plusJakartaSans(
                                                      fontSize: 9.5,
                                                      fontWeight: FontWeight.w700,
                                                      letterSpacing: 0.8,
                                                      height: 1.15,
                                                      color: const Color(0xFF00C853),
                                                    ),
                                                  ),
                                                ],
                                              ),
                                            ),
                                          ],
                                        ),
                                        const SizedBox(height: 20),

                                        // Middle Value Row
                                        Row(
                                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                          crossAxisAlignment: CrossAxisAlignment.center,
                                          children: [
                                            Row(
                                              crossAxisAlignment: CrossAxisAlignment.baseline,
                                              textBaseline: TextBaseline.alphabetic,
                                              children: [
                                                Text(
                                                  _formattedIndex,
                                                  style: GoogleFonts.plusJakartaSans(
                                                    fontSize: 52,
                                                    fontWeight: FontWeight.w700,
                                                    color: Colors.white,
                                                    letterSpacing: -1.2,
                                                    height: 1.0,
                                                  ),
                                                ),
                                                const SizedBox(width: 10),
                                                Text(
                                                  'Index',
                                                  style: GoogleFonts.plusJakartaSans(
                                                    fontSize: 14,
                                                    fontWeight: FontWeight.w600,
                                                    color: Colors.white.withOpacity(0.60),
                                                  ),
                                                ),
                                              ],
                                            ),
                                            GestureDetector(
                                              onTap: () async {
                                                final shareText = 'My OpenClub Handicap Index is $_formattedIndex. Track your handicap and live tournament rounds on OpenClub!';
                                                await Clipboard.setData(ClipboardData(text: shareText));
                                                if (context.mounted) {
                                                  ScaffoldMessenger.of(context).showSnackBar(
                                                    SnackBar(
                                                      backgroundColor: const Color(0xFF009A60),
                                                      behavior: SnackBarBehavior.floating,
                                                      shape: RoundedRectangleBorder(
                                                        borderRadius: BorderRadius.circular(12),
                                                      ),
                                                      content: Row(
                                                        children: [
                                                          const Icon(
                                                            Icons.check_circle_rounded,
                                                            color: Colors.white,
                                                            size: 18,
                                                          ),
                                                          const SizedBox(width: 8),
                                                          Expanded(
                                                            child: Text(
                                                              'Handicap Index $_formattedIndex copied to clipboard!',
                                                              style: GoogleFonts.plusJakartaSans(
                                                                fontSize: 12.5,
                                                                fontWeight: FontWeight.w600,
                                                                color: Colors.white,
                                                              ),
                                                            ),
                                                          ),
                                                        ],
                                                      ),
                                                    ),
                                                  );
                                                }
                                              },
                                              child: Container(
                                                width: 36,
                                                height: 36,
                                                decoration: BoxDecoration(
                                                  color: Colors.white.withOpacity(0.12),
                                                  shape: BoxShape.circle,
                                                  border: Border.all(
                                                    color: Colors.white.withOpacity(0.18),
                                                  ),
                                                ),
                                                child: const Center(
                                                  child: Icon(
                                                    Icons.ios_share_rounded,
                                                    size: 16,
                                                    color: Colors.white,
                                                  ),
                                                ),
                                              ),
                                            ),
                                          ],
                                        ),

                                        // Active WHS Regulation Badges
                                        if ((_hasPlayedRounds && lowIndex != null) ||
                                            esrApplied ||
                                            softCapApplied ||
                                            hardCapApplied) ...[
                                          const SizedBox(height: 12),
                                          Wrap(
                                            spacing: 6,
                                            runSpacing: 6,
                                            children: [
                                              if (_hasPlayedRounds && lowIndex != null)
                                                Container(
                                                  padding: const EdgeInsets.symmetric(
                                                    horizontal: 10,
                                                    vertical: 3,
                                                  ),
                                                  decoration: BoxDecoration(
                                                    color: Colors.white.withOpacity(0.10),
                                                    borderRadius: BorderRadius.circular(20),
                                                    border: Border.all(
                                                      color: Colors.white.withOpacity(0.16),
                                                    ),
                                                  ),
                                                  child: Text(
                                                    '365D LOW: ${(double.tryParse(lowIndex.toString()) ?? 0.0).toStringAsFixed(1)}',
                                                    style: GoogleFonts.plusJakartaSans(
                                                      fontSize: 10,
                                                      fontWeight: FontWeight.w700,
                                                      color: Colors.white.withOpacity(0.85),
                                                    ),
                                                  ),
                                                ),
                                              if (esrApplied)
                                                Container(
                                                  padding: const EdgeInsets.symmetric(
                                                    horizontal: 10,
                                                    vertical: 3,
                                                  ),
                                                  decoration: BoxDecoration(
                                                    color: const Color(0xFF00C853).withOpacity(0.20),
                                                    borderRadius: BorderRadius.circular(20),
                                                  ),
                                                  child: Text(
                                                    'ESR $esrAdj APPLIED',
                                                    style: GoogleFonts.plusJakartaSans(
                                                      fontSize: 10,
                                                      fontWeight: FontWeight.w700,
                                                      color: const Color(0xFF00C853),
                                                    ),
                                                  ),
                                                ),
                                              if (softCapApplied && !hardCapApplied)
                                                Container(
                                                  padding: const EdgeInsets.symmetric(
                                                    horizontal: 10,
                                                    vertical: 3,
                                                  ),
                                                  decoration: BoxDecoration(
                                                    color: Colors.amber.withOpacity(0.20),
                                                    borderRadius: BorderRadius.circular(20),
                                                  ),
                                                  child: Text(
                                                    'SOFT CAP (50% BRAKE)',
                                                    style: GoogleFonts.plusJakartaSans(
                                                      fontSize: 10,
                                                      fontWeight: FontWeight.w700,
                                                      color: Colors.amber.shade300,
                                                    ),
                                                  ),
                                                ),
                                              if (hardCapApplied)
                                                Container(
                                                  padding: const EdgeInsets.symmetric(
                                                    horizontal: 10,
                                                    vertical: 3,
                                                  ),
                                                  decoration: BoxDecoration(
                                                    color: Colors.redAccent.withOpacity(0.20),
                                                    borderRadius: BorderRadius.circular(20),
                                                  ),
                                                  child: Text(
                                                    'HARD CAP (+5.0 MAX)',
                                                    style: GoogleFonts.plusJakartaSans(
                                                      fontSize: 10,
                                                      fontWeight: FontWeight.w700,
                                                      color: Colors.red.shade200,
                                                    ),
                                                  ),
                                                ),
                                            ],
                                          ),
                                        ],
                                        const SizedBox(height: 14),

                                        // Bottom Subtitle
                                        Text(
                                          '$_updatedAgoText · Official calculation',
                                          style: GoogleFonts.plusJakartaSans(
                                            fontSize: 12,
                                            fontWeight: FontWeight.w500,
                                            color: Colors.white.withOpacity(0.60),
                                            height: 1.4,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                  const SizedBox(height: 20),

                                  // 2. Three Stat Tiles Row
                                  Row(
                                    children: [
                                      Expanded(
                                        child: _buildStatTile(
                                          label: 'BEST\nROUND',
                                          value: _bestRoundDisplay,
                                          subLabel: 'Gross',
                                        ),
                                      ),
                                      const SizedBox(width: 12),
                                      Expanded(
                                        child: _buildStatTile(
                                          label: 'AVERAGE\n',
                                          value: _averageGrossDisplay,
                                          subLabel: 'Gross',
                                        ),
                                      ),
                                      const SizedBox(width: 12),
                                      Expanded(
                                        child: _buildStatTile(
                                          label: '365D\nLOW',
                                          value: lowIndex != null
                                              ? (double.tryParse(lowIndex.toString()) ?? 11.2).toStringAsFixed(1)
                                              : '11.2',
                                          subLabel: '365d Anchor',
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 20),

                                  // 3. Index Trend Chart Card
                                  Container(
                                    width: double.infinity,
                                    padding: const EdgeInsets.all(20),
                                    decoration: BoxDecoration(
                                      color: Colors.white,
                                      borderRadius: BorderRadius.circular(16),
                                      border: Border.all(
                                        color: const Color(0xFFE2E8F0).withOpacity(0.85),
                                      ),
                                      boxShadow: [
                                        BoxShadow(
                                          color: Colors.black.withOpacity(0.03),
                                          blurRadius: 8,
                                          offset: const Offset(0, 2),
                                        ),
                                      ],
                                    ),
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        // Card Header
                                        Row(
                                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                          crossAxisAlignment: CrossAxisAlignment.start,
                                          children: [
                                            Column(
                                              crossAxisAlignment: CrossAxisAlignment.start,
                                              children: [
                                                Text(
                                                  'Index Trend',
                                                  style: GoogleFonts.plusJakartaSans(
                                                    fontSize: 16,
                                                    fontWeight: FontWeight.w700,
                                                    color: const Color(0xFF0F172A),
                                                    letterSpacing: -0.2,
                                                  ),
                                                ),
                                                const SizedBox(height: 2),
                                                Text(
                                                  roundsSubtitle,
                                                  style: GoogleFonts.plusJakartaSans(
                                                    fontSize: 12,
                                                    fontWeight: FontWeight.w500,
                                                    color: const Color(0xFF64748B),
                                                  ),
                                                ),
                                              ],
                                            ),

                                            // Segmented Timeframe Toggle (3M | 6M | 1Y)
                                            Container(
                                              padding: const EdgeInsets.all(4),
                                              decoration: BoxDecoration(
                                                color: const Color(0xFFF4F5F7),
                                                borderRadius: BorderRadius.circular(12),
                                              ),
                                              child: Row(
                                                mainAxisSize: MainAxisSize.min,
                                                children: ['3M', '6M', '1Y'].map((period) {
                                                  final isSelected = _selectedPeriod == period;
                                                  return GestureDetector(
                                                    onTap: () {
                                                      if (_selectedPeriod != period) {
                                                        setState(() => _selectedPeriod = period);
                                                        _chartAnimationController.forward(from: 0.0);
                                                      }
                                                    },
                                                    child: Container(
                                                      padding: const EdgeInsets.symmetric(
                                                        horizontal: 10,
                                                        vertical: 4,
                                                      ),
                                                      decoration: BoxDecoration(
                                                        color: isSelected ? Colors.white : Colors.transparent,
                                                        borderRadius: BorderRadius.circular(8),
                                                        boxShadow: isSelected
                                                            ? [
                                                                BoxShadow(
                                                                  color: Colors.black.withOpacity(0.05),
                                                                  blurRadius: 2,
                                                                  offset: const Offset(0, 1),
                                                                ),
                                                              ]
                                                            : null,
                                                      ),
                                                      child: Text(
                                                        period,
                                                        style: GoogleFonts.plusJakartaSans(
                                                          fontSize: 11,
                                                          fontWeight: FontWeight.w700,
                                                          color: isSelected
                                                              ? const Color(0xFF0F172A)
                                                              : const Color(0xFF64748B),
                                                        ),
                                                      ),
                                                    ),
                                                  );
                                                }).toList(),
                                              ),
                                            ),
                                          ],
                                        ),
                                        const SizedBox(height: 16),

                                        // Line Chart Area (Animated Strict DB Data)
                                        SizedBox(
                                          height: 140,
                                          width: double.infinity,
                                          child: AnimatedBuilder(
                                            animation: _chartAnimation,
                                            builder: (context, child) {
                                              return CustomPaint(
                                                painter: _HcpIndexTrendChartPainter(
                                                  trendValues: trendValues,
                                                  progress: _chartAnimation.value,
                                                ),
                                              );
                                            },
                                          ),
                                        ),
                                        const SizedBox(height: 12),

                                        // X-Axis Date Labels
                                        Row(
                                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                          children: [
                                            Text(
                                              startAxisLabel,
                                              style: GoogleFonts.plusJakartaSans(
                                                fontSize: 10,
                                                fontWeight: FontWeight.w700,
                                                letterSpacing: 0.8,
                                                color: const Color(0xFF64748B),
                                              ),
                                            ),
                                            Text(
                                              endAxisLabel,
                                              style: GoogleFonts.plusJakartaSans(
                                                fontSize: 10,
                                                fontWeight: FontWeight.w700,
                                                letterSpacing: 0.8,
                                                color: const Color(0xFF64748B),
                                              ),
                                            ),
                                          ],
                                        ),
                                      ],
                                    ),
                                  ),
                                  const SizedBox(height: 20),

                                  // 4. Recent Rounds Header
                                  Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Text(
                                        'Recent Rounds',
                                        style: GoogleFonts.plusJakartaSans(
                                          fontSize: 17,
                                          fontWeight: FontWeight.w700,
                                          color: const Color(0xFF0F172A),
                                          letterSpacing: -0.2,
                                        ),
                                      ),
                                      if (rounds.length > 3)
                                        GestureDetector(
                                          onTap: () => setState(() => _showAllRounds = !_showAllRounds),
                                          child: Text(
                                            _showAllRounds ? 'SHOW LESS' : 'SEE ALL',
                                            style: GoogleFonts.plusJakartaSans(
                                              fontSize: 11,
                                              fontWeight: FontWeight.w700,
                                              letterSpacing: 0.8,
                                              color: const Color(0xFF00C853),
                                            ),
                                          ),
                                        ),
                                    ],
                                  ),
                                  const SizedBox(height: 14),

                                  // Recent Rounds List (Replicates Home Tournament Card UI)
                                  ...visibleRounds.map((round) {
                                    final isCounted = round['status'] == 'COUNTED';
                                    final esrVal = (round['esrAdjustment'] as num?)?.toDouble() ?? 0.0;
                                    return Padding(
                                      padding: const EdgeInsets.only(bottom: 12),
                                      child: Container(
                                        width: double.infinity,
                                        padding: const EdgeInsets.all(14),
                                        decoration: BoxDecoration(
                                          color: Colors.white,
                                          borderRadius: BorderRadius.circular(16),
                                          border: Border.all(
                                            color: const Color(0xFFE2E8F0).withOpacity(0.90),
                                          ),
                                          boxShadow: [
                                            BoxShadow(
                                              color: Colors.black.withOpacity(0.03),
                                              blurRadius: 8,
                                              offset: const Offset(0, 2),
                                            ),
                                          ],
                                        ),
                                        child: Row(
                                          children: [
                                            // Mint Date Block (Matches Home Tournament Card)
                                            Container(
                                              width: 52,
                                              height: 52,
                                              decoration: BoxDecoration(
                                                color: const Color(0xFFEAF7EE),
                                                borderRadius: BorderRadius.circular(12),
                                                border: Border.all(
                                                  color: const Color(0xFFC6F0DB).withOpacity(0.7),
                                                ),
                                              ),
                                              child: Column(
                                                mainAxisAlignment: MainAxisAlignment.center,
                                                children: [
                                                  Text(
                                                    round['day'].toString(),
                                                    style: GoogleFonts.plusJakartaSans(
                                                      fontSize: 18,
                                                      fontWeight: FontWeight.w700,
                                                      color: const Color(0xFF009A60),
                                                      height: 1.0,
                                                    ),
                                                  ),
                                                  const SizedBox(height: 3),
                                                  Text(
                                                    round['month'].toString(),
                                                    style: GoogleFonts.plusJakartaSans(
                                                      fontSize: 9.5,
                                                      fontWeight: FontWeight.w700,
                                                      letterSpacing: 0.8,
                                                      color: const Color(0xFF009A60),
                                                    ),
                                                  ),
                                                ],
                                              ),
                                            ),
                                            const SizedBox(width: 14),

                                            // Course Name & Gross | Diff
                                            Expanded(
                                              child: Column(
                                                crossAxisAlignment: CrossAxisAlignment.start,
                                                children: [
                                                  Text(
                                                    round['courseName'].toString(),
                                                    maxLines: 1,
                                                    overflow: TextOverflow.ellipsis,
                                                    style: GoogleFonts.plusJakartaSans(
                                                      fontSize: 15,
                                                      fontWeight: FontWeight.w700,
                                                      color: const Color(0xFF0F172A),
                                                    ),
                                                  ),
                                                  const SizedBox(height: 3),
                                                  Row(
                                                    children: [
                                                      Text(
                                                        'Gross ${round['gross']}',
                                                        style: GoogleFonts.plusJakartaSans(
                                                          fontSize: 12,
                                                          fontWeight: FontWeight.w500,
                                                          color: const Color(0xFF64748B),
                                                        ),
                                                      ),
                                                      Padding(
                                                        padding: const EdgeInsets.symmetric(horizontal: 6),
                                                        child: Text(
                                                          '|',
                                                          style: GoogleFonts.plusJakartaSans(
                                                            fontSize: 12,
                                                            color: const Color(0xFFCBD5E1),
                                                          ),
                                                        ),
                                                      ),
                                                      Flexible(
                                                        child: Text(
                                                          'Diff ${round['diff']}${esrVal < 0 ? ' · ESR ${esrVal.toStringAsFixed(1)}' : ''}',
                                                          overflow: TextOverflow.ellipsis,
                                                          style: GoogleFonts.plusJakartaSans(
                                                            fontSize: 12,
                                                            fontWeight: FontWeight.w600,
                                                            color: const Color(0xFF009A60),
                                                          ),
                                                        ),
                                                      ),
                                                    ],
                                                  ),
                                                ],
                                              ),
                                            ),
                                            const SizedBox(width: 10),

                                            // Status Pill Badge
                                            Container(
                                              padding: const EdgeInsets.symmetric(
                                                horizontal: 12,
                                                vertical: 6,
                                              ),
                                              decoration: BoxDecoration(
                                                color: isCounted
                                                    ? const Color(0xFFEAF7EE)
                                                    : const Color(0xFFF4F5F7),
                                                borderRadius: BorderRadius.circular(20),
                                                border: isCounted
                                                    ? Border.all(
                                                        color: const Color(0xFFC6F0DB).withOpacity(0.8),
                                                      )
                                                    : null,
                                              ),
                                              child: Text(
                                                round['status'].toString(),
                                                style: GoogleFonts.plusJakartaSans(
                                                  fontSize: 10,
                                                  fontWeight: FontWeight.w700,
                                                  letterSpacing: 0.8,
                                                  color: isCounted
                                                      ? const Color(0xFF009A60)
                                                      : const Color(0xFF64748B),
                                                ),
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                    );
                                  }),
                                  const SizedBox(height: 8),

                                  // 5. Official Index WHS Notice Card
                                  Container(
                                    width: double.infinity,
                                    padding: const EdgeInsets.all(16),
                                    decoration: BoxDecoration(
                                      color: const Color(0xFFE8F8EE).withOpacity(0.85),
                                      borderRadius: BorderRadius.circular(16),
                                      border: Border.all(
                                        color: const Color(0xFF00C853).withOpacity(0.20),
                                      ),
                                    ),
                                    child: Row(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Container(
                                          width: 44,
                                          height: 44,
                                          decoration: BoxDecoration(
                                            color: Colors.white,
                                            borderRadius: BorderRadius.circular(14),
                                            boxShadow: [
                                              BoxShadow(
                                                color: Colors.black.withOpacity(0.04),
                                                blurRadius: 4,
                                                offset: const Offset(0, 1),
                                              ),
                                            ],
                                          ),
                                          child: const Center(
                                            child: Icon(
                                              Icons.shield_rounded,
                                              size: 20,
                                              color: Color(0xFF00C853),
                                            ),
                                          ),
                                        ),
                                        const SizedBox(width: 14),
                                        Expanded(
                                          child: Column(
                                            crossAxisAlignment: CrossAxisAlignment.start,
                                            children: [
                                              Text(
                                                'Official index',
                                                style: GoogleFonts.plusJakartaSans(
                                                  fontSize: 14,
                                                  fontWeight: FontWeight.w700,
                                                  color: const Color(0xFF0F172A),
                                                ),
                                              ),
                                              const SizedBox(height: 4),
                                              Text(
                                                'Your index is calculated using your 8 best score differentials from your last 20 rounds. Rounds marked Excluded do not count.',
                                                style: GoogleFonts.plusJakartaSans(
                                                  fontSize: 12,
                                                  fontWeight: FontWeight.w500,
                                                  color: const Color(0xFF64748B),
                                                  height: 1.45,
                                                ),
                                              ),
                                            ],
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ],
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildStatTile({
    required String label,
    required String value,
    required String subLabel,
  }) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0).withOpacity(0.85)),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.03),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            label,
            style: GoogleFonts.plusJakartaSans(
              fontSize: 10,
              fontWeight: FontWeight.w700,
              letterSpacing: 0.8,
              height: 1.25,
              color: const Color(0xFF64748B),
            ),
          ),
          const SizedBox(height: 10),
          Text(
            value,
            style: GoogleFonts.plusJakartaSans(
              fontSize: 22,
              fontWeight: FontWeight.w700,
              color: const Color(0xFF0F172A),
              letterSpacing: -0.5,
              height: 1.0,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            subLabel,
            style: GoogleFonts.plusJakartaSans(
              fontSize: 11,
              fontWeight: FontWeight.w500,
              color: const Color(0xFF94A3B8),
            ),
          ),
        ],
      ),
    );
  }
}

class _HcpIndexTrendChartPainter extends CustomPainter {
  final List<double> trendValues;
  final double progress;

  _HcpIndexTrendChartPainter({
    required this.trendValues,
    this.progress = 1.0,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final gridPaint = Paint()
      ..color = const Color(0xFFF1F5F9)
      ..strokeWidth = 1.0
      ..style = PaintingStyle.stroke;

    // 3 horizontal grid lines
    canvas.drawLine(Offset(0, size.height * 0.15), Offset(size.width, size.height * 0.15), gridPaint);
    canvas.drawLine(Offset(0, size.height * 0.54), Offset(size.width, size.height * 0.54), gridPaint);
    canvas.drawLine(Offset(0, size.height * 0.94), Offset(size.width, size.height * 0.94), gridPaint);

    if (trendValues.isEmpty || progress <= 0.0) return;

    List<Offset> points;
    if (trendValues.length >= 2) {
      final minVal = trendValues.reduce((a, b) => a < b ? a : b);
      final maxVal = trendValues.reduce((a, b) => a > b ? a : b);
      final range = (maxVal - minVal) < 0.5 ? 0.5 : (maxVal - minVal);
      points = List.generate(trendValues.length, (i) {
        final x = 4 + (i / (trendValues.length - 1)) * (size.width - 10);
        final norm = (trendValues[i] - minVal) / range;
        final y = size.height * (0.82 - norm * 0.62);
        return Offset(x, y);
      });
    } else {
      points = [
        Offset(4, size.height * 0.54),
        Offset(size.width - 6, size.height * 0.54),
      ];
    }

    final fullLinePath = Path()..moveTo(points.first.dx, points.first.dy);
    for (int i = 1; i < points.length; i++) {
      fullLinePath.lineTo(points[i].dx, points[i].dy);
    }

    // Extract path up to progress fraction using path metrics
    final animatedLinePath = Path();
    Offset currentTip = points.first;
    final metrics = fullLinePath.computeMetrics().toList();
    if (metrics.isNotEmpty) {
      final totalLength = metrics.fold<double>(0.0, (sum, m) => sum + m.length);
      final currentLength = totalLength * progress.clamp(0.0, 1.0);
      double accumulated = 0.0;
      for (final metric in metrics) {
        if (accumulated + metric.length <= currentLength) {
          animatedLinePath.addPath(metric.extractPath(0.0, metric.length), Offset.zero);
          accumulated += metric.length;
          currentTip = metric.getTangentForOffset(metric.length)?.position ?? currentTip;
        } else if (accumulated < currentLength) {
          final remaining = currentLength - accumulated;
          animatedLinePath.addPath(metric.extractPath(0.0, remaining), Offset.zero);
          currentTip = metric.getTangentForOffset(remaining)?.position ?? currentTip;
          break;
        }
      }
    }

    // Draw shaded gradient area under animated curve
    final areaPath = Path.from(animatedLinePath)
      ..lineTo(currentTip.dx, size.height * 0.96)
      ..lineTo(points.first.dx, size.height * 0.96)
      ..close();

    final areaPaint = Paint()
      ..shader = LinearGradient(
        begin: Alignment.topCenter,
        end: Alignment.bottomCenter,
        colors: [
          const Color(0xFF00C853).withOpacity((0.18 * progress).clamp(0.0, 0.18)),
          const Color(0xFF00C853).withOpacity(0.0),
        ],
      ).createShader(Rect.fromLTWH(0, 0, size.width, size.height))
      ..style = PaintingStyle.fill;

    canvas.drawPath(areaPath, areaPaint);

    // Draw primary trend line
    final strokePaint = Paint()
      ..color = const Color(0xFF00C853)
      ..strokeWidth = 3.0
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round
      ..style = PaintingStyle.stroke;

    canvas.drawPath(animatedLinePath, strokePaint);

    // Data points along revealed line if progress is high
    if (progress > 0.8) {
      final pointAlpha = ((progress - 0.8) / 0.2).clamp(0.0, 1.0);
      final ptPaint = Paint()
        ..color = const Color(0xFF00C853).withOpacity(0.6 * pointAlpha)
        ..style = PaintingStyle.fill;
      for (int i = 0; i < points.length - 1; i++) {
        if (points[i].dx <= currentTip.dx) {
          canvas.drawCircle(points[i], 2.2, ptPaint);
        }
      }
    }

    // Glowing halo around terminal dot
    final haloPaint = Paint()
      ..color = const Color(0xFF00C853).withOpacity((0.25 * progress).clamp(0.0, 0.25))
      ..style = PaintingStyle.fill;
    canvas.drawCircle(currentTip, 8.5, haloPaint);

    // Terminal dot base
    final dotPaint = Paint()
      ..color = const Color(0xFF00C853)
      ..style = PaintingStyle.fill;
    canvas.drawCircle(currentTip, 4.5, dotPaint);

    // Crisp white center dot
    final innerDotPaint = Paint()
      ..color = Colors.white
      ..style = PaintingStyle.fill;
    canvas.drawCircle(currentTip, 1.8, innerDotPaint);
  }

  @override
  bool shouldRepaint(covariant _HcpIndexTrendChartPainter oldDelegate) =>
      oldDelegate.trendValues != trendValues || oldDelegate.progress != progress;
}
