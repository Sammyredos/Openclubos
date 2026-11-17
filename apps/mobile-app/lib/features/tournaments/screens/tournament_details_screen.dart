import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../../core/api/api_client.dart';
import '../../../widgets/skeleton_loader.dart';

class TournamentDetailsScreen extends StatefulWidget {
  final dynamic tournament;

  const TournamentDetailsScreen({super.key, this.tournament});

  @override
  State<TournamentDetailsScreen> createState() => _TournamentDetailsScreenState();
}

class _TournamentDetailsScreenState extends State<TournamentDetailsScreen> {
  final ApiClient _apiClient = ApiClient();
  Map<String, dynamic>? _tournamentData;
  bool _isLoading = true;
  bool _isBookmarked = false;
  String _activeTab = 'OVERVIEW'; // OVERVIEW, RULES, PLAYERS, SPONSORS

  @override
  void initState() {
    super.initState();
    _loadTournamentDetails();
  }

  Future<void> _loadTournamentDetails() async {
    if (widget.tournament is Map<String, dynamic>) {
      final map = widget.tournament as Map<String, dynamic>;
      if (map['name'] != null && map['name'].toString().isNotEmpty) {
        setState(() {
          _tournamentData = Map<String, dynamic>.from(map);
          _isLoading = false;
        });
        return;
      }
    }

    final id = widget.tournament is Map
        ? (widget.tournament['id']?.toString() ?? '')
        : (widget.tournament?.toString() ?? '');
    if (id.isNotEmpty) {
      try {
        final res = await _apiClient.dio.get('/tournaments/$id');
        if (mounted) {
          setState(() {
            _tournamentData = res.data is Map<String, dynamic> ? res.data : null;
            _isLoading = false;
          });
        }
      } catch (_) {
        if (mounted) {
          setState(() {
            _isLoading = false;
          });
        }
      }
    } else {
      setState(() {
        _isLoading = false;
      });
    }
  }

  String _formatFee(dynamic rawFee, dynamic rawAmount) {
    if (rawFee != null && rawFee.toString().toLowerCase().contains('free')) return 'FREE';
    double feeNum = 0.0;
    if (rawAmount is num) {
      feeNum = rawAmount.toDouble();
    } else if (rawFee != null) {
      final cleaned = rawFee.toString().replaceAll(RegExp(r'[^0-9.]'), '');
      feeNum = double.tryParse(cleaned) ?? 0.0;
    }
    if (feeNum <= 0) return 'FREE';

    final intVal = feeNum.toInt();
    final buffer = StringBuffer();
    final strVal = intVal.toString();
    for (int i = 0; i < strVal.length; i++) {
      if (i > 0 && (strVal.length - i) % 3 == 0) {
        buffer.write(',');
      }
      buffer.write(strVal[i]);
    }
    return '₦${buffer.toString()}';
  }

  String _formatDuration(dynamic schedule, dynamic duration) {
    if (duration != null && duration.toString().isNotEmpty) {
      return duration.toString();
    }
    if (schedule is List && schedule.isNotEmpty) {
      return '${schedule.length} Days';
    }
    return '3 Days';
  }

  String _formatPlayFormat(dynamic rawFormat) {
    if (rawFormat == null) return 'Strokeplay';
    final str = rawFormat.toString().toLowerCase();
    if (str.contains('stroke')) return 'Strokeplay';
    if (str.contains('match')) return 'Matchplay';
    if (str.contains('stableford')) return 'Stableford';
    if (str.contains('scramble')) return 'Scramble';
    if (str.contains('four') || str.contains('best')) return 'Four-Ball';
    return rawFormat.toString();
  }

  String _formatHandicap(dynamic hcpLimit, dynamic restriction) {
    if (restriction != null && restriction.toString().isNotEmpty) {
      return restriction.toString();
    }
    if (hcpLimit != null) {
      final str = hcpLimit.toString().trim();
      if (str.isNotEmpty &&
          str != 'No Limit' &&
          str != 'None' &&
          str != '0' &&
          str != 'All' &&
          str != 'Open' &&
          str != 'All HCP') {
        return str.toUpperCase().contains('HCP') ? str : '$str HCP';
      }
    }
    return 'All HCP';
  }

