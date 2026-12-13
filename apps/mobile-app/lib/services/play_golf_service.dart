import 'package:flutter/foundation.dart';
import 'package:hive_flutter/hive_flutter.dart';
import '../core/api/api_client.dart';

class PlayGolfCourse {
  final String id;
  final String name;
  final String location;
  final String? city;
  final String? state;
  final String? country;
  final int par;
  final int holesCount;
  final double? courseRating;
  final int? slopeRating;
  final String? clubLogo;
  final bool isFeatured;

  PlayGolfCourse({
    required this.id,
    required this.name,
    required this.location,
    this.city,
    this.state,
    this.country,
    required this.par,
    required this.holesCount,
    this.courseRating,
    this.slopeRating,
    this.clubLogo,
    this.isFeatured = false,
  });

  factory PlayGolfCourse.fromJson(Map<String, dynamic> j) => PlayGolfCourse(
        id: (j['id'] ?? '').toString(),
        name: (j['name'] ?? '').toString(),
        location: (j['location'] ?? '').toString(),
        city: j['city']?.toString(),
        state: j['state']?.toString(),
        country: j['country']?.toString(),
        par: (j['par'] is num) ? (j['par'] as num).toInt() : 72,
        holesCount: (j['holesCount'] is num) ? (j['holesCount'] as num).toInt() : 18,
        courseRating: (j['courseRating'] is num) ? (j['courseRating'] as num).toDouble() : null,
        slopeRating: (j['slopeRating'] is num) ? (j['slopeRating'] as num).toInt() : null,
        clubLogo: (j['clubLogo'] ?? j['coverImage'])?.toString(),
        isFeatured: j['isFeatured'] == true,
      );
}

class PlayGolfSessionsSnapshot {
  final List<Map<String, dynamic>> rounds;
  final List<Map<String, dynamic>> minis;
  final DateTime fetchedAt;

  PlayGolfSessionsSnapshot({
    required this.rounds,
    required this.minis,
    required this.fetchedAt,
  });
}

/// Shared Play Golf API service + SWR session store + Hive offline score queue.
/// All endpoints verified 1-to-1 against `apps/backend/src/modules/play-golf/play-golf.controller.ts`.
class PlayGolfService extends ChangeNotifier {
  static final PlayGolfService instance = PlayGolfService._();
  PlayGolfService._();

  final ApiClient _api = ApiClient();

  List<PlayGolfCourse>? _cachedCourses;
  DateTime? _coursesCachedAt;

  PlayGolfSessionsSnapshot? _sessions;
  PlayGolfSessionsSnapshot? get sessions => _sessions;

  List<PlayGolfCourse> get cachedCourses => _cachedCourses ?? const [];

  static const _offlineBoxName = 'play_golf_offline_scores';

  Future<List<PlayGolfCourse>> listCourses({bool force = false}) async {
    if (!force &&
        _cachedCourses != null &&
        _coursesCachedAt != null &&
        DateTime.now().difference(_coursesCachedAt!).inSeconds < 90) {
      return _cachedCourses!;
    }
    final res = await _api.dio.get('/play-golf/courses');
    final raw = res.data is List ? res.data : (res.data?['items'] ?? []);
    final list = (raw as List)
        .whereType<Map>()
        .map((e) => PlayGolfCourse.fromJson(Map<String, dynamic>.from(e)))
        .toList();
    _cachedCourses = list;
    _coursesCachedAt = DateTime.now();
    return list;
  }

  Future<PlayGolfSessionsSnapshot> fetchMySessions({bool force = false}) async {
    if (!force &&
        _sessions != null &&
        DateTime.now().difference(_sessions!.fetchedAt).inSeconds < 15) {
      return _sessions!;
    }
    await flushOfflineQueue();

    final results = await Future.wait([
      _api.dio.get('/play-golf/rounds/my'),
      _api.dio.get('/play-golf/mini-tournaments/my'),
    ]);

    final roundsRaw = results[0].data is List ? results[0].data as List : const [];
    final minisRaw = results[1].data is List ? results[1].data as List : const [];

    final rounds = roundsRaw.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
    final minis = minisRaw.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();

    _sessions = PlayGolfSessionsSnapshot(
      rounds: rounds,
      minis: minis,
      fetchedAt: DateTime.now(),
    );
    notifyListeners();
    return _sessions!;
  }

