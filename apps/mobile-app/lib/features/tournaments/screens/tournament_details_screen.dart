import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../../core/api/api_client.dart';
import '../../../utils/tournament_eligibility.dart';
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
  Map<String, dynamic>? _currentUser;
  bool _isLoading = true;
  bool _isBookmarked = false;
  String _activeTab = 'OVERVIEW'; // OVERVIEW, RULES, PLAYERS, SPONSORS

  @override
  void initState() {
    super.initState();
    _loadCurrentUser();
    _loadTournamentDetails();
  }

  Future<void> _loadCurrentUser() async {
    try {
      final res = await _apiClient.dio.get('/auth/me');
      if (mounted && res.data is Map) {
        final raw = res.data is Map<String, dynamic>
            ? res.data as Map<String, dynamic>
            : Map<String, dynamic>.from(res.data as Map);
        setState(() {
          _currentUser = raw['user'] is Map
              ? Map<String, dynamic>.from(raw['user'] as Map)
              : raw;
        });
      }
    } catch (_) {
      // Unauthenticated or offline — server still enforces on submit
    }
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

  void _showEligibilityModal(
    BuildContext context,
    TournamentEligibilityResult eligibility,
    Map<String, dynamic> t,
  ) {
    final reasonText = eligibility.reason ?? '';
    final reasonLower = reasonText.toLowerCase();
    final labelLower = eligibility.buttonLabel.toLowerCase();

    String formatShortDate(dynamic raw) {
      if (raw == null || raw.toString().isEmpty) return 'TBD';
      final dt = DateTime.tryParse(raw.toString());
      if (dt == null) return raw.toString();
      const months = [
        'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
        'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
      ];
      return '${months[dt.month - 1]} ${dt.day}, ${dt.year}';
    }

    final rawHcp = _currentUser?['handicap'];
    num? userHcp = rawHcp != null ? num.tryParse(rawHcp.toString()) : null;
    num? minHcp = t['minHandicap'] != null
        ? num.tryParse(t['minHandicap'].toString())
        : null;
    num? maxHcp = t['maxHandicap'] != null
        ? num.tryParse(t['maxHandicap'].toString())
        : null;

    final maxMatch = RegExp(
      r'handicap\s*\(?([0-9]+(?:\.[0-9]+)?)\)?.*?(?:maximum(?:\s+allowed)?|cap|limit).*?\(([0-9]+(?:\.[0-9]+)?)\)',
      caseSensitive: false,
    ).firstMatch(reasonText);
    if (maxMatch != null) {
      userHcp ??= num.tryParse(maxMatch.group(1) ?? '');
      maxHcp ??= num.tryParse(maxMatch.group(2) ?? '');
    }
    final minMatch = RegExp(
      r'handicap\s*\(?([0-9]+(?:\.[0-9]+)?)\)?.*?minimum(?:\s+required)?.*?\(([0-9]+(?:\.[0-9]+)?)\)',
      caseSensitive: false,
    ).firstMatch(reasonText);
    if (minMatch != null) {
      userHcp ??= num.tryParse(minMatch.group(1) ?? '');
      minHcp ??= num.tryParse(minMatch.group(2) ?? '');
    }

    final bool isHandicapIssue =
        labelLower.contains('handicap') || reasonLower.contains('handicap');
    final bool isOverMax =
        isHandicapIssue && userHcp != null && maxHcp != null && userHcp > maxHcp;
    final bool isUnderMin =
        isHandicapIssue && userHcp != null && minHcp != null && userHcp < minHcp;

    String heading = "You can't join this tournament";
    String description = eligibility.reason ??
        'You do not meet the eligibility requirements for this tournament.';
    String leftLabel;
    String leftValue;
    String rightLabel;
    String rightValue;
    String pillText;
    bool showBar = false;
    String barStartLabel = '0';
    String barEndLabel = '36';
    double greenFraction = 0.0;
    double amberFraction = 0.0;
    double? markerFraction;

    if (isOverMax && maxHcp != null && userHcp != null) {
      final num diff = userHcp - maxHcp;
      final String diffText = diff == diff.roundToDouble()
          ? diff.toInt().toString()
          : diff.toStringAsFixed(1);
      final num scaleMax = (maxHcp > 36 || userHcp > 36) ? 54 : 36;
      description = 'Your handicap is higher than the maximum this tournament allows.';
      leftLabel = 'Your handicap';
      leftValue = userHcp == userHcp.roundToDouble()
          ? userHcp.toInt().toString()
          : userHcp.toStringAsFixed(1);
      rightLabel = 'Maximum allowed';
      rightValue = maxHcp == maxHcp.roundToDouble()
          ? maxHcp.toInt().toString()
          : maxHcp.toStringAsFixed(1);
      pillText = '$diffText over the limit';
      showBar = true;
      barEndLabel = '${scaleMax.toInt()}';
      greenFraction = (maxHcp.toDouble() / scaleMax.toDouble()).clamp(0.0, 1.0);
      amberFraction = (userHcp.toDouble() / scaleMax.toDouble()).clamp(0.0, 1.0);
      markerFraction = greenFraction;
    } else if (isUnderMin && minHcp != null && userHcp != null) {
      final num diff = minHcp - userHcp;
      final String diffText = diff == diff.roundToDouble()
          ? diff.toInt().toString()
          : diff.toStringAsFixed(1);
      final num scaleMax = (minHcp > 36 || userHcp > 36) ? 54 : 36;
      description = 'Your handicap is lower than the minimum this tournament requires.';
      leftLabel = 'Your handicap';
      leftValue = userHcp == userHcp.roundToDouble()
          ? userHcp.toInt().toString()
          : userHcp.toStringAsFixed(1);
      rightLabel = 'Minimum required';
      rightValue = minHcp == minHcp.roundToDouble()
          ? minHcp.toInt().toString()
          : minHcp.toStringAsFixed(1);
      pillText = '$diffText below the minimum';
      showBar = true;
      barEndLabel = '${scaleMax.toInt()}';
      greenFraction = (minHcp.toDouble() / scaleMax.toDouble()).clamp(0.0, 1.0);
      amberFraction = (userHcp.toDouble() / scaleMax.toDouble()).clamp(0.0, 1.0);
      markerFraction = greenFraction;
    } else if (isHandicapIssue && userHcp == null) {
      leftLabel = 'Your handicap';
      leftValue = 'Not set';
      rightLabel = 'Tournament rule';
      rightValue = (minHcp != null && maxHcp != null)
          ? '$minHcp – $maxHcp'
          : maxHcp != null
              ? 'Max $maxHcp'
              : minHcp != null
                  ? 'Min $minHcp'
                  : 'Required';
      pillText = 'Add handicap in profile';
    } else if (labelLower.contains('invite') || reasonLower.contains('invite')) {
      heading = 'Invite-only tournament';
      leftLabel = 'Your invite';
      leftValue = 'Not invited';
      rightLabel = 'Access type';
      rightValue = 'Invite only';
      pillText = 'Organizer invitation required';
    } else if (labelLower.contains('male') ||
        labelLower.contains('female') ||
        reasonLower.contains('male players') ||
        reasonLower.contains('female players')) {
      final rawGender = (_currentUser?['gender'] ?? '').toString().toLowerCase();
      final userGenderDisplay = rawGender.isNotEmpty
          ? '${rawGender[0].toUpperCase()}${rawGender.substring(1)}'
          : 'Unspecified';
      final isFemaleOnly =
          labelLower.contains('female') || reasonLower.contains('female');
      leftLabel = 'Your gender';
      leftValue = userGenderDisplay;
      rightLabel = 'Allowed players';
      rightValue = isFemaleOnly ? 'Female only' : 'Male only';
      pillText = rawGender.isNotEmpty
          ? 'Gender restriction'
          : 'Update gender in profile';
    } else if (labelLower.contains('not open') ||
        reasonLower.contains('not opened yet')) {
      final openAt = DateTime.tryParse((t['registrationOpenAt'] ?? '').toString());
      final daysUntil = openAt != null
          ? openAt.difference(DateTime.now()).inDays + 1
          : null;
      leftLabel = 'Current status';
      leftValue = 'Not open';
      rightLabel = 'Opens on';
      rightValue = formatShortDate(t['registrationOpenAt']);
      pillText = (daysUntil != null && daysUntil > 0)
          ? 'Opens in $daysUntil ${daysUntil == 1 ? 'day' : 'days'}'
          : 'Registration opens soon';
    } else if (labelLower.contains('full') || reasonLower.contains('capacity')) {
      final int maxPlayers =
          int.tryParse((t['maxPlayers'] ?? '0').toString()) ?? 0;
      final int registeredCount = t['_count'] is Map &&
              t['_count']['registrations'] != null
          ? (int.tryParse(t['_count']['registrations'].toString()) ?? maxPlayers)
          : (int.tryParse((t['registeredCount'] ?? '$maxPlayers').toString()) ??
              maxPlayers);
      leftLabel = 'Registered';
      leftValue = maxPlayers > 0 ? '$registeredCount' : 'Full';
      rightLabel = 'Max capacity';
      rightValue = maxPlayers > 0 ? '$maxPlayers' : 'Reached';
      pillText = 'Tournament is full';
      if (maxPlayers > 0) {
        showBar = true;
        barEndLabel = '$maxPlayers';
        greenFraction = 1.0;
        amberFraction = 1.0;
      }
    } else if (labelLower.contains('completed') ||
        reasonLower.contains('completed')) {
      leftLabel = 'Tournament';
      leftValue = 'Completed';
      rightLabel = 'Event date';
      rightValue = formatShortDate(t['endDate'] ?? t['startDate']);
      pillText = 'Event has concluded';
    } else if (labelLower.contains('cancelled') ||
        reasonLower.contains('cancelled')) {
      leftLabel = 'Tournament';
      leftValue = 'Cancelled';
      rightLabel = 'Registration';
      rightValue = 'Unavailable';
      pillText = 'Cancelled by organizer';
    } else if (labelLower.contains('started') ||
        reasonLower.contains('already started')) {
      leftLabel = 'Tournament';
      leftValue = 'In progress';
      rightLabel = 'Start date';
      rightValue = formatShortDate(t['startDate']);
      pillText = 'Tournament already started';
    } else if (labelLower.contains('closed') ||
        reasonLower.contains('deadline') ||
        reasonLower.contains('closed')) {
      leftLabel = 'Registration';
      leftValue = 'Closed';
      rightLabel = t['registrationCloseAt'] != null ? 'Deadline' : 'Status';
      rightValue = t['registrationCloseAt'] != null
          ? formatShortDate(t['registrationCloseAt'])
          : 'Closed';
      pillText = 'Registration window ended';
    } else if (reasonLower.contains('only open to')) {
      final rawRole = (_currentUser?['role'] ?? 'Player').toString().toLowerCase();
      final userTypeDisplay = rawRole.isNotEmpty
          ? '${rawRole[0].toUpperCase()}${rawRole.substring(1)}'
          : 'Player';
      final rawTypes = t['playerTypes'];
      final allowedText = (rawTypes is List && rawTypes.isNotEmpty)
          ? rawTypes.map((e) {
              final s = e.toString().toLowerCase();
              return s.isNotEmpty ? '${s[0].toUpperCase()}${s.substring(1)}' : s;
            }).join(', ')
          : 'Restricted';
      leftLabel = 'Your account';
      leftValue = userTypeDisplay;
      rightLabel = 'Allowed types';
      rightValue = allowedText;
      pillText = 'Player type restricted';
    } else {
      leftLabel = 'Your status';
      leftValue = 'Not eligible';
      rightLabel = 'Requirement';
      rightValue = 'Not met';
      pillText = eligibility.buttonLabel.isNotEmpty
          ? eligibility.buttonLabel
          : 'Registration blocked';
    }

    final bool isCompactNumeric = leftValue.length <= 4 && rightValue.length <= 4;

    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.transparent,
      isScrollControlled: true,
      builder: (ctx) => Container(
        margin: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(28),
          border: Border.all(color: const Color(0xFFE1EFE5)),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            // Header
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
              decoration: const BoxDecoration(
                border: Border(
                  bottom: BorderSide(color: Color(0xFFE1EFE5)),
                ),
              ),
              child: Row(
                children: [
                  Container(
                    width: 40,
                    height: 40,
                    decoration: BoxDecoration(
                      color: const Color(0xFFFFFBEB),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: const Icon(
                      Icons.block_rounded,
                      color: Color(0xFFD97706),
                      size: 20,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Registration blocked',
                          style: GoogleFonts.inter(
                            fontSize: 15,
                            fontWeight: FontWeight.w600,
                            color: const Color(0xFF0F172A),
                          ),
                        ),
                        Text(
                          '${t['name'] ?? 'Tournament'} · Eligibility',
                          style: GoogleFonts.inter(
                            fontSize: 12,
                            color: const Color(0xFF94A3B8),
                          ),
                        ),
                      ],
                    ),
                  ),
                  GestureDetector(
                    onTap: () => Navigator.of(ctx).pop(),
                    child: Container(
                      width: 36,
                      height: 36,
                      decoration: BoxDecoration(
                        border: Border.all(color: const Color(0xFFE1EFE5)),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: const Icon(
                        Icons.close_rounded,
                        size: 18,
                        color: Color(0xFF64748B),
                      ),
                    ),
                  ),
                ],
              ),
            ),
            // Body
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 24, 20, 20),
              child: Column(
                children: [
                  Container(
                    width: 64,
                    height: 64,
                    decoration: BoxDecoration(
                      color: const Color(0xFFFFFBEB),
                      borderRadius: BorderRadius.circular(24),
                    ),
                    alignment: Alignment.center,
                    child: Container(
                      width: 48,
                      height: 48,
                      decoration: BoxDecoration(
                        color: const Color(0xFFFEF3C7),
                        borderRadius: BorderRadius.circular(16),
                      ),
                      child: const Icon(
                        Icons.warning_rounded,
                        color: Color(0xFFD97706),
                        size: 26,
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),
                  Text(
                    heading,
                    textAlign: TextAlign.center,
                    style: GoogleFonts.inter(
                      fontSize: 17,
                      fontWeight: FontWeight.w600,
                      color: const Color(0xFF0F172A),
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    eligibility.failedCount > 1
                        ? "You don't meet ${eligibility.failedCount} of the requirements for this tournament."
                        : description,
                    textAlign: TextAlign.center,
                    style: GoogleFonts.inter(
                      fontSize: 13.5,
                      height: 1.5,
                      color: const Color(0xFF64748B),
                    ),
                  ),
                  const SizedBox(height: 18),
                  if (eligibility.failedCount > 1)
                    // Multi-Failure Eligibility Check Card (Red Highlights)
                    Container(
                      width: double.infinity,
                      clipBehavior: Clip.antiAlias,
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(18),
                        border: Border.all(color: const Color(0xFFE1EFE5)),
                      ),
                      child: Column(
                        children: [
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 16,
                              vertical: 12,
                            ),
                            decoration: const BoxDecoration(
                              border: Border(
                                bottom: BorderSide(color: Color(0xFFE1EFE5)),
                              ),
                            ),
                            child: Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Text(
                                  'ELIGIBILITY CHECK',
                                  style: GoogleFonts.inter(
                                    fontSize: 11,
                                    fontWeight: FontWeight.w500,
                                    letterSpacing: 1.4,
                                    color: const Color(0xFF94A3B8),
                                  ),
                                ),
                                Container(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 10,
                                    vertical: 3,
                                  ),
                                  decoration: BoxDecoration(
                                    color: const Color(0xFFFFFBEB),
                                    borderRadius: BorderRadius.circular(99),
                                  ),
                                  child: Text(
                                    '${eligibility.failedCount} of ${eligibility.checks.length} not met',
                                    style: GoogleFonts.inter(
                                      fontSize: 11,
                                      fontWeight: FontWeight.w600,
                                      color: const Color(0xFFB45309),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                          ...[
                            ...eligibility.checks.where((c) => !c.passed),
                            ...eligibility.checks.where((c) => c.passed),
                          ].asMap().entries.map((entry) {
                            final idx = entry.key;
                            final item = entry.value;
                            return Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 16,
                                vertical: 12,
                              ),
                              decoration: BoxDecoration(
                                color: item.passed
                                    ? Colors.white
                                    : const Color(0xFFFFF1F2),
                                border: idx > 0
                                    ? const Border(
                                        top: BorderSide(
                                            color: Color(0xFFE1EFE5)),
                                      )
                                    : null,
                              ),
                              child: Row(
                                children: [
                                  Container(
                                    width: 28,
                                    height: 28,
                                    decoration: BoxDecoration(
                                      color: item.passed
                                          ? const Color(0xFFE8F5ED)
                                          : const Color(0xFFFFE4E6),
                                      shape: BoxShape.circle,
                                    ),
                                    child: Icon(
                                      item.passed
                                          ? Icons.check_rounded
                                          : Icons.close_rounded,
                                      size: 15,
                                      color: item.passed
                                          ? const Color(0xFF009A60)
                                          : const Color(0xFFE11D48),
                                    ),
                                  ),
                                  const SizedBox(width: 12),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          item.label,
                                          style: GoogleFonts.inter(
                                            fontSize: 13.5,
                                            fontWeight: FontWeight.w600,
                                            color: const Color(0xFF0F172A),
                                          ),
                                        ),
                                        Text(
                                          item.requirement,
                                          style: GoogleFonts.inter(
                                            fontSize: 11.5,
                                            color: const Color(0xFF94A3B8),
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                  const SizedBox(width: 8),
                                  Text(
                                    item.userValue,
                                    style: GoogleFonts.inter(
                                      fontSize: 13.5,
                                      fontWeight: FontWeight.w600,
                                      color: item.passed
                                          ? const Color(0xFF0F172A)
                                          : const Color(0xFFE11D48),
                                    ),
                                  ),
                                ],
                              ),
                            );
                          }),
                        ],
                      ),
                    )
                  else
                    // Tailored Requirement Comparison Card
                    Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(18),
                      border: Border.all(color: const Color(0xFFE1EFE5)),
                    ),
                    child: Column(
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    leftLabel,
                                    style: GoogleFonts.inter(
                                      fontSize: 12,
                                      color: const Color(0xFF64748B),
                                    ),
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    leftValue,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: GoogleFonts.inter(
                                      fontSize: isCompactNumeric ? 22 : 16,
                                      fontWeight: FontWeight.w600,
                                      color: const Color(0xFFD97706),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            Container(
                              width: 1,
                              height: 42,
                              color: const Color(0xFFE1EFE5),
                            ),
                            const SizedBox(width: 16),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    rightLabel,
                                    style: GoogleFonts.inter(
                                      fontSize: 12,
                                      color: const Color(0xFF64748B),
                                    ),
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    rightValue,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: GoogleFonts.inter(
                                      fontSize: isCompactNumeric ? 22 : 16,
                                      fontWeight: FontWeight.w600,
                                      color: const Color(0xFF0F172A),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                        if (showBar) ...[
                          const SizedBox(height: 14),
                          LayoutBuilder(
                            builder: (context, constraints) {
                              final barW = constraints.maxWidth;
                              return SizedBox(
                                height: 14,
                                child: Stack(
                                  alignment: Alignment.centerLeft,
                                  children: [
                                    Container(
                                      height: 6,
                                      width: barW,
                                      decoration: BoxDecoration(
                                        color: const Color(0xFFF1F5F9),
                                        borderRadius: BorderRadius.circular(99),
                                      ),
                                    ),
                                    Container(
                                      height: 6,
                                      width: barW * amberFraction,
                                      decoration: BoxDecoration(
                                        color: const Color(0xFFF59E0B),
                                        borderRadius: BorderRadius.circular(99),
                                      ),
                                    ),
                                    Container(
                                      height: 6,
                                      width: barW * greenFraction,
                                      decoration: BoxDecoration(
                                        color: const Color(0xFF009A60),
                                        borderRadius: BorderRadius.circular(99),
                                      ),
                                    ),
                                    if (markerFraction != null)
                                      Positioned(
                                        left: (barW * markerFraction! - 1.5)
                                            .clamp(0.0, barW - 3),
                                        child: Container(
                                          width: 3,
                                          height: 14,
                                          decoration: BoxDecoration(
                                            color: const Color(0xFF0F172A),
                                            borderRadius:
                                                BorderRadius.circular(2),
                                          ),
                                        ),
                                      ),
                                  ],
                                ),
                              );
                            },
                          ),
                          const SizedBox(height: 8),
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text(
                                barStartLabel,
                                style: GoogleFonts.inter(
                                  fontSize: 11,
                                  color: const Color(0xFF94A3B8),
                                ),
                              ),
                              Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 10,
                                  vertical: 3,
                                ),
                                decoration: BoxDecoration(
                                  color: const Color(0xFFFEF3C7),
                                  borderRadius: BorderRadius.circular(99),
                                ),
                                child: Text(
                                  pillText,
                                  style: GoogleFonts.inter(
                                    fontSize: 11.5,
                                    fontWeight: FontWeight.w600,
                                    color: const Color(0xFFB45309),
                                  ),
                                ),
                              ),
                              Text(
                                barEndLabel,
                                style: GoogleFonts.inter(
                                  fontSize: 11,
                                  color: const Color(0xFF94A3B8),
                                ),
                              ),
                            ],
                          ),
                        ] else ...[
                          const SizedBox(height: 14),
                          Container(
                            width: double.infinity,
                            padding: const EdgeInsets.only(top: 12),
                            decoration: const BoxDecoration(
                              border: Border(
                                top: BorderSide(color: Color(0xFFE1EFE5)),
                              ),
                            ),
                            alignment: Alignment.center,
                            child: Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 12,
                                vertical: 4,
                              ),
                              decoration: BoxDecoration(
                                color: const Color(0xFFFEF3C7),
                                borderRadius: BorderRadius.circular(99),
                              ),
                              child: Text(
                                pillText,
                                style: GoogleFonts.inter(
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w600,
                                  color: const Color(0xFFB45309),
                                ),
                              ),
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                ],
              ),
            ),
            // Footer
            Container(
              padding: const EdgeInsets.fromLTRB(20, 14, 20, 18),
              decoration: const BoxDecoration(
                border: Border(
                  top: BorderSide(color: Color(0xFFE1EFE5)),
                ),
              ),
              child: Column(
                children: [
                  SizedBox(
                    width: double.infinity,
                    height: 46,
                    child: ElevatedButton(
                      onPressed: () => Navigator.of(ctx).pop(),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFF009A60),
                        foregroundColor: Colors.white,
                        elevation: 0,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(14),
                        ),
                      ),
                      child: Text(
                        'Got it',
                        style: GoogleFonts.inter(
                          fontSize: 14.5,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 12),
                  GestureDetector(
                    onTap: () {
                      Navigator.of(ctx).pop();
                      Navigator.of(context).pop();
                    },
                    child: Text(
                      'Browse Tournaments →',
                      style: GoogleFonts.inter(
                        fontSize: 13.5,
                        fontWeight: FontWeight.w600,
                        color: const Color(0xFF009A60),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _showRegistrationConfirmedModal(
    BuildContext context,
    Map<String, dynamic> t, {
    bool isWaitlist = false,
  }) {
    final name = (t['name'] ?? 'Tournament').toString();
    final courseName = (t['club'] ?? t['venue'] ?? 'Golf Club').toString().split(',')[0].trim();
    final dates = (t['dateFull'] ?? t['date'] ?? 'Upcoming').toString();
    final feeText = _formatFee(t['fee'], t['feeAmount']);
    final isFree = feeText == 'FREE';
    final rawHcp = _currentUser?['handicap'];
    final parsedHcp = rawHcp != null ? double.tryParse(rawHcp.toString()) : null;
    final hcpLabel = parsedHcp != null
        ? 'HCP ${parsedHcp.toStringAsFixed(2)}'
        : (rawHcp != null && rawHcp.toString().isNotEmpty ? 'HCP $rawHcp' : 'Open HCP');
    final genderRaw = (_currentUser?['gender'] ?? '').toString().toUpperCase();
    final divisionPrefix = genderRaw == 'FEMALE'
        ? 'Ladies'
        : genderRaw == 'MALE'
            ? 'Men'
            : 'Open';
    final rawId = (t['registrationId'] ?? t['id'] ?? '00000481').toString().replaceAll(RegExp(r'[^a-zA-Z0-9]'), '');
    final suffix = (rawId.length >= 8 ? rawId.substring(rawId.length - 8) : rawId.padLeft(8, '0')).toUpperCase();
    final regCode = 'OC-26-$suffix';

    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.transparent,
      isScrollControlled: true,
      builder: (ctx) => Container(
        margin: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(28),
          border: Border.all(color: const Color(0xFFE1EFE5)),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            // Header
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
              decoration: const BoxDecoration(
                border: Border(
                  bottom: BorderSide(color: Color(0xFFE1EFE5)),
                ),
              ),
              child: Row(
                children: [
                  Container(
                    width: 40,
                    height: 40,
                    decoration: BoxDecoration(
                      color: const Color(0xFFE8F5ED),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: const Icon(
                      Icons.how_to_reg_rounded,
                      color: Color(0xFF009A60),
                      size: 20,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Registration confirmed',
                          style: GoogleFonts.inter(
                            fontSize: 15,
                            fontWeight: FontWeight.w600,
                            color: const Color(0xFF0F172A),
                          ),
                        ),
                        Text(
                          '$name · ${isWaitlist ? 'Waitlisted' : 'Approved'}',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: GoogleFonts.inter(
                            fontSize: 12,
                            color: const Color(0xFF94A3B8),
                          ),
                        ),
                      ],
                    ),
                  ),
                  GestureDetector(
                    onTap: () => Navigator.of(ctx).pop(),
                    child: Container(
                      width: 36,
                      height: 36,
                      decoration: BoxDecoration(
                        border: Border.all(color: const Color(0xFFE1EFE5)),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: const Icon(
                        Icons.close_rounded,
                        size: 18,
                        color: Color(0xFF64748B),
                      ),
                    ),
                  ),
                ],
              ),
            ),
            // Body
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 22, 20, 18),
              child: Column(
                children: [
                  Container(
                    width: 64,
                    height: 64,
                    decoration: BoxDecoration(
                      color: const Color(0xFFF0FAF4),
                      borderRadius: BorderRadius.circular(24),
                    ),
                    alignment: Alignment.center,
                    child: Container(
                      width: 48,
                      height: 48,
                      decoration: BoxDecoration(
                        color: const Color(0xFFE8F5ED),
                        borderRadius: BorderRadius.circular(16),
                      ),
                      child: const Icon(
                        Icons.sports_golf_rounded,
                        color: Color(0xFF009A60),
                        size: 26,
                      ),
                    ),
                  ),
                  const SizedBox(height: 14),
                  Text(
                    isWaitlist ? "You're on the waitlist!" : "You're in!",
                    textAlign: TextAlign.center,
                    style: GoogleFonts.inter(
                      fontSize: 18,
                      fontWeight: FontWeight.w600,
                      color: const Color(0xFF0F172A),
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    isWaitlist
                        ? "You've been added to the waitlist. We'll notify you if a spot opens."
                        : 'Registration Approved. See you on the Tee.',
                    textAlign: TextAlign.center,
                    style: GoogleFonts.inter(
                      fontSize: 13.5,
                      height: 1.45,
                      color: const Color(0xFF64748B),
                    ),
                  ),
                  const SizedBox(height: 18),
                  // Details Summary Table Card
                  Container(
                    width: double.infinity,
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(18),
                      border: Border.all(color: const Color(0xFFE1EFE5)),
                    ),
                    child: Column(
                      children: [
                        _buildSummaryRow('Dates', dates, showTopBorder: false),
                        _buildSummaryRow('Course', courseName),
                        _buildSummaryRow('Division', '$divisionPrefix · $hcpLabel'),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                          decoration: const BoxDecoration(
                            border: Border(top: BorderSide(color: Color(0xFFE1EFE5))),
                          ),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text(
                                'Entry fee',
                                style: GoogleFonts.inter(fontSize: 13, color: const Color(0xFF94A3B8)),
                              ),
                              Row(
                                children: [
                                  Text(
                                    isFree ? 'Free' : feeText,
                                    style: GoogleFonts.inter(
                                      fontSize: 13.5,
                                      fontWeight: FontWeight.w600,
                                      color: const Color(0xFF0F172A),
                                    ),
                                  ),
                                  const SizedBox(width: 8),
                                  Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                                    decoration: BoxDecoration(
                                      color: const Color(0xFFE8F5ED),
                                      borderRadius: BorderRadius.circular(99),
                                    ),
                                    child: Text(
                                      isFree ? 'FREE' : 'PAID',
                                      style: GoogleFonts.inter(
                                        fontSize: 10.5,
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
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                          decoration: const BoxDecoration(
                            border: Border(top: BorderSide(color: Color(0xFFE1EFE5))),
                          ),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text(
                                'Tee time',
                                style: GoogleFonts.inter(fontSize: 13, color: const Color(0xFF94A3B8)),
                              ),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
                                decoration: BoxDecoration(
                                  color: const Color(0xFFF0F9FF),
                                  borderRadius: BorderRadius.circular(99),
                                ),
                                child: Text(
                                  'PENDING',
                                  style: GoogleFonts.inter(
                                    fontSize: 10.5,
                                    fontWeight: FontWeight.w600,
                                    color: const Color(0xFF0284C7),
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                          decoration: const BoxDecoration(
                            border: Border(top: BorderSide(color: Color(0xFFE1EFE5))),
                          ),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text(
                                'Registration ID',
                                style: GoogleFonts.inter(fontSize: 13, color: const Color(0xFF94A3B8)),
                              ),
                              Row(
                                children: [
                                  Text(
                                    regCode,
                                    style: GoogleFonts.inter(
                                      fontSize: 13.5,
                                      fontWeight: FontWeight.w600,
                                      color: const Color(0xFF0F172A),
                                    ),
                                  ),
                                  const SizedBox(width: 6),
                                  GestureDetector(
                                    onTap: () {
                                      Clipboard.setData(ClipboardData(text: regCode));
                                      ScaffoldMessenger.of(context).showSnackBar(
                                        const SnackBar(content: Text('Registration ID copied')),
                                      );
                                    },
                                    child: const Icon(
                                      Icons.copy_rounded,
                                      size: 15,
                                      color: Color(0xFF94A3B8),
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
                  const SizedBox(height: 14),
                  // Notification Info Pill
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                    decoration: BoxDecoration(
                      color: const Color(0xFFF4F7F5),
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Padding(
                          padding: EdgeInsets.only(top: 2),
                          child: Icon(
                            Icons.notifications_rounded,
                            size: 16,
                            color: Color(0xFF009A60),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Text(
                            "We'll notify you when flights and tee times are published. We sent your entry details to your email already.",
                            style: GoogleFonts.inter(
                              fontSize: 12.5,
                              height: 1.4,
                              color: const Color(0xFF64748B),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            // Footer
            Container(
              padding: const EdgeInsets.fromLTRB(20, 14, 20, 18),
              decoration: const BoxDecoration(
                border: Border(top: BorderSide(color: Color(0xFFE1EFE5))),
              ),
              child: Column(
                children: [
                  SizedBox(
                    width: double.infinity,
                    height: 46,
                    child: ElevatedButton(
                      onPressed: () {
                        Navigator.of(ctx).pop();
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
                          borderRadius: BorderRadius.circular(14),
                        ),
                      ),
                      child: Text(
                        'View my registration',
                        style: GoogleFonts.inter(
                          fontSize: 14.5,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 12),
                  GestureDetector(
                    onTap: () => Navigator.of(ctx).pop(),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        const Icon(
                          Icons.event_available_rounded,
                          size: 16,
                          color: Color(0xFF009A60),
                        ),
                        const SizedBox(width: 6),
                        Text(
                          'Add to calendar',
                          style: GoogleFonts.inter(
                            fontSize: 13.5,
                            fontWeight: FontWeight.w600,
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
      ),
    );
  }

  Widget _buildSummaryRow(String label, String value, {bool showTopBorder = true}) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: showTopBorder
          ? const BoxDecoration(
              border: Border(top: BorderSide(color: Color(0xFFE1EFE5))),
            )
          : null,
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            label,
            style: GoogleFonts.inter(fontSize: 13, color: const Color(0xFF94A3B8)),
          ),
          const SizedBox(width: 12),
          Flexible(
            child: Text(
              value,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              textAlign: TextAlign.right,
              style: GoogleFonts.inter(
                fontSize: 13.5,
                fontWeight: FontWeight.w600,
                color: const Color(0xFF0F172A),
              ),
            ),
          ),
        ],
      ),
    );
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

                  // 3. TABS & BODY CONTENT
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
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
              child: Builder(
                builder: (context) {
                  final eligibility = checkTournamentEligibility(
                    tournament: t,
                    user: _currentUser,
                  );
                  return SizedBox(
                    width: double.infinity,
                    height: 48,
                    child: ElevatedButton(
                      onPressed: () {
                        HapticFeedback.mediumImpact();
                        if (!eligibility.eligible) {
                          _showEligibilityModal(context, eligibility, t);
                          return;
                        }
                        _showRegistrationConfirmedModal(
                          context,
                          t,
                          isWaitlist: eligibility.isWaitlist,
                        );
                      },
                      style: ElevatedButton.styleFrom(
                        backgroundColor: eligibility.eligible
                            ? const Color(0xFF009A60)
                            : const Color(0xFFFEF3C7),
                        foregroundColor: eligibility.eligible
                            ? Colors.white
                            : const Color(0xFF92400E),
                        elevation: 0,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                      child: Text(
                        eligibility.buttonLabel,
                        style: GoogleFonts.inter(
                          fontSize: 15,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  );
                },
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
