import 'dart:async';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../data/offline_score_queue.dart';
import '../data/score_model.dart';
import '../data/scoring_repository.dart';

final groupScoresProvider = FutureProvider.family<List<Score>, String>((ref, groupId) async {
  final repository = ref.watch(scoringRepositoryProvider);
  return repository.getGroupScores(groupId);
});

/// Tracks how many scores are currently queued locally awaiting network sync.
final pendingOfflineCountProvider = StateProvider<int>((ref) => 0);

final scoringNotifierProvider = StateNotifierProvider<ScoringNotifier, AsyncValue<void>>((ref) {
  final repository = ref.watch(scoringRepositoryProvider);
  final offlineQueue = ref.watch(offlineScoreQueueProvider);
  return ScoringNotifier(repository, offlineQueue, ref);
});

class ScoringNotifier extends StateNotifier<AsyncValue<void>> {
  final ScoringRepository _repository;
  final OfflineScoreQueue _offlineQueue;
  final Ref _ref;
  Timer? _retryTimer;

  ScoringNotifier(this._repository, this._offlineQueue, this._ref)
      : super(const AsyncValue.data(null)) {
    _initPendingCount();
  }

  Future<void> _initPendingCount() async {
    try {
      final count = await _offlineQueue.pendingCount();
      _ref.read(pendingOfflineCountProvider.notifier).state = count;
      if (count > 0) {
        _scheduleAutoSync();
      }
    } catch (_) {
      // Hive may not be initialized in isolated test environments
    }
  }

  bool _isNetworkError(Object error) {
    if (error is DioException) {
      return error.type == DioExceptionType.connectionError ||
          error.type == DioExceptionType.connectionTimeout ||
          error.type == DioExceptionType.receiveTimeout ||
          error.type == DioExceptionType.sendTimeout ||
          error.response == null;
    }
    return false;
  }

  void _scheduleAutoSync() {
    _retryTimer?.cancel();
    _retryTimer = Timer.periodic(const Duration(seconds: 20), (_) async {
      await syncPendingScores();
    });
  }

  /// Submits a hole score online; if the golfer is in a cellular dead-zone,
  /// transparently persists it into the offline Hive queue with an idempotency key.
  Future<bool> submitScore(Score score) async {
    state = const AsyncValue.loading();
    try {
      await _repository.upsertScore(score);
      state = const AsyncValue.data(null);
      if (score.groupId != null) {
        _ref.invalidate(groupScoresProvider(score.groupId!));
      }
      // Piggyback flush of any previously queued offline scores now that we are online
      if (_ref.read(pendingOfflineCountProvider) > 0) {
        unawaited(syncPendingScores());
      }
      return true;
    } catch (e, st) {
      if (_isNetworkError(e)) {
        await _offlineQueue.enqueue(score);
        final count = await _offlineQueue.pendingCount();
        _ref.read(pendingOfflineCountProvider.notifier).state = count;
        _scheduleAutoSync();
        state = const AsyncValue.data(null);
        return false; // Saved offline
      }
      state = AsyncValue.error(e, st);
      return false;
    }
  }

  Future<FlushResult> syncPendingScores() async {
    final result = await _offlineQueue.flush((score, idempotencyKey) async {
      await _repository.upsertScore(score, idempotencyKey: idempotencyKey);
      if (score.groupId != null) {
        _ref.invalidate(groupScoresProvider(score.groupId!));
      }
    });
    _ref.read(pendingOfflineCountProvider.notifier).state = result.remainingCount;
    if (result.remainingCount == 0) {
      _retryTimer?.cancel();
      _retryTimer = null;
    }
    return result;
  }

  Future<void> confirmScore(String scoreId, String groupId) async {
    state = const AsyncValue.loading();
    try {
      await _repository.confirmScore(scoreId);
      state = const AsyncValue.data(null);
      _ref.invalidate(groupScoresProvider(groupId));
    } catch (e, st) {
      state = AsyncValue.error(e, st);
    }
  }

  @override
  void dispose() {
    _retryTimer?.cancel();
    super.dispose();
  }
}
