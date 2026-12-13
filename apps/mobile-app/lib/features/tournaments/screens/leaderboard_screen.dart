import 'package:flutter/material.dart';
import '../../../core/api/api_client.dart';
import '../../../core/theme/editorial_theme.dart';
import '../../../screens/player_scorecard_screen.dart';

/// Live editorial tournament leaderboard backed by
/// `GET /scores/tournament/:tournamentId/leaderboard-data`.
class LeaderboardScreen extends StatefulWidget {
  final String? tournamentId;
  final String? tournamentName;

  const LeaderboardScreen({
    super.key,
    this.tournamentId,
    this.tournamentName,
  });

  @override
  State<LeaderboardScreen> createState() => _LeaderboardScreenState();
}

class _LeaderboardScreenState extends State<LeaderboardScreen> {
  final ApiClient _api = ApiClient();
  final TextEditingController _searchCtrl = TextEditingController();

  bool _loading = true;
  String? _error;
  String _title = 'Tournament Leaderboard';
  String _courseName = '';
  int _coursePar = 72;
  String _scoringFormat = 'GROSS'; // GROSS | NET | STABLEFORD
  String _searchQuery = '';
  List<Map<String, dynamic>> _entries = [];
  List<Map<String, dynamic>> _courseHoles = [];

  @override
  void initState() {
    super.initState();
    if (widget.tournamentName != null && widget.tournamentName!.trim().isNotEmpty) {
      _title = widget.tournamentName!.trim();
    }
    _loadLeaderboard();
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadLeaderboard() async {
    final tid = widget.tournamentId?.trim();
    if (tid == null || tid.isEmpty) {
      setState(() {
        _loading = false;
        _error = 'No tournament selected.';
      });
      return;
    }

    setState(() {
      _loading = true;
      _error = null;
    });

    try {
      final res = await _api.dio.get('/scores/tournament/$tid/leaderboard-data');
      final data = res.data is Map ? Map<String, dynamic>.from(res.data as Map) : <String, dynamic>{};

      final tournament = data['tournament'] is Map
          ? Map<String, dynamic>.from(data['tournament'] as Map)
          : <String, dynamic>{};
      final course = tournament['course'] is Map
          ? Map<String, dynamic>.from(tournament['course'] as Map)
          : <String, dynamic>{};

      final rawEntries = (data['leaderboard'] ?? data['entries'] ?? data['players'] ?? []) as List;
      final parsedEntries = rawEntries
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();

      final rawHoles = (course['holes'] ?? data['holes'] ?? []) as List;
      final parsedHoles = rawHoles
          .whereType<Map>()
          .map((h) => Map<String, dynamic>.from(h))
          .toList();

      if (!mounted) return;
      setState(() {
        if ((tournament['name']?.toString().trim() ?? '').isNotEmpty) {
          _title = tournament['name'].toString().trim();
        }
        _courseName = (course['name'] ?? tournament['venue'] ?? '').toString().trim();
        _coursePar = (course['par'] as num?)?.toInt() ?? 72;
        _entries = parsedEntries;
        _courseHoles = parsedHoles;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'Unable to load live leaderboard. Pull down to retry.';
      });
    }
  }

  List<Map<String, dynamic>> get _filteredEntries {
    final q = _searchQuery.trim().toLowerCase();
    final list = _entries.where((e) {
      if (q.isEmpty) return true;
      final name = _playerName(e).toLowerCase();
      final club = (e['clubName'] ?? e['club'] ?? '').toString().toLowerCase();
      return name.contains(q) || club.contains(q);
    }).toList();

    list.sort((a, b) {
      if (_scoringFormat == 'STABLEFORD') {
        final pa = (a['stablefordPoints'] ?? a['points'] ?? 0) as num;
        final pb = (b['stablefordPoints'] ?? b['points'] ?? 0) as num;
        return pb.compareTo(pa);
      }
      final key = _scoringFormat == 'NET' ? 'netScore' : 'grossScore';
      final sa = (a[key] ?? a['totalStrokes'] ?? a['gross'] ?? 9999) as num;
      final sb = (b[key] ?? b['totalStrokes'] ?? b['gross'] ?? 9999) as num;
      return sa.compareTo(sb);
    });
    return list;
  }

  String _playerName(Map<String, dynamic> e) {
    final direct = (e['playerName'] ?? e['fullName'] ?? e['name'] ?? '').toString().trim();
    if (direct.isNotEmpty) return direct;
    final user = e['user'] is Map ? e['user'] as Map : null;
    if (user != null) {
      final full = '${user['firstName'] ?? ''} ${user['lastName'] ?? ''}'.trim();
      if (full.isNotEmpty) return full;
    }
    return 'Player';
  }

  String _formatToPar(Map<String, dynamic> e) {
    final dynamic raw = _scoringFormat == 'NET'
        ? (e['netToPar'] ?? e['toPar'])
        : (e['grossToPar'] ?? e['toPar']);
    if (raw is num) {
      final v = raw.toInt();
      if (v == 0) return 'E';
      return v > 0 ? '+$v' : '$v';
    }
    if (raw != null && raw.toString().trim().isNotEmpty) {
      return raw.toString().trim();
    }
    return '--';
  }

  Color _toParColor(String tp) {
    if (tp.startsWith('-')) return EditorialColors.moss;
    if (tp.startsWith('+')) return EditorialColors.danger;
    return EditorialColors.forest;
  }

  void _openScorecard(Map<String, dynamic> entry, int rank) {
    final name = _playerName(entry);
    final rawScores = entry['holeScores'] ?? entry['scores'];
    final List<int> scores = [];
    if (rawScores is List) {
      for (final s in rawScores) {
        if (s is num) {
          scores.add(s.toInt());
        } else if (s is Map && s['strokes'] is num) {
          scores.add((s['strokes'] as num).toInt());
        }
      }
    }
    final List<int> pars = _courseHoles.isNotEmpty
        ? _courseHoles.map((h) => (h['par'] as num?)?.toInt() ?? 4).toList()
        : List.filled(18, 4);

    final List<Map<String, dynamic>> holeMaps = List.generate(
      pars.length,
      (i) => {
        'hole': i + 1,
        'par': pars[i],
        'strokes': i < scores.length ? scores[i] : null,
      },
    );

    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => PlayerScorecardScreen(
          competitor: {
            ...entry,
            'name': name,
            'rank': rank,
            'tournamentName': _title,
            'coursePar': _coursePar,
            'holes': holeMaps,
          },
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final entries = _filteredEntries;

    return Scaffold(
      backgroundColor: EditorialColors.cream,
      appBar: AppBar(
        backgroundColor: EditorialColors.cream,
        foregroundColor: EditorialColors.forest,
        elevation: 0,
        title: Column(
          children: [
            Text(
              _title,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: EditorialText.serif(size: 19, weight: FontWeight.w700),
            ),
            if (_courseName.isNotEmpty)
              Text(
                _courseName,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: EditorialText.sans(
                  size: 11.5,
                  color: EditorialColors.forest.withOpacity(0.60),
                ),
              ),
          ],
        ),
        actions: [
          IconButton(
            tooltip: 'Refresh leaderboard',
            onPressed: _loadLeaderboard,
            icon: const Icon(Icons.refresh_rounded),
          ),
        ],
      ),
      body: RefreshIndicator(
        color: EditorialColors.forest,
        backgroundColor: EditorialColors.paper,
        onRefresh: _loadLeaderboard,
        child: Column(
          children: [
            // Search & Format Tabs
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 12),
              child: Column(
                children: [
                  TextField(
                    controller: _searchCtrl,
                    onChanged: (v) => setState(() => _searchQuery = v),
                    style: EditorialText.sans(size: 14),
                    decoration: InputDecoration(
                      hintText: 'Search player or club...',
                      hintStyle: EditorialText.sans(
                        size: 14,
                        color: EditorialColors.forest.withOpacity(0.45),
                      ),
                      prefixIcon: Icon(
                        Icons.search_rounded,
                        color: EditorialColors.forest.withOpacity(0.55),
                      ),
                      filled: true,
                      fillColor: EditorialColors.paper,
                      contentPadding: const EdgeInsets.symmetric(vertical: 12),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(16),
                        borderSide: BorderSide(color: EditorialColors.border(0.12)),
                      ),
                      enabledBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(16),
                        borderSide: BorderSide(color: EditorialColors.border(0.12)),
                      ),
                      focusedBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(16),
                        borderSide: const BorderSide(color: EditorialColors.forest, width: 1.4),
                      ),
                    ),
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      for (final fmt in const ['GROSS', 'NET', 'STABLEFORD']) ...[
                        Expanded(
                          child: GestureDetector(
                            onTap: () => setState(() => _scoringFormat = fmt),
                            child: Container(
                              padding: const EdgeInsets.symmetric(vertical: 9),
                              decoration: BoxDecoration(
                                color: _scoringFormat == fmt
                                    ? EditorialColors.forest
                                    : EditorialColors.paper,
                                borderRadius: BorderRadius.circular(12),
                                border: Border.all(color: EditorialColors.border(0.12)),
                              ),
                              alignment: Alignment.center,
                              child: Text(
                                fmt == 'STABLEFORD' ? 'PTS' : fmt,
                                style: EditorialText.sans(
                                  size: 12,
                                  weight: FontWeight.w700,
                                  color: _scoringFormat == fmt
                                      ? EditorialColors.lime
                                      : EditorialColors.forest.withOpacity(0.75),
                                ),
                              ),
                            ),
                          ),
                        ),
                        if (fmt != 'STABLEFORD') const SizedBox(width: 8),
                      ],
                    ],
                  ),
                ],
              ),
            ),

            // Body
            Expanded(
              child: _loading
                  ? const Center(
                      child: CircularProgressIndicator(color: EditorialColors.forest),
                    )
                  : _error != null
                      ? ListView(
                          padding: const EdgeInsets.all(24),
                          children: [
                            const SizedBox(height: 48),
                            const Center(
                              child: EditorialIconTile(
                                icon: Icons.wifi_off_rounded,
                                size: 76,
                                iconSize: 32,
                                radius: 24,
                              ),
                            ),
                            const SizedBox(height: 16),
                            Text(
                              'Leaderboard Unavailable',
                              textAlign: TextAlign.center,
                              style: EditorialText.serif(size: 20, weight: FontWeight.w700),
                            ),
                            const SizedBox(height: 8),
                            Text(
                              _error!,
                              textAlign: TextAlign.center,
                              style: EditorialText.sans(
                                size: 13.5,
                                color: EditorialColors.forest.withOpacity(0.65),
                              ),
                            ),
                          ],
                        )
                      : entries.isEmpty
                          ? ListView(
                              padding: const EdgeInsets.all(24),
                              children: [
                                const SizedBox(height: 48),
                                const Center(
                                  child: EditorialIconTile(
                                    icon: Icons.emoji_events_rounded,
                                    size: 76,
                                    iconSize: 32,
                                    radius: 24,
                                  ),
                                ),
                                const SizedBox(height: 16),
                                Text(
                                  'No Scores Posted Yet',
                                  textAlign: TextAlign.center,
                                  style: EditorialText.serif(size: 20, weight: FontWeight.w700),
                                ),
                                const SizedBox(height: 8),
                                Text(
                                  'Live standings will appear here as soon as players post their opening holes.',
                                  textAlign: TextAlign.center,
                                  style: EditorialText.sans(
                                    size: 13.5,
                                    color: EditorialColors.forest.withOpacity(0.65),
                                  ),
                                ),
                              ],
                            )
                          : ListView.separated(
                              padding: const EdgeInsets.fromLTRB(16, 0, 16, 28),
                              itemCount: entries.length,
                              separatorBuilder: (_, __) => const SizedBox(height: 8),
                              itemBuilder: (context, index) {
                                final e = entries[index];
                                final rank = index + 1;
                                final name = _playerName(e);
                                final thru = (e['thru'] ?? e['holesCompleted'] ?? 0).toString();
                                final toPar = _formatToPar(e);
                                final scoreVal = _scoringFormat == 'STABLEFORD'
                                    ? '${e['stablefordPoints'] ?? e['points'] ?? '--'} pts'
                                    : '${_scoringFormat == 'NET' ? (e['netScore'] ?? e['grossScore'] ?? '--') : (e['grossScore'] ?? e['totalStrokes'] ?? '--')}';
                                final isLeader = rank == 1;

                                return InkWell(
                                  borderRadius: BorderRadius.circular(18),
                                  onTap: () => _openScorecard(e, rank),
                                  child: Container(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 14,
                                      vertical: 12,
                                    ),
                                    decoration: BoxDecoration(
                                      color: EditorialColors.paper,
                                      borderRadius: BorderRadius.circular(18),
                                      border: Border.all(
                                        color: isLeader
                                            ? EditorialColors.forest.withOpacity(0.28)
                                            : EditorialColors.border(0.10),
                                      ),
                                    ),
                                    child: Row(
                                      children: [
                                        Container(
                                          width: 34,
                                          height: 34,
                                          decoration: BoxDecoration(
                                            color: isLeader
                                                ? EditorialColors.lime
                                                : EditorialColors.cream,
                                            borderRadius: BorderRadius.circular(10),
                                            border: Border.all(
                                              color: EditorialColors.border(0.10),
                                            ),
                                          ),
                                          alignment: Alignment.center,
                                          child: Text(
                                            '$rank',
                                            style: EditorialText.serif(
                                              size: 15,
                                              weight: FontWeight.w700,
                                              color: EditorialColors.forest,
                                            ),
                                          ),
                                        ),
                                        const SizedBox(width: 12),
                                        Expanded(
                                          child: Column(
                                            crossAxisAlignment: CrossAxisAlignment.start,
                                            children: [
                                              Text(
                                                name,
                                                maxLines: 1,
                                                overflow: TextOverflow.ellipsis,
                                                style: EditorialText.sans(
                                                  size: 14.5,
                                                  weight: FontWeight.w700,
                                                ),
                                              ),
                                              const SizedBox(height: 2),
                                              Text(
                                                'Thru $thru${e['handicap'] != null ? ' • HCP ${e['handicap']}' : ''}',
                                                style: EditorialText.sans(
                                                  size: 12,
                                                  color: EditorialColors.forest.withOpacity(0.58),
                                                ),
                                              ),
                                            ],
                                          ),
                                        ),
                                        Column(
                                          crossAxisAlignment: CrossAxisAlignment.end,
                                          children: [
                                            Text(
                                              toPar,
                                              style: EditorialText.serif(
                                                size: 17,
                                                weight: FontWeight.w700,
                                                color: _toParColor(toPar),
                                              ),
                                            ),
                                            Text(
                                              scoreVal,
                                              style: EditorialText.sans(
                                                size: 11.5,
                                                weight: FontWeight.w600,
                                                color: EditorialColors.forest.withOpacity(0.60),
                                              ),
                                            ),
                                          ],
                                        ),
                                        const SizedBox(width: 6),
                                        Icon(
                                          Icons.chevron_right_rounded,
                                          size: 20,
                                          color: EditorialColors.forest.withOpacity(0.35),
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
      ),
    );
  }
}
