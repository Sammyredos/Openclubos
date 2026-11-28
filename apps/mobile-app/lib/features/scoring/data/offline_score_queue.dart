import 'dart:convert';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:hive_flutter/hive_flutter.dart';
import 'score_model.dart';

/// Represents a hole score saved locally while the device is offline or on poor signal.
class QueuedScoreEntry {
  final String slotKey; // Deterministic per (groupId, holeId, userId)
  final String idempotencyKey;
  final Score score;
  final DateTime queuedAt;

  QueuedScoreEntry({
    required this.slotKey,
    required this.idempotencyKey,
    required this.score,
    required this.queuedAt,
  });

  Map<String, dynamic> toStorageJson() => {
        'slotKey': slotKey,
        'idempotencyKey': idempotencyKey,
        'queuedAt': queuedAt.toIso8601String(),
        'score': {
          'id': score.id,
          'strokes': score.strokes,
          'putts': score.putts,
          'points': score.points,
          'holeId': score.holeId,
          'userId': score.userId,
          'groupId': score.groupId,
          'status': score.status,
          'markerId': score.markerId,
        },
      };

  factory QueuedScoreEntry.fromStorageJson(Map<String, dynamic> json) {
    final s = Map<String, dynamic>.from(json['score'] as Map);
    return QueuedScoreEntry(
      slotKey: json['slotKey'] as String,
      idempotencyKey: json['idempotencyKey'] as String,
      queuedAt: DateTime.parse(json['queuedAt'] as String),
      score: Score(
        id: (s['id'] as String?) ?? '',
        strokes: (s['strokes'] as num).toInt(),
        putts: (s['putts'] as num?)?.toInt(),
        points: (s['points'] as num?)?.toInt(),
        holeId: s['holeId'] as String,
        userId: s['userId'] as String,
        groupId: s['groupId'] as String?,
        status: (s['status'] as String?) ?? 'DRAFT',
        markerId: s['markerId'] as String?,
      ),
    );
  }
}

/// Abstract key-value storage so OfflineScoreQueue can use Hive in production
/// and an in-memory map in unit tests without platform channels.
abstract class OfflineQueueStorage {
  Future<Map<String, String>> readAll();
  Future<void> put(String key, String value);
  Future<void> delete(String key);
}

class HiveOfflineQueueStorage implements OfflineQueueStorage {
  static const String _boxName = 'pending_scores_queue';

  Future<Box<String>> _openBox() async {
    if (Hive.isBoxOpen(_boxName)) {
      return Hive.box<String>(_boxName);
    }
    return Hive.openBox<String>(_boxName);
  }

  @override
  Future<Map<String, String>> readAll() async {
    final box = await _openBox();
    final result = <String, String>{};
    for (final key in box.keys) {
      final val = box.get(key);
      if (val != null) {
        result[key.toString()] = val;
      }
    }
    return result;
  }

  @override
  Future<void> put(String key, String value) async {
    final box = await _openBox();
    await box.put(key, value);
  }

  @override
  Future<void> delete(String key) async {
    final box = await _openBox();
    await box.delete(key);
  }
}

class InMemoryOfflineQueueStorage implements OfflineQueueStorage {
  final Map<String, String> _store = {};

  @override
  Future<Map<String, String>> readAll() async => Map<String, String>.from(_store);

  @override
  Future<void> put(String key, String value) async {
    _store[key] = value;
  }

  @override
  Future<void> delete(String key) async {
    _store.remove(key);
  }
}

class FlushResult {
  final int syncedCount;
  final int remainingCount;

  const FlushResult({required this.syncedCount, required this.remainingCount});
}

/// Persistent, idempotent offline-first queue for hole-by-hole golf scoring.
class OfflineScoreQueue {
  final OfflineQueueStorage _storage;

  OfflineScoreQueue(this._storage);

  static String buildSlotKey(Score score) =>
      '${score.groupId ?? 'nogroup'}:${score.holeId}:${score.userId}';

  static String buildIdempotencyKey(Score score, DateTime timestamp) =>
      'offline_${score.groupId ?? 'nogroup'}_${score.holeId}_${score.userId}_${score.strokes}_${timestamp.millisecondsSinceEpoch}';

  /// Enqueues (or updates) a score for a specific (groupId, holeId, userId) slot.
  Future<QueuedScoreEntry> enqueue(Score score, {DateTime? now}) async {
    final ts = now ?? DateTime.now().toUtc();
    final slotKey = buildSlotKey(score);
    final entry = QueuedScoreEntry(
      slotKey: slotKey,
      idempotencyKey: buildIdempotencyKey(score, ts),
      score: score,
      queuedAt: ts,
    );
    await _storage.put(slotKey, jsonEncode(entry.toStorageJson()));
    return entry;
  }

  Future<List<QueuedScoreEntry>> getPending() async {
    final raw = await _storage.readAll();
    final entries = <QueuedScoreEntry>[];
    for (final value in raw.values) {
      try {
        entries.add(
          QueuedScoreEntry.fromStorageJson(
            jsonDecode(value) as Map<String, dynamic>,
          ),
        );
      } catch (_) {
        // Ignore corrupted entry rather than blocking all other queued scores
      }
    }
    entries.sort((a, b) => a.queuedAt.compareTo(b.queuedAt));
    return entries;
  }

  Future<int> pendingCount() async {
    final raw = await _storage.readAll();
    return raw.length;
  }

  /// Attempts to flush all queued scores in FIFO order using the provided sender.
  /// Stops on first network failure while preserving unsynced items for retry.
  Future<FlushResult> flush(
    Future<void> Function(Score score, String idempotencyKey) sender,
  ) async {
    final pending = await getPending();
    var synced = 0;

    for (final entry in pending) {
      try {
        await sender(entry.score, entry.idempotencyKey);
        await _storage.delete(entry.slotKey);
        synced++;
      } catch (_) {
        // Preserve this and remaining entries until connectivity returns
        break;
      }
    }

    final remaining = await pendingCount();
    return FlushResult(syncedCount: synced, remainingCount: remaining);
  }
}

final offlineScoreQueueProvider = Provider<OfflineScoreQueue>((ref) {
  return OfflineScoreQueue(HiveOfflineQueueStorage());
});
