import 'package:flutter/material.dart';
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
                            color: Colors.black.withOpacity(0.04),
                            blurRadius: 2,
                            offset: const Offset(0, 1),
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
                    'Discover Tournaments',
                    style: GoogleFonts.plusJakartaSans(
                      fontSize: 16,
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
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 10),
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
                : ListView.builder(
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
                    itemCount: filteredList.length,
                    itemBuilder: (context, index) {
                      final tournament = filteredList[index];
                      final dateBadge = _parseDateBadge(tournament);
                      final isLive = tournament['status'] == 'LIVE' || tournament['status'] == 'Live';
                      final isFeatured = tournament['isFeatured'] == true || index == 1;
                      final venue = tournament['organizerClub'] ??
                          tournament['courseName'] ??
                          tournament['club'] ??
                          tournament['course'] ??
                          'OpenClub Golf Course';
                      final city = tournament['organizerCity'] ?? tournament['city'] ?? 'California, USA';
                      final feeDisplay = _formatFee(
                        tournament['entryFee'] ?? tournament['rawFee'] ?? tournament['fee'],
                        tournament['currency'],
                      );
                      final isFree = feeDisplay == 'FREE';

                      return GestureDetector(
                        onTap: () {
                          Navigator.pushNamed(
                            context,
                            '/tournaments/leaderboard',
                            arguments: tournament['id'],
                          );
                        },
                        child: Container(
                          margin: const EdgeInsets.only(bottom: 16),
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
                                              : (isLive ? const Color(0xFF009A60) : const Color(0xFF00D084)),
                                          borderRadius: BorderRadius.circular(8),
                                          border: isFeatured
                                              ? Border.all(color: const Color(0xFF10B981).withOpacity(0.3))
                                              : null,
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

                              // Bottom Venue & Fee Bar
                              Padding(
                                padding: const EdgeInsets.all(14),
                                child: Row(
                                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                  children: [
                                    // Left: Squircle Pin & Course/City
                                    Expanded(
                                      child: Row(
                                        children: [
                                          Container(
                                            width: 40,
                                            height: 40,
                                            decoration: BoxDecoration(
                                              color: const Color(0xFFEAF7EE),
                                              borderRadius: BorderRadius.circular(12),
                                              border: Border.all(color: const Color(0xFFC6F0DB)),
                                            ),
                                            child: const Center(
                                              child: Icon(
                                                Icons.location_on_rounded,
                                                size: 20,
                                                color: Color(0xFF009A60),
                                              ),
                                            ),
                                          ),
                                          const SizedBox(width: 10),
                                          Expanded(
                                            child: Column(
                                              crossAxisAlignment: CrossAxisAlignment.start,
                                              children: [
                                                Text(
                                                  venue.toString(),
                                                  maxLines: 1,
                                                  overflow: TextOverflow.ellipsis,
                                                  style: GoogleFonts.plusJakartaSans(
                                                    fontSize: 14,
                                                    fontWeight: FontWeight.w700,
                                                    color: const Color(0xFF0F172A),
                                                  ),
                                                ),
                                                const SizedBox(height: 2),
                                                Text(
                                                  city.toString(),
                                                  maxLines: 1,
                                                  overflow: TextOverflow.ellipsis,
                                                  style: GoogleFonts.plusJakartaSans(
                                                    fontSize: 12,
                                                    color: const Color(0xFF64748B),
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
                                            fontSize: 15.5,
                                            fontWeight: FontWeight.w700,
                                            color: isFree
                                                ? const Color(0xFF00D084)
                                                : const Color(0xFF0F172A),
                                          ),
                                        ),
                                        const SizedBox(height: 2),
                                        Text(
                                          'ENTRY FEE',
                                          style: GoogleFonts.plusJakartaSans(
                                            fontSize: 9.5,
                                            fontWeight: FontWeight.w700,
                                            color: const Color(0xFF8CA0BA),
                                            letterSpacing: 0.6,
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
                      );
                    },
                  ),
          ),
        ],
      ),
    );
  }
}