  Future<List<Map<String, dynamic>>> listFriendsPlayingNow() async {
    try {
      final res = await _api.dio.get('/play-golf/friends-playing');
      final raw = res.data is List ? res.data : (res.data?['friends'] ?? []);
      return (raw as List)
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
    } catch (_) {
      return [];
    }
  }

  // ── Normal Casual Rounds ──────────────────────────────────────────────────

  Future<Map<String, dynamic>> startRound({
    required String courseId,
    required String holesMode, // FULL_18 | FRONT_9 | BACK_9
    bool forfeitCurrent = false,
  }) async {
    final res = await _api.dio.post('/play-golf/rounds', data: {
      'courseId': courseId,
      'holesMode': holesMode,
      'forfeitCurrent': forfeitCurrent,
    });
    final data = Map<String, dynamic>.from(res.data as Map);
    await fetchMySessions(force: true);
    return data;
  }

  Future<Map<String, dynamic>> getRound(String id) async {
    final res = await _api.dio.get('/play-golf/rounds/$id');
    return Map<String, dynamic>.from(res.data as Map);
  }

  Future<Map<String, dynamic>?> saveRoundHoleScore(
    String roundId, {
    required int holeNumber,
    required int strokes,
  }) async {
    try {
      final res = await _api.dio.patch('/play-golf/rounds/$roundId/score', data: {
        'holeNumber': holeNumber,
        'strokes': strokes,
      });
      return Map<String, dynamic>.from(res.data as Map);
    } catch (_) {
      await _enqueueOfflineScore('round:$roundId:$holeNumber', {
        'type': 'round',
        'id': roundId,
        'holeNumber': holeNumber,
        'strokes': strokes,
        'updatedAt': DateTime.now().toIso8601String(),
      });
      return null;
    }
  }

  Future<Map<String, dynamic>> finishRound(String roundId) async {
    final res = await _api.dio.patch('/play-golf/rounds/$roundId/complete');
    await fetchMySessions(force: true);
    return Map<String, dynamic>.from(res.data as Map);
  }

  Future<void> cancelRound(String roundId) async {
    await _api.dio.patch('/play-golf/rounds/$roundId/abandon');
    await fetchMySessions(force: true);
  }

  // ── Mini Tournaments ──────────────────────────────────────────────────────

  Future<Map<String, dynamic>> createMiniTournament({
    required String name,
    required String courseId,
    required String holesMode,
    required String format, // STROKE_PLAY | STABLEFORD
    required int maxPlayers,
    String? scheduledAtIso,
  }) async {
    final res = await _api.dio.post('/play-golf/mini-tournaments', data: {
      'name': name.trim(),
      'courseId': courseId,
      'holesMode': holesMode,
      'format': format,
      'maxPlayers': maxPlayers,
      if (scheduledAtIso != null) 'scheduledAt': scheduledAtIso,
    });
    final data = Map<String, dynamic>.from(res.data as Map);
    await fetchMySessions(force: true);
    return data;
  }

  Future<Map<String, dynamic>> updateMiniTournament(
    String id, {
    String? name,
    int? maxPlayers,
    String? format,
    String? holesMode,
    String? scheduledAtIso,
  }) async {
    final res = await _api.dio.patch('/play-golf/mini-tournaments/$id', data: {
      if (name != null && name.trim().isNotEmpty) 'name': name.trim(),
      if (maxPlayers != null) 'maxPlayers': maxPlayers,
      if (format != null) 'format': format,
      if (holesMode != null) 'holesMode': holesMode,
      if (scheduledAtIso != null) 'scheduledAt': scheduledAtIso,
    });
    final data = Map<String, dynamic>.from(res.data as Map);
    await fetchMySessions(force: true);
    return data;
  }

