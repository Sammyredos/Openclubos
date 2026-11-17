import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../../core/api/api_client.dart';
import '../../../widgets/skeleton_loader.dart';

class TournamentListScreen extends StatefulWidget {
  const TournamentListScreen({super.key});

  @override
  State<TournamentListScreen> createState() => _TournamentListScreenState();
}

class _TournamentListScreenState extends State<TournamentListScreen> {
  final ApiClient _apiClient = ApiClient();
  final TextEditingController _searchController = TextEditingController();

  List<dynamic> _tournaments = [];
  bool _isLoading = true;
  String _searchQuery = '';
  String _selectedFilter = 'All'; // All, Ongoing, Upcoming, Completed
  final Set<String> _bookmarkedIds = {};

  @override
  void initState() {
    super.initState();
    _fetchTournaments();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  Future<void> _fetchTournaments() async {
    try {
      dynamic data;
      try {
        final publicRes = await _apiClient.dio.get('/tournaments/public');
        data = publicRes.data;
      } catch (_) {
        final authRes = await _apiClient.dio.get('/tournaments');
        data = authRes.data;
      }
      setState(() {
        _tournaments = (data is Map && data['items'] != null)
            ? data['items']
            : (data is List ? data : []);
        _isLoading = false;
      });
    } catch (e) {
      setState(() {
        _isLoading = false;
        _tournaments = [];
      });
    }
  }

  Map<String, String> _parseDateBadge(dynamic tournament) {
    try {
      final dateStr = tournament['startDate'] ?? tournament['deadline'] ?? tournament['dates'];
      if (dateStr != null && dateStr.toString().isNotEmpty) {
        final parsed = DateTime.tryParse(dateStr.toString().split('T')[0]);
        if (parsed != null) {
          const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
          return {
            'day': parsed.day.toString().padLeft(2, '0'),
            'month': months[parsed.month - 1],
          };
        }
      }
    } catch (_) {}
    return {'day': '15', 'month': 'NOV'};
  }

  String _formatFee(dynamic rawFee, dynamic rawCurrency) {
    if (rawFee == null) return 'FREE';
    double feeNum = 0.0;
    if (rawFee is num) {
      feeNum = rawFee.toDouble();
    } else if (rawFee is String) {
      if (rawFee.toLowerCase().contains('free')) return 'FREE';
      final cleaned = rawFee.replaceAll(RegExp(r'[^0-9.]'), '');
      feeNum = double.tryParse(cleaned) ?? 0.0;
    }
    if (feeNum <= 0) return 'FREE';

    final curr = (rawCurrency ?? 'NGN').toString().toUpperCase();
    String symbol = '₦';
    if (curr == 'USD') {
      symbol = '\$';
    } else if (curr == 'GBP') {
      symbol = '£';
    } else if (curr == 'EUR') {
      symbol = '€';
    } else if (curr == 'CAD') {
      symbol = 'CA\$';
    } else if (curr == 'ZAR') {
      symbol = 'R';
    } else if (curr != 'NGN') {
      symbol = '$curr ';
    }

    final intPart = feeNum.truncate();
    final hasFraction = feeNum != intPart;
    final formattedInt = intPart.toString().replaceAllMapped(
      RegExp(r'(\d{1,3})(?=(\d{3})+(?!\d))'),
      (Match m) => '${m[1]},',
    );
    final formattedNum = hasFraction
        ? '$formattedInt.${(feeNum - intPart).toStringAsFixed(2).split('.')[1]}'
        : formattedInt;

    return '$symbol$formattedNum';
  }

  @override
  Widget build(BuildContext context) {
    if (_isLoading) {
      return const TournamentsSkeleton();
    }

    final filteredList = _tournaments.where((t) {
      final name = (t['name'] ?? '').toString().toLowerCase();
      final club = (t['organizerClub'] ?? t['courseName'] ?? t['club'] ?? t['course'] ?? '').toString().toLowerCase();
      final query = _searchQuery.trim().toLowerCase();

      if (query.isNotEmpty && !name.contains(query) && !club.contains(query)) {
        return false;
      }

      final status = (t['status'] ?? '').toString().toUpperCase();
      if (_selectedFilter == 'Ongoing') {
        return status == 'LIVE' || status == 'ONGOING';
      } else if (_selectedFilter == 'Upcoming') {
        return status != 'LIVE' && status != 'COMPLETED' && status != 'CLOSED';
      } else if (_selectedFilter == 'Completed') {
        return status == 'COMPLETED' || status == 'CLOSED';
      }
      return true;
    }).toList();

    final isTablet = MediaQuery.of(context).size.width >= 600;

    return Scaffold(
      backgroundColor: const Color(0xFFF4F6F3),
      appBar: PreferredSize(
        preferredSize: const Size.fromHeight(60),
        child: Container(
          decoration: const BoxDecoration(
            color: Colors.white,
            border: Border(
              bottom: BorderSide(color: Color(0xFFE2E8F0), width: 1),
            ),
          ),
          child: SafeArea(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    'Discover Tournaments',
                    style: GoogleFonts.plusJakartaSans(
                      fontSize: 19,
                      fontWeight: FontWeight.w700,
                      color: const Color(0xFF0F172A),
                      letterSpacing: -0.2,
                    ),
                  ),
                  Container(
                    width: 40,
                    height: 40,
                    decoration: BoxDecoration(
                      color: const Color(0xFFEAF7EE),
                      shape: BoxShape.circle,
                      border: Border.all(color: const Color(0xFFC6F0DB)),
                    ),
                    child: const Center(
                      child: Icon(
                        Icons.tune_rounded,
                        size: 20,
                        color: Color(0xFF009A60),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
      body: Column(
        children: [
          // Search & Filter Header Container
          Container(
            color: Colors.white,
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 14),
            child: Column(
              children: [
                // Search Input
                Container(
                  height: 44,
                  decoration: BoxDecoration(
                    color: const Color(0xFFF5FAF6),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: const Color(0xFFE1EFE5)),
                  ),
                  child: Row(
                    children: [
                      const SizedBox(width: 12),
                      const Icon(
                        Icons.search_rounded,
                        size: 18,
                        color: Color(0xFF8CA0BA),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: TextField(
                          controller: _searchController,
                          onChanged: (val) => setState(() => _searchQuery = val),
                          style: GoogleFonts.plusJakartaSans(
                            fontSize: 13,
                            fontWeight: FontWeight.w500,
                            color: const Color(0xFF0F172A),
                          ),
                          decoration: InputDecoration(
                            hintText: 'Search golf tournaments, clubs, courses...',
                            hintStyle: GoogleFonts.plusJakartaSans(
                              fontSize: 12.5,
                              color: const Color(0xFF8CA0BA),
                            ),
                            border: InputBorder.none,
                            isDense: true,
                            contentPadding: EdgeInsets.zero,
                          ),
                        ),
                      ),
                      if (_searchQuery.isNotEmpty)
                        GestureDetector(
                          onTap: () {
                            _searchController.clear();
                            setState(() => _searchQuery = '');
                          },
                          child: const Padding(
                            padding: EdgeInsets.symmetric(horizontal: 10),
                            child: Icon(
                              Icons.close_rounded,
                              size: 18,
                              color: Color(0xFF8CA0BA),
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
                const SizedBox(height: 12),
                // Filter Pills
                SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Row(
                    children: ['All', 'Ongoing', 'Upcoming', 'Completed'].map((filter) {
                      final isActive = _selectedFilter == filter;
                      return Padding(
                        padding: const EdgeInsets.only(right: 8),
                        child: GestureDetector(
                          onTap: () => setState(() => _selectedFilter = filter),
                          child: AnimatedContainer(
                            duration: const Duration(milliseconds: 150),
                            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 7),
                            decoration: BoxDecoration(
                              color: isActive ? Colors.white : const Color(0xFFF5FAF6),
                              borderRadius: BorderRadius.circular(20),
                              border: Border.all(
                                color: isActive ? const Color(0xFF009A60) : const Color(0xFFE1EFE5),
                                width: isActive ? 1.5 : 1.0,
                              ),
                              boxShadow: isActive
                                  ? [
                                      BoxShadow(
                                        color: const Color(0xFF009A60).withOpacity(0.08),
                                        blurRadius: 4,
                                        offset: const Offset(0, 1),
                                      ),
                                    ]
                                  : null,
                            ),
                            child: Text(
                              filter,
                              style: GoogleFonts.plusJakartaSans(
                                fontSize: 12,
                                fontWeight: isActive ? FontWeight.w700 : FontWeight.w500,
                                color: isActive ? const Color(0xFF009A60) : const Color(0xFF64748B),
                              ),
                            ),
                          ),
                        ),
                      );
                    }).toList(),
                  ),
                ),
              ],
            ),
          ),

          // Available Now Section Header
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 20, 16, 10),
            child: Align(
              alignment: Alignment.centerLeft,
              child: Text(
                'AVAILABLE NOW (${filteredList.length})',
                style: GoogleFonts.plusJakartaSans(
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                  letterSpacing: 0.5,
                  color: const Color(0xFF64748B),
                ),
              ),
            ),
          ),

          // Tournament List / Empty State
          Expanded(
            child: filteredList.isEmpty
                ? Center(
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 24),
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Container(
                            width: 76,
                            height: 76,
                            decoration: BoxDecoration(
                              color: const Color(0xFFEAF7EE),
                              borderRadius: BorderRadius.circular(24),
                              border: Border.all(color: const Color(0xFFC6F0DB)),
                            ),
                            child: const Center(
                              child: Icon(
                                Icons.search_rounded,
                                size: 32,
                                color: Color(0xFF009A60),
                              ),
                            ),
                          ),
                          const SizedBox(height: 16),
                          Text(
                            'No Tournaments Found',
                            style: GoogleFonts.plusJakartaSans(
                              fontSize: 16,
                              fontWeight: FontWeight.w700,
                              color: const Color(0xFF0F172A),
                            ),
                          ),
                          const SizedBox(height: 6),
                          Text(
                            'No tournament events match your search term or active filter criteria.',
                            textAlign: TextAlign.center,
                            style: GoogleFonts.plusJakartaSans(
                              fontSize: 12,
                              color: const Color(0xFF64748B),
                              height: 1.4,
                            ),
                          ),
                          const SizedBox(height: 18),
                          GestureDetector(
                            onTap: () {
                              _searchController.clear();
                              setState(() {
                                _searchQuery = '';
                                _selectedFilter = 'All';
                              });
                            },
                            child: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 9),
                              decoration: BoxDecoration(
                                color: const Color(0xFF009A60),
                                borderRadius: BorderRadius.circular(12),
                              ),
                              child: Text(
                                'Clear Search & Filters',
                                style: GoogleFonts.plusJakartaSans(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w700,
                                  color: Colors.white,
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  )
                : isTablet
                    ? GridView.builder(
                        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
                        gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                          crossAxisCount: 2,
                          crossAxisSpacing: 16,
                          mainAxisSpacing: 16,
                          mainAxisExtent: 315,
                        ),
                        itemCount: filteredList.length,
                        itemBuilder: (context, index) => _buildCard(context, filteredList[index], index, isTablet: true),
                      )
                    : ListView.builder(
                        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
                        itemCount: filteredList.length,
                        itemBuilder: (context, index) => _buildCard(context, filteredList[index], index, isTablet: false),
                      ),
          ),
        ],
      ),
    );
  }

  Widget _buildCard(BuildContext context, dynamic tournament, int index, {bool isTablet = false}) {
    final dateBadge = _parseDateBadge(tournament);
                      final isLive = tournament['status'] == 'LIVE' || tournament['status'] == 'Live';
                      final isFeatured = tournament['isFeatured'] == true || index == 1;

                      final rawClub = tournament['club'];
                      final rawCourse = tournament['course'];

                      final String? clubName = (rawClub is Map ? rawClub['name']?.toString() : rawClub?.toString()) ??
                          tournament['organizerClub']?.toString();
                      final String? courseName = (rawCourse is Map ? rawCourse['name']?.toString() : rawCourse?.toString()) ??
                          tournament['courseName']?.toString();
                      final String venue = tournament['venue']?.toString() ??
                          courseName ??
                          clubName ??
                          'OpenClub Golf Course';

                      final String? clubLogo = tournament['clubLogo']?.toString() ??
                          (rawClub is Map ? rawClub['logo']?.toString() : null) ??
                          (rawCourse is Map ? rawCourse['coverImage']?.toString() : null);

                      final String rawCity = (rawCourse is Map && rawCourse['city'] != null && rawCourse['city'].toString().isNotEmpty)
                          ? rawCourse['city'].toString()
                          : ((rawClub is Map && rawClub['city'] != null && rawClub['city'].toString().isNotEmpty)
                              ? rawClub['city'].toString()
                              : (tournament['location']?.toString() ?? tournament['city']?.toString() ?? tournament['organizerCity']?.toString() ?? 'Lagos, Nigeria'));

                      final String city = RegExp(r'eti[\s-]?osa', caseSensitive: false).hasMatch(rawCity) || rawCity.toLowerCase() == 'california, usa'
                          ? 'Lagos, Nigeria'
                          : rawCity;

                      final feeDisplay = _formatFee(
                        tournament['entryFee'] ?? tournament['rawFee'] ?? tournament['fee'],
                        tournament['currency'],
                      );
                      final isFree = feeDisplay == 'FREE';

                      // Duration calculation
                      String durationDisplay = '1 Day';
                      if (tournament['startDate'] != null && tournament['endDate'] != null) {
                        try {
                          final s = DateTime.parse(tournament['startDate'].toString());
                          final e = DateTime.parse(tournament['endDate'].toString());
                          final diff = e.difference(s).inDays + 1;
                          if (diff > 0 && diff <= 14) {
                            durationDisplay = '$diff ${diff == 1 ? "Day" : "Days"}';
                          }
                        } catch (_) {}
                      } else if (tournament['duration'] != null && tournament['duration'].toString().isNotEmpty) {
                        durationDisplay = tournament['duration'].toString();
                      }

                      // Format calculation
                      String formatDisplay = 'Strokeplay';
                      final rawFmt = (tournament['format'] ?? tournament['formatType'] ?? '').toString().toLowerCase();
                      if (rawFmt.contains('match')) {
                        formatDisplay = 'Matchplay';
                      } else if (rawFmt.contains('stableford')) {
                        formatDisplay = 'Stableford';
                      } else if (rawFmt.contains('scramble')) {
                        formatDisplay = 'Scramble';
                      } else if (rawFmt.contains('four') || rawFmt.contains('best')) {
                        formatDisplay = 'Four-Ball';
                      }

                      // Handicap eligibility calculation
                      String handicapDisplay = 'All HCP';
                      final minH = tournament['minHandicap'] != null ? num.tryParse(tournament['minHandicap'].toString()) : null;
                      final maxH = tournament['maxHandicap'] != null ? num.tryParse(tournament['maxHandicap'].toString()) : null;
                      final hcpLimit = tournament['hcpLimit']?.toString().trim();
                      final hasRestriction = tournament['hasHandicapRestriction'] == true ||
                          tournament['hasHandicapRestriction'] == 1 ||
                          tournament['hasHandicapRestriction'] == 'true' ||
                          (maxH != null && maxH > 0);

                      if (minH != null && maxH != null) {
                        handicapDisplay = '$minH - $maxH HCP';
                      } else if (maxH != null && maxH > 0) {
                        handicapDisplay = '0 - $maxH HCP';
                      } else if (hcpLimit != null &&
                          hcpLimit.isNotEmpty &&
                          hcpLimit != 'No Limit' &&
                          hcpLimit != 'None' &&
                          hcpLimit != 'Open' &&
                          hcpLimit != 'All' &&
                          hcpLimit != 'All HCP' &&
                          hcpLimit != '0') {
                        final matches = RegExp(r'\d+').allMatches(hcpLimit).map((m) => m.group(0)!).toList();
                        if (matches.length >= 2) {
                          handicapDisplay = '${matches[0]} - ${matches[1]} HCP';
                        } else if (matches.length == 1 && matches[0] != '0') {
                          handicapDisplay = '0 - ${matches[0]} HCP';
                        } else {
                          handicapDisplay = hcpLimit.toUpperCase().contains('HCP') ? hcpLimit : '$hcpLimit HCP';
                        }
                      } else if (hasRestriction) {
                        handicapDisplay = 'Restricted HCP';
                      } else if (tournament['handicapEligibility'] != null && tournament['handicapEligibility'].toString().isNotEmpty) {
                        handicapDisplay = tournament['handicapEligibility'].toString();
                      } else {
                        handicapDisplay = 'All HCP';
                      }

                      return GestureDetector(
                        onTap: () {
                          Navigator.pushNamed(
                            context,
                            '/tournaments/details',
                            arguments: tournament,
                          );
                        },
                        child: Container(
                          margin: isTablet ? EdgeInsets.zero : const EdgeInsets.only(bottom: 16),
                          decoration: BoxDecoration(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(24),
                            border: Border.all(color: const Color(0xFFE2E8F0)),
                            boxShadow: [
                              BoxShadow(
                                color: Colors.black.withOpacity(0.04),
                                blurRadius: 4,
                                offset: const Offset(0, 1),
                              ),
                            ],
                          ),
                          clipBehavior: Clip.antiAlias,
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              // Top Hero Image Area
                              Container(
                                height: 175,
                                width: double.infinity,
                                decoration: BoxDecoration(
                                  color: const Color(0xFF052417),
                                  image: DecorationImage(
                                    image: AssetImage(
                                      index % 2 == 0
                                          ? 'assets/images/ikoyi_sunrise_fairway.jpg'
                                          : 'assets/images/tournament_banner.png',
                                    ),
                                    fit: BoxFit.cover,
                                    onError: (_, __) {},
                                  ),
                                ),
                                child: Stack(
                                  children: [
                                    // Gradient Shadow for text legibility
                                    Positioned.fill(
                                      child: Container(
                                        decoration: BoxDecoration(
                                          gradient: LinearGradient(
                                            begin: Alignment.topCenter,
                                            end: Alignment.bottomCenter,
                                            colors: [
                                              Colors.black.withOpacity(0.15),
                                              Colors.black.withOpacity(0.35),
                                              Colors.black.withOpacity(0.85),
                                            ],
                                          ),
                                        ),
                                      ),
                                    ),

                                    // Top-Left Badge (JOINABLE / FEATURED)
                                    Positioned(
                                      top: 12,
                                      left: 12,
                                      child: Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4.5),
                                        decoration: BoxDecoration(
                                          color: isFeatured
                                              ? const Color(0xFF064E3B)
                                              : (isLive ? const Color(0xFFDC2626) : const Color(0xFF009A60)),
                                          borderRadius: BorderRadius.circular(8),
                                          border: isFeatured
                                              ? Border.all(color: const Color(0xFF10B981).withOpacity(0.3))
                                              : (isLive ? Border.all(color: const Color(0xFFEF4444).withOpacity(0.4)) : null),
                                        ),
                                        child: Text(
                                          isFeatured
                                              ? 'FEATURED'
                                              : (isLive ? 'LIVE NOW' : 'JOINABLE'),
                                          style: GoogleFonts.plusJakartaSans(
                                            fontSize: 10,
                                            fontWeight: FontWeight.w700,
                                            letterSpacing: 0.8,
                                            color: isFeatured ? const Color(0xFF4ADE80) : Colors.white,
                                          ),
                                        ),
                                      ),
                                    ),

                                    // Top-Right Share and Bookmark Action Buttons
                                    Positioned(
                                      top: 10,
                                      right: 12,
                                      child: Row(
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          GestureDetector(
                                            behavior: HitTestBehavior.opaque,
                                            onTap: () {
                                              HapticFeedback.lightImpact();
                                              final tournId = tournament['id']?.toString() ?? '';
                                              final tournName = tournament['name']?.toString() ?? 'Tournament';
                                              final shareUrl = '${ApiClient.resolveAppUrl()}/tournaments/$tournId';
                                              Clipboard.setData(ClipboardData(text: shareUrl));
                                              ScaffoldMessenger.of(context).showSnackBar(
                                                SnackBar(
                                                  content: Text('$tournName link copied to clipboard!'),
                                                  duration: const Duration(seconds: 2),
                                                  backgroundColor: const Color(0xFF009A60),
                                                  behavior: SnackBarBehavior.floating,
                                                ),
                                              );
                                            },
                                            child: Container(
                                              width: 32,
                                              height: 32,
                                              decoration: BoxDecoration(
                                                color: Colors.black.withOpacity(0.45),
                                                shape: BoxShape.circle,
                                                border: Border.all(color: Colors.white.withOpacity(0.2)),
                                              ),
                                              child: const Icon(
                                                Icons.share_outlined,
                                                size: 15,
                                                color: Colors.white,
                                              ),
                                            ),
                                          ),
                                          const SizedBox(width: 8),
                                          GestureDetector(
                                            onTap: () {
                                              final tournId = tournament['id']?.toString() ?? '';
                                              setState(() {
                                                if (_bookmarkedIds.contains(tournId)) {
                                                  _bookmarkedIds.remove(tournId);
                                                  ScaffoldMessenger.of(context).showSnackBar(
                                                    SnackBar(
                                                      content: Text('${tournament['name'] ?? 'Tournament'} removed from bookmarks'),
                                                      duration: const Duration(seconds: 2),
                                                      backgroundColor: const Color(0xFF64748B),
                                                    ),
                                                  );
                                                } else {
                                                  _bookmarkedIds.add(tournId);
                                                  ScaffoldMessenger.of(context).showSnackBar(
                                                    SnackBar(
                                                      content: Text('${tournament['name'] ?? 'Tournament'} saved to bookmarks!'),
                                                      duration: const Duration(seconds: 2),
                                                      backgroundColor: const Color(0xFF009A60),
                                                    ),
                                                  );
                                                }
                                              });
                                            },
                                            child: Container(
                                              width: 32,
                                              height: 32,
                                              decoration: BoxDecoration(
                                                color: Colors.black.withOpacity(0.45),
                                                shape: BoxShape.circle,
                                                border: Border.all(color: Colors.white.withOpacity(0.2)),
                                              ),
                                              child: Icon(
                                                _bookmarkedIds.contains(tournament['id']?.toString() ?? '')
                                                    ? Icons.bookmark_rounded
                                                    : Icons.bookmark_outline_rounded,
                                                size: 16,
                                                color: _bookmarkedIds.contains(tournament['id']?.toString() ?? '')
                                                    ? const Color(0xFF009A60)
                                                    : Colors.white,
                                              ),
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),

                                    // Bottom Text Overlay: Title & Date
                                    Positioned(
                                      bottom: 12,
                                      left: 14,
                                      right: 14,
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            tournament['name'] ?? 'Tournament Championship',
                                            maxLines: 2,
                                            overflow: TextOverflow.ellipsis,
                                            style: GoogleFonts.plusJakartaSans(
                                              fontSize: 16,
                                              fontWeight: FontWeight.w700,
                                              color: Colors.white,
                                              letterSpacing: -0.2,
                                            ),
                                          ),
                                          const SizedBox(height: 4),
                                          Row(
                                            children: [
                                              const Icon(
                                                Icons.calendar_today_rounded,
                                                size: 13,
                                                color: Colors.white70,
                                              ),
                                              const SizedBox(width: 5),
                                              Text(
                                                '${dateBadge['month']} ${dateBadge['day']}, 2026',
                                                style: GoogleFonts.plusJakartaSans(
                                                  fontSize: 11.5,
                                                  fontWeight: FontWeight.w600,
                                                  color: Colors.white70,
                                                  letterSpacing: 0.4,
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

                              // Bottom Venue, Location, Fee & Spec Displays
                              Padding(
                                padding: const EdgeInsets.fromLTRB(16, 12, 16, 10),
                                child: Column(
                                  children: [
                                    Row(
                                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                      children: [
                                        // Left: Clean Squircle Club Logo & Venue/City
                                        Expanded(
                                          child: Row(
                                            children: [
                                              Container(
                                                width: 48,
                                                height: 48,
                                                padding: const EdgeInsets.all(9),
                                                decoration: BoxDecoration(
                                                  color: Colors.white,
                                                  borderRadius: BorderRadius.circular(16),
                                                  border: Border.all(color: const Color(0xFFF1F5F9)),
                                                  boxShadow: [
                                                    BoxShadow(
                                                      color: Colors.black.withOpacity(0.02),
                                                      blurRadius: 2,
                                                      offset: const Offset(0, 1),
                                                    ),
                                                  ],
                                                ),
                                                child: (clubLogo != null && clubLogo.trim().isNotEmpty)
                                                    ? (clubLogo.startsWith('data:image')
                                                        ? Image.memory(
                                                            base64Decode(clubLogo.split(',').last),
                                                            fit: BoxFit.contain,
                                                            errorBuilder: (_, __, ___) => const Center(
                                                              child: Icon(
                                                                Icons.sports_golf,
                                                                size: 24,
                                                                color: Color(0xFF009A60),
                                                              ),
                                                            ),
                                                          )
                                                        : Image.network(
                                                            clubLogo.startsWith('http')
                                                                ? clubLogo
                                                                : '${ApiClient.resolveBaseUrl().replaceAll('/api', '')}$clubLogo',
                                                            fit: BoxFit.contain,
                                                            errorBuilder: (_, __, ___) => const Center(
                                                              child: Icon(
                                                                Icons.sports_golf,
                                                                size: 24,
                                                                color: Color(0xFF009A60),
                                                              ),
                                                            ),
                                                          ))
                                                    : const Center(
                                                        child: Icon(
                                                          Icons.sports_golf,
                                                          size: 24,
                                                          color: Color(0xFF009A60),
                                                        ),
                                                      ),
                                              ),
                                              const SizedBox(width: 12),
                                              Expanded(
                                                child: Column(
                                                  crossAxisAlignment: CrossAxisAlignment.start,
                                                  children: [
                                                    Text(
                                                      venue.toString(),
                                                      maxLines: 1,
                                                      overflow: TextOverflow.ellipsis,
                                                      style: GoogleFonts.plusJakartaSans(
                                                        fontSize: 15,
                                                        fontWeight: FontWeight.w700,
                                                        color: const Color(0xFF0F172A),
                                                      ),
                                                    ),
                                                    const SizedBox(height: 3),
                                                    Text(
                                                      city.toString(),
                                                      maxLines: 1,
                                                      overflow: TextOverflow.ellipsis,
                                                      style: GoogleFonts.plusJakartaSans(
                                                        fontSize: 12,
                                                        fontWeight: FontWeight.w500,
                                                        color: const Color(0xFF8CA0BA),
                                                      ),
                                                    ),
                                                  ],
                                                ),
                                              ),
                                            ],
                                          ),
                                        ),

                                        // Right: Fee & Entry Fee Label
                                        Column(
                                          crossAxisAlignment: CrossAxisAlignment.end,
                                          children: [
                                            Text(
                                              feeDisplay,
                                              style: GoogleFonts.plusJakartaSans(
                                                fontSize: 17.5,
                                                fontWeight: FontWeight.w700,
                                                color: const Color(0xFF009A60),
                                              ),
                                            ),
                                            const SizedBox(height: 3),
                                            Text(
                                              'ENTRY FEE',
                                              style: GoogleFonts.plusJakartaSans(
                                                fontSize: 9.5,
                                                fontWeight: FontWeight.w700,
                                                color: const Color(0xFF8CA0BA),
                                                letterSpacing: 0.8,
                                              ),
                                            ),
                                          ],
                                        ),
                                      ],
                                    ),

                                    // Metric & Spec Display: Duration, Format of Play, Handicap Eligibility
                                    const SizedBox(height: 10),
                                    Container(
                                      padding: const EdgeInsets.only(top: 8),
                                      decoration: const BoxDecoration(
                                        border: Border(
                                          top: BorderSide(color: Color(0xFFF1F5F9), width: 1),
                                        ),
                                      ),
                                      child: Row(
                                        children: [
                                          // 1. Duration
                                          Expanded(
                                            child: Column(
                                              children: [
                                                Text(
                                                  'DURATION',
                                                  style: GoogleFonts.plusJakartaSans(
                                                    fontSize: 10,
                                                    fontWeight: FontWeight.w700,
                                                    color: const Color(0xFF8CA0BA),
                                                    letterSpacing: 0.8,
                                                  ),
                                                ),
                                                const SizedBox(height: 2),
                                                Text(
                                                  durationDisplay,
                                                  maxLines: 1,
                                                  overflow: TextOverflow.ellipsis,
                                                  style: GoogleFonts.plusJakartaSans(
                                                    fontSize: 13,
                                                    fontWeight: FontWeight.w700,
                                                    color: const Color(0xFF0F172A),
                                                  ),
                                                ),
                                              ],
                                            ),
                                          ),
                                          Container(width: 1, height: 26, color: const Color(0xFFF1F5F9)),

                                          // 2. Format
                                          Expanded(
                                            child: Column(
                                              children: [
                                                Text(
                                                  'FORMAT',
                                                  style: GoogleFonts.plusJakartaSans(
                                                    fontSize: 10,
                                                    fontWeight: FontWeight.w700,
                                                    color: const Color(0xFF8CA0BA),
                                                    letterSpacing: 0.8,
                                                  ),
                                                ),
                                                const SizedBox(height: 2),
                                                Text(
                                                  formatDisplay,
                                                  maxLines: 1,
                                                  overflow: TextOverflow.ellipsis,
                                                  style: GoogleFonts.plusJakartaSans(
                                                    fontSize: 13,
                                                    fontWeight: FontWeight.w700,
                                                    color: const Color(0xFF0F172A),
                                                  ),
                                                ),
                                              ],
                                            ),
                                          ),
                                          Container(width: 1, height: 26, color: const Color(0xFFF1F5F9)),

                                          // 3. Handicap
                                          Expanded(
                                            child: Column(
                                              children: [
                                                Text(
                                                  'HANDICAP',
                                                  style: GoogleFonts.plusJakartaSans(
                                                    fontSize: 10,
                                                    fontWeight: FontWeight.w700,
                                                    color: const Color(0xFF8CA0BA),
                                                    letterSpacing: 0.8,
                                                  ),
                                                ),
                                                const SizedBox(height: 2),
                                                Text(
                                                  handicapDisplay,
                                                  maxLines: 1,
                                                  overflow: TextOverflow.ellipsis,
                                                  style: GoogleFonts.plusJakartaSans(
                                                    fontSize: 13,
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
                              ),
                            ],
                          ),
                        ),
                      );
  }
}