  @override
  Widget build(BuildContext context) {
    if (_isLoading) {
      return const TournamentDetailsSkeleton();
    }

    final t = _tournamentData ?? {};
    final name = (t['name'] ?? 'Openclub Golf Championship').toString();
    final clubName = (t['club'] ?? t['venue'] ?? 'Ikoyi Golf Club').toString().split(',')[0].trim();
    final feeText = _formatFee(t['fee'], t['feeAmount']);
    final durationText = _formatDuration(t['schedule'], t['duration']);
    final formatText = _formatPlayFormat(t['formatType'] ?? t['format']);
    final handicapText = _formatHandicap(t['hcpLimit'], t['handicapEligibility']);
    final dateText = (t['date'] ?? t['dateFull'] ?? 'NOV 29, 2026').toString();
    final categoryText = (t['category'] ?? t['division'] ?? 'CHAMPIONSHIP').toString().toUpperCase();
    final description = (t['description'] ??
            'Experience the pinnacle of competitive golf at Ikoyi. This 3-day championship features professional-grade scoring via OpenClubOS, live leaderboards, and exclusive networking events.')
        .toString();

    return Scaffold(
      backgroundColor: const Color(0xFFF4F6F3),
      body: Column(
        children: [
          // Scrollable Body
          Expanded(
            child: SingleChildScrollView(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // 1. TOP SCENIC COVER HERO BANNER
                  Container(
                    height: 330,
                    width: double.infinity,
                    decoration: const BoxDecoration(
                      color: Color(0xFF052417),
                      image: DecorationImage(
                        image: AssetImage('assets/images/ikoyi_sunrise_fairway.jpg'),
                        fit: BoxFit.cover,
                      ),
                    ),
                    child: Stack(
                      children: [
                        // Gradient Overlay for Text Readability
                        Positioned.fill(
                          child: Container(
                            decoration: BoxDecoration(
                              gradient: LinearGradient(
                                begin: Alignment.topCenter,
                                end: Alignment.bottomCenter,
                                colors: [
                                  Colors.black.withOpacity(0.3),
                                  Colors.transparent,
                                  Colors.black.withOpacity(0.85),
                                ],
                                stops: const [0.0, 0.4, 1.0],
                              ),
                            ),
                          ),
                        ),

                        // Navigation Buttons (SafeArea)
                        SafeArea(
                          bottom: false,
                          child: Padding(
                            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
                            child: Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                // Back Button (40x40 White Circular Pill)
                                GestureDetector(
                                  onTap: () => Navigator.of(context).pop(),
                                  child: Container(
                                    width: 40,
                                    height: 40,
                                    decoration: BoxDecoration(
                                      color: Colors.white,
                                      shape: BoxShape.circle,
                                      border: Border.all(color: const Color(0xFFE2E8F0)),
                                      boxShadow: [
                                        BoxShadow(
                                          color: Colors.black.withOpacity(0.1),
                                          blurRadius: 4,
                                          offset: const Offset(0, 1),
                                        ),
                                      ],
                                    ),
                                    alignment: Alignment.center,
                                    child: const Icon(
                                      Icons.chevron_left_rounded,
                                      size: 24,
                                      color: Color(0xFF0F172A),
                                    ),
                                  ),
                                ),

                                // Top Right Actions: Share & Bookmark
                                Row(
                                  children: [
                                    GestureDetector(
                                      behavior: HitTestBehavior.opaque,
                                      onTap: () {
                                        HapticFeedback.lightImpact();
                                        Clipboard.setData(ClipboardData(
                                          text: '${ApiClient.resolveAppUrl()}/tournaments/${t['id'] ?? ''}',
                                        ));
                                        ScaffoldMessenger.of(context).showSnackBar(
                                          const SnackBar(
                                            content: Text('Tournament link copied to clipboard!'),
                                            behavior: SnackBarBehavior.floating,
                                            duration: Duration(seconds: 2),
                                          ),
                                        );
                                      },
                                      child: Container(
                                        width: 40,
                                        height: 40,
                                        decoration: BoxDecoration(
                                          color: Colors.black.withOpacity(0.45),
                                          shape: BoxShape.circle,
                                          border: Border.all(color: Colors.white.withOpacity(0.15)),
                                        ),
                                        alignment: Alignment.center,
                                        child: const Icon(
                                          Icons.share_rounded,
                                          size: 18,
                                          color: Colors.white,
                                        ),
                                      ),
                                    ),
                                    const SizedBox(width: 10),
                                    GestureDetector(
                                      behavior: HitTestBehavior.opaque,
                                      onTap: () {
                                        HapticFeedback.lightImpact();
                                        setState(() {
                                          _isBookmarked = !_isBookmarked;
                                        });
                                        ScaffoldMessenger.of(context).showSnackBar(
                                          SnackBar(
                                            content: Text(
                                              _isBookmarked
                                                  ? 'Tournament saved to bookmarks'
                                                  : 'Tournament removed from bookmarks',
                                            ),
                                            behavior: SnackBarBehavior.floating,
                                            duration: const Duration(seconds: 2),
                                          ),
                                        );
                                      },
                                      child: Container(
                                        width: 40,
                                        height: 40,
                                        decoration: BoxDecoration(
                                          color: Colors.black.withOpacity(0.45),
                                          shape: BoxShape.circle,
                                          border: Border.all(color: Colors.white.withOpacity(0.15)),
                                        ),
                                        alignment: Alignment.center,
                                        child: Icon(
                                          _isBookmarked ? Icons.bookmark_rounded : Icons.bookmark_outline_rounded,
                                          size: 19,
                                          color: _isBookmarked ? const Color(0xFF009A60) : Colors.white,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                        ),

                        // Title, Division & Date (Overlaid at bottom of Hero)
                        Positioned(
                          left: 20,
                          right: 20,
                          bottom: 40,
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              // Division / Category Badge
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                                decoration: BoxDecoration(
                                  color: const Color(0xFF009A60),
                                  borderRadius: BorderRadius.circular(8),
                                ),
                                child: Text(
                                  categoryText,
                                  style: GoogleFonts.inter(
                                    fontSize: 11,
                                    fontWeight: FontWeight.w700,
                                    letterSpacing: 0.8,
                                    color: Colors.white,
                                  ),
                                ),
                              ),
                              const SizedBox(height: 8),

                              // Tournament Title
                              Text(
                                name,
                                style: GoogleFonts.inter(
                                  fontSize: 22,
                                  fontWeight: FontWeight.w700,
                                  height: 1.25,
                                  color: Colors.white,
                                  letterSpacing: -0.3,
                                ),
                              ),
                              const SizedBox(height: 6),

                              // Date with Green Calendar Icon
                              Row(
                                children: [
                                  const Icon(
                                    Icons.calendar_today_rounded,
                                    size: 14,
                                    color: Color(0xFF009A60),
                                  ),
                                  const SizedBox(width: 6),
                                  Text(
                                    dateText.toUpperCase(),
                                    style: GoogleFonts.inter(
                                      fontSize: 12.5,
                                      fontWeight: FontWeight.w700,
                                      letterSpacing: 0.6,
                                      color: Colors.white.withOpacity(0.95),
                                    ),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),

                  // 2. FLOATING SPEC CARD (Overlapping Hero with Duration, Format & Handicap at TOP)
                  Transform.translate(
                    offset: const Offset(0, -28),
                    child: Container(
                      margin: const EdgeInsets.symmetric(horizontal: 16),
                      padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(24),
                        border: Border.all(color: const Color(0xFFF1F5F9)),
                        boxShadow: [
                          BoxShadow(
                            color: Colors.black.withOpacity(0.05),
                            blurRadius: 10,
                            offset: const Offset(0, 3),
                          ),
                        ],
                      ),
                      child: Column(
                        children: [
                          // TOP SPEC ROW: DURATION | FORMAT | HANDICAP
                          Row(
                            children: [
                              // Duration
                              Expanded(
                                child: Column(
                                  children: [
                                    Text(
                                      'DURATION',
                                      style: GoogleFonts.inter(
                                        fontSize: 10,
                                        fontWeight: FontWeight.w700,
                                        letterSpacing: 0.8,
                                        color: const Color(0xFF8CA0BA),
                                      ),
                                    ),
                                    const SizedBox(height: 4),
                                    Text(
                                      durationText,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: GoogleFonts.inter(
                                        fontSize: 15.5,
                                        fontWeight: FontWeight.w700,
                                        color: const Color(0xFF0F172A),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              Container(width: 1, height: 28, color: const Color(0xFFF1F5F9)),

                              // Format
                              Expanded(
                                child: Column(
                                  children: [
                                    Text(
                                      'FORMAT',
                                      style: GoogleFonts.inter(
                                        fontSize: 10,
                                        fontWeight: FontWeight.w700,
                                        letterSpacing: 0.8,
                                        color: const Color(0xFF8CA0BA),
                                      ),
                                    ),
                                    const SizedBox(height: 4),
                                    Text(
                                      formatText,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: GoogleFonts.inter(
                                        fontSize: 15.5,
                                        fontWeight: FontWeight.w700,
                                        color: const Color(0xFF0F172A),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              Container(width: 1, height: 28, color: const Color(0xFFF1F5F9)),

                              // Handicap
                              Expanded(
                                child: Column(
                                  children: [
                                    Text(
                                      'HANDICAP',
                                      style: GoogleFonts.inter(
                                        fontSize: 10,
                                        fontWeight: FontWeight.w700,
                                        letterSpacing: 0.8,
                                        color: const Color(0xFF8CA0BA),
                                      ),
                                    ),
                                    const SizedBox(height: 4),
                                    Text(
                                      handicapText,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: GoogleFonts.inter(
                                        fontSize: 15.5,
                                        fontWeight: FontWeight.w700,
                                        color: const Color(0xFF009A60),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),

                          const SizedBox(height: 10),
                          Container(height: 1, color: const Color(0xFFF1F5F9)),
                          const SizedBox(height: 10),

                          // BOTTOM ROW: CLUB & ENTRY FEE
                          Row(
                            children: [
                              // Club Section
                              Expanded(
                                child: Row(
                                  children: [
                                    Container(
                                      width: 44,
                                      height: 44,
                                      decoration: BoxDecoration(
                                        color: const Color(0xFFF5FAF6),
                                        borderRadius: BorderRadius.circular(16),
                                        border: Border.all(color: const Color(0xFFE1EFE5)),
                                      ),
                                      alignment: Alignment.center,
                                      child: const Icon(
                                        Icons.sports_golf_rounded,
                                        size: 22,
                                        color: Color(0xFF009A60),
                                      ),
                                    ),
                                    const SizedBox(width: 10),
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            'CLUB',
                                            style: GoogleFonts.inter(
                                              fontSize: 10,
                                              fontWeight: FontWeight.w700,
                                              letterSpacing: 0.8,
                                              color: const Color(0xFF8CA0BA),
                                            ),
                                          ),
                                          const SizedBox(height: 2),
                                          Text(
                                            clubName,
                                            maxLines: 1,
                                            overflow: TextOverflow.ellipsis,
                                            style: GoogleFonts.inter(
                                              fontSize: 13.5,
                                              fontWeight: FontWeight.w700,
                                              color: const Color(0xFF0F172A),
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ],
                                ),
                              ),

                              const SizedBox(width: 12),

                              // Entry Fee Section
                              Expanded(
                                child: Row(
                                  children: [
                                    Container(
                                      width: 44,
                                      height: 44,
                                      decoration: BoxDecoration(
                                        color: const Color(0xFFEAF7EE),
                                        borderRadius: BorderRadius.circular(16),
                                        border: Border.all(color: const Color(0xFFC6F0DB)),
                                      ),
                                      alignment: Alignment.center,
                                      child: const Icon(
                                        Icons.local_offer_rounded,
                                        size: 20,
                                        color: Color(0xFF009A60),
                                      ),
                                    ),
                                    const SizedBox(width: 10),
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            'ENTRY FEE',
                                            style: GoogleFonts.inter(
                                              fontSize: 10,
                                              fontWeight: FontWeight.w700,
                                              letterSpacing: 0.8,
                                              color: const Color(0xFF8CA0BA),
                                            ),
                                          ),
                                          const SizedBox(height: 2),
                                          Text(
                                            feeText,
                                            maxLines: 1,
                                            overflow: TextOverflow.ellipsis,
                                            style: GoogleFonts.inter(
                                              fontSize: 14.5,
                                              fontWeight: FontWeight.w700,
                                              color: const Color(0xFF009A60),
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
                        ],
                      ),
                    ),
                  ),

                  // 3. ABOUT TOURNAMENT SECTION
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        // Heading with Green Vertical Bar Indicator
                        Row(
                          children: [
                            Container(
                              width: 6,
                              height: 20,
                              decoration: BoxDecoration(
                                color: const Color(0xFF009A60),
                                borderRadius: BorderRadius.circular(3),
                              ),
                            ),
                            const SizedBox(width: 8),
                            Text(
                              'About Tournament',
                              style: GoogleFonts.inter(
                                fontSize: 18,
                                fontWeight: FontWeight.w700,
                                color: const Color(0xFF0F172A),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 10),

                        // Description Body
                        Text(
                          description,
                          style: GoogleFonts.inter(
                            fontSize: 13.5,
                            fontWeight: FontWeight.w400,
                            height: 1.55,
                            color: const Color(0xFF475569),
                          ),
                        ),
                        const SizedBox(height: 14),

                        // Feature Pills
                        Wrap(
                          spacing: 8,
                          runSpacing: 8,
                          children: [
                            _buildFeaturePill('OFFICIAL HCP REQUIRED'),
                            _buildFeaturePill('LUNCH INCLUDED'),
                            _buildFeaturePill('LIVE SCORING'),
                          ],
                        ),
                        const SizedBox(height: 20),

                        // 4. NAVIGATION TABS BAR
                        Container(
                          decoration: const BoxDecoration(
                            border: Border(bottom: BorderSide(color: Color(0xFFE2E8F0))),
                          ),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.spaceAround,
                            children: ['OVERVIEW', 'RULES', 'PLAYERS', 'SPONSORS'].map((tab) {
                              final isActive = _activeTab == tab;
                              return GestureDetector(
                                onTap: () {
                                  HapticFeedback.selectionClick();
                                  setState(() {
                                    _activeTab = tab;
                                  });
                                },
                                child: Container(
                                  padding: const EdgeInsets.only(bottom: 10),
                                  decoration: BoxDecoration(
                                    border: Border(
                                      bottom: BorderSide(
                                        color: isActive ? const Color(0xFF009A60) : Colors.transparent,
                                        width: 2,
                                      ),
                                    ),
                                  ),
                                  child: Text(
                                    tab,
                                    style: GoogleFonts.inter(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w700,
                                      letterSpacing: 0.6,
                                      color: isActive ? const Color(0xFF009A60) : const Color(0xFF8CA0BA),
                                    ),
                                  ),
                                ),
                              );
                            }).toList(),
                          ),
                        ),
                        const SizedBox(height: 18),

                        // TAB CONTENT
                        if (_activeTab == 'OVERVIEW') _buildOverviewTab(),
                        if (_activeTab == 'RULES') _buildRulesTab(),
                        if (_activeTab == 'PLAYERS') _buildPlayersTab(),
                        if (_activeTab == 'SPONSORS') _buildSponsorsTab(),

                        const SizedBox(height: 24),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),

          // PINNED BOTTOM CTA BUTTON BAR
          Container(
            padding: const EdgeInsets.all(16),
            decoration: const BoxDecoration(
              color: Colors.white,
              border: Border(top: BorderSide(color: Color(0xFFF1F5F9))),
            ),
            child: SafeArea(
              top: false,
              child: SizedBox(
                width: double.infinity,
                height: 48,
                child: ElevatedButton(
                  onPressed: () {
                    HapticFeedback.mediumImpact();
                    Navigator.pushNamed(
                      context,
                      '/tournaments/leaderboard',
                      arguments: t['id'],
                    );
                  },
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFF009A60),
                    foregroundColor: Colors.white,
                    elevation: 0,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                  child: Text(
                    'Join Tournament',
                    style: GoogleFonts.inter(
                      fontSize: 15,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildFeaturePill(String label) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      decoration: BoxDecoration(
        color: const Color(0xFFEAF7EE),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: const Color(0xFFC6F0DB)),
      ),
      child: Text(
        label,
        style: GoogleFonts.inter(
          fontSize: 10.5,
          fontWeight: FontWeight.w700,
          letterSpacing: 0.5,
          color: const Color(0xFF009A60),
        ),
      ),
    );
  }

  Widget _buildOverviewTab() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'TOURNAMENT SCHEDULE',
          style: GoogleFonts.inter(
            fontSize: 11,
            fontWeight: FontWeight.w700,
            letterSpacing: 1.2,
            color: const Color(0xFF64748B),
          ),
        ),
        const SizedBox(height: 12),
        _buildScheduleCard('Day 1 - Qualifying Round', '07:30 AM Tee-off - 18 Holes Stroke Play'),
        const SizedBox(height: 10),
        _buildScheduleCard('Day 2 - Championship Semi-Final', '08:00 AM Tee-off - Cut to Top 40 Players'),
        const SizedBox(height: 10),
        _buildScheduleCard('Day 3 - Final Round & Presentation', '08:30 AM Tee-off - Awards Ceremony & Dinner'),
      ],
    );
  }

  Widget _buildScheduleCard(String title, String subtitle) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: const Color(0xFFF5FAF6),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE1EFE5)),
      ),
      child: Row(
        children: [
          Container(
            width: 8,
            height: 8,
            decoration: const BoxDecoration(
              color: Color(0xFF009A60),
              shape: BoxShape.circle,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: GoogleFonts.inter(
                    fontSize: 13.5,
                    fontWeight: FontWeight.w700,
                    color: const Color(0xFF0F172A),
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  subtitle,
                  style: GoogleFonts.inter(
                    fontSize: 12,
                    fontWeight: FontWeight.w500,
                    color: const Color(0xFF64748B),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildRulesTab() {
    final rules = [
      'Official R&A and USGA Rules of Golf govern all play except as modified by local club rules.',
      'All competitors must register with their verified WHS Handicap index prior to tee time.',
      'Digital scorecards must be submitted via OpenClubOS within 15 minutes of round completion.',
      'Soft spikes and standardized tournament dress code strictly required across all 18 holes.',
    ];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'COMPETITION RULES',
          style: GoogleFonts.inter(
            fontSize: 11,
            fontWeight: FontWeight.w700,
            letterSpacing: 1.2,
            color: const Color(0xFF64748B),
          ),
        ),
        const SizedBox(height: 14),
        ...rules.asMap().entries.map((entry) {
          final idx = entry.key + 1;
          final rule = entry.value;
          return Padding(
            padding: const EdgeInsets.only(bottom: 14),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  width: 28,
                  height: 28,
                  decoration: const BoxDecoration(
                    color: Color(0xFFEAF7EE),
                    shape: BoxShape.circle,
                  ),
                  alignment: Alignment.center,
                  child: Text(
                    idx.toString().padLeft(2, '0'),
                    style: GoogleFonts.inter(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: const Color(0xFF009A60),
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    rule,
                    style: GoogleFonts.inter(
                      fontSize: 13.5,
                      fontWeight: FontWeight.w600,
                      height: 1.45,
                      color: const Color(0xFF0F172A),
                    ),
                  ),
                ),
              ],
            ),
          );
        }),
      ],
    );
  }

  Widget _buildPlayersTab() {
    final players = [
      {'name': 'Chidi Okonkwo', 'club': 'Ikoyi Golf Club', 'hcp': '4.2', 'verified': true},
      {'name': 'Tunde Balogun', 'club': 'Ibadan Golf Club', 'hcp': '6.8', 'verified': true},
      {'name': 'Segun Adebayo', 'club': 'Abeokuta Golf Club', 'hcp': '9.1', 'verified': true},
      {'name': 'Femi Daniels', 'club': 'Ikeja Golf Club', 'hcp': '11.4', 'verified': true},
    ];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'CONFIRMED FIELD',
          style: GoogleFonts.inter(
            fontSize: 11,
            fontWeight: FontWeight.w700,
            letterSpacing: 1.2,
            color: const Color(0xFF64748B),
          ),
        ),
        const SizedBox(height: 12),
        ...players.map((p) {
          return Container(
            margin: const EdgeInsets.only(bottom: 10),
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: const Color(0xFFF5FAF6),
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: const Color(0xFFE1EFE5)),
            ),
            child: Row(
              children: [
                Stack(
                  children: [
                    Container(
                      width: 40,
                      height: 40,
                      decoration: BoxDecoration(
                        color: const Color(0xFF009A60).withOpacity(0.12),
                        shape: BoxShape.circle,
                      ),
                      alignment: Alignment.center,
                      child: Text(
                        p['name']!.toString().split(' ').map((n) => n[0]).take(2).join(),
                        style: GoogleFonts.inter(
                          fontSize: 14,
                          fontWeight: FontWeight.w700,
                          color: const Color(0xFF009A60),
                        ),
                      ),
                    ),
                    Positioned(
                      right: 0,
                      bottom: 0,
                      child: Container(
                        width: 14,
                        height: 14,
                        decoration: BoxDecoration(
                          color: const Color(0xFF009A60),
                          shape: BoxShape.circle,
                          border: Border.all(color: Colors.white, width: 2),
                        ),
                        alignment: Alignment.center,
                        child: const Icon(Icons.check, size: 8, color: Colors.white),
                      ),
                    ),
                  ],
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        p['name']!.toString(),
                        style: GoogleFonts.inter(
                          fontSize: 14,
                          fontWeight: FontWeight.w700,
                          color: const Color(0xFF0F172A),
                        ),
                      ),
                      const SizedBox(height: 2),
                      Row(
                        children: [
                          Text(
                            p['club']!.toString(),
                            style: GoogleFonts.inter(
                              fontSize: 12,
                              fontWeight: FontWeight.w500,
                              color: const Color(0xFF64748B),
                            ),
                          ),
                          const SizedBox(width: 6),
                          const Text('•', style: TextStyle(color: Color(0xFFCBD5E1))),
                          const SizedBox(width: 6),
                          Text(
                            '${p['hcp']} HCP',
                            style: GoogleFonts.inter(
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                              color: const Color(0xFF64748B),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(
                    color: const Color(0xFFEAF7EE),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: const Color(0xFFC6F0DB)),
                  ),
                  child: Text(
                    'Verified',
                    style: GoogleFonts.inter(
                      fontSize: 10.5,
                      fontWeight: FontWeight.w700,
                      color: const Color(0xFF009A60),
                    ),
                  ),
                ),
              ],
            ),
          );
        }),
      ],
    );
  }

  Widget _buildSponsorsTab() {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: const Color(0xFFF5FAF6),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE1EFE5)),
      ),
      child: Column(
        children: [
          const Icon(Icons.verified_user_rounded, size: 40, color: Color(0xFF009A60)),
          const SizedBox(height: 10),
          Text(
            'Official Tournament Partners',
            style: GoogleFonts.inter(
              fontSize: 15,
              fontWeight: FontWeight.w700,
              color: const Color(0xFF0F172A),
            ),
          ),
          const SizedBox(height: 6),
          Text(
            'Powered by OpenClubOS Tournament Engine with live scoring and verified handicap authentication.',
            textAlign: TextAlign.center,
            style: GoogleFonts.inter(
              fontSize: 12.5,
              fontWeight: FontWeight.w400,
              color: const Color(0xFF64748B),
              height: 1.45,
            ),
          ),
        ],
      ),
    );
  }
}