  Future<Map<String, dynamic>> lookupMiniByCode(String code) async {
    final clean = code.trim().toUpperCase();
    final res = await _api.dio.get('/play-golf/mini-tournaments/lookup/$clean');
    return Map<String, dynamic>.from(res.data as Map);
  }

  Future<Map<String, dynamic>> joinMiniByCode(
    String code, {
    bool forfeitCurrent = false,
  }) async {
    final res = await _api.dio.post('/play-golf/mini-tournaments/join', data: {
      'code': code.trim().toUpperCase(),
      'forfeitCurrent': forfeitCurrent,
    });
    final data = Map<String, dynamic>.from(res.data as Map);
    await fetchMySessions(force: true);
    return data;
  }

  Future<Map<String, dynamic>> getMiniTournament(String id) async {
    final res = await _api.dio.get('/play-golf/mini-tournaments/$id');
    return Map<String, dynamic>.from(res.data as Map);
  }

  Future<Map<String, dynamic>> startMiniTournament(
    String id, {
    bool forfeitCurrent = false,
  }) async {
    final res = await _api.dio.patch('/play-golf/mini-tournaments/$id/start', data: {
      'forfeitCurrent': forfeitCurrent,
    });
    final data = Map<String, dynamic>.from(res.data as Map);
    await fetchMySessions(force: true);
    return data;
  }

  Future<void> leaveMiniTournament(String id) async {
    await _api.dio.delete('/play-golf/mini-tournaments/$id/leave');
    await fetchMySessions(force: true);
  }

  /// Host cancels a mini tournament (`PATCH /play-golf/mini-tournaments/:id/cancel`).
  Future<void> cancelMiniTournament(String id) async {
    await _api.dio.patch('/play-golf/mini-tournaments/$id/cancel');
    await fetchMySessions(force: true);
  }

  Future<Map<String, dynamic>?> saveMiniHoleScore(
    String miniId, {
    required int holeNumber,
    required int strokes,
  }) async {
    try {
      final res = await _api.dio.patch('/play-golf/mini-tournaments/$miniId/score', data: {
        'holeNumber': holeNumber,
        'strokes': strokes,
      });
      return Map<String, dynamic>.from(res.data as Map);
    } catch (_) {
      await _enqueueOfflineScore('mini:$miniId:$holeNumber', {
        'type': 'mini',
        'id': miniId,
        'holeNumber': holeNumber,
        'strokes': strokes,
        'updatedAt': DateTime.now().toIso8601String(),
      });
      return null;
    }
  }

  Future<Map<String, dynamic>> finishMiniTournament(String id) async {
    final res = await _api.dio.patch('/play-golf/mini-tournaments/$id/complete');
    await fetchMySessions(force: true);
    return Map<String, dynamic>.from(res.data as Map);
  }

  // ── Offline Score Queue (Hive) ────────────────────────────────────────────

  Future<void> _enqueueOfflineScore(String key, Map<String, dynamic> payload) async {
    try {
      final box = await Hive.openBox(_offlineBoxName);
      await box.put(key, payload);
    } catch (_) {}
  }

  Future<int> flushOfflineQueue() async {
    int synced = 0;
    try {
      final box = await Hive.openBox(_offlineBoxName);
      final keys = box.keys.toList();
      for (final k in keys) {
        final raw = box.get(k);
        if (raw is! Map) continue;
        final item = Map<String, dynamic>.from(raw);
        final type = item['type']?.toString();
        final id = item['id']?.toString();
        final holeNumber = item['holeNumber'];
        final strokes = item['strokes'];
        if (id == null || holeNumber == null || strokes == null) {
          await box.delete(k);
          continue;
        }
        try {
          final body = {'holeNumber': holeNumber, 'strokes': strokes};
          if (type == 'round') {
            await _api.dio.patch('/play-golf/rounds/$id/score', data: body);
          } else if (type == 'mini') {
            await _api.dio.patch('/play-golf/mini-tournaments/$id/score', data: body);
          }
          await box.delete(k);
          synced++;
        } catch (_) {
          // Still offline; keep queued for next flush
        }
      }
    } catch (_) {}
    return synced;
  }
}
