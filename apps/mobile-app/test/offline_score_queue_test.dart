import 'package:flutter_test/flutter_test.dart';
import 'package:openclubos_mobile/features/scoring/data/offline_score_queue.dart';
import 'package:openclubos_mobile/features/scoring/data/score_model.dart';

void main() {
  group('OfflineScoreQueue', () {
    late InMemoryOfflineQueueStorage storage;
    late OfflineScoreQueue queue;

    setUp(() {
      storage = InMemoryOfflineQueueStorage();
      queue = OfflineScoreQueue(storage);
    });

    test('enqueues scores and deduplicates edits for the same hole/player/group', () async {
      final first = Score(
        id: 'local-1',
        strokes: 5,
        holeId: 'hole-7',
        userId: 'player-1',
        groupId: 'group-1',
        status: 'DRAFT',
      );
      final corrected = Score(
        id: 'local-1',
        strokes: 4,
        holeId: 'hole-7',
        userId: 'player-1',
        groupId: 'group-1',
        status: 'DRAFT',
      );

      await queue.enqueue(first, now: DateTime.utc(2026, 11, 28, 9, 0));
      await queue.enqueue(corrected, now: DateTime.utc(2026, 11, 28, 9, 1));

      final pending = await queue.getPending();
      expect(pending.length, 1);
      expect(pending.first.score.strokes, 4);
      expect(pending.first.idempotencyKey, contains('offline_group-1_hole-7_player-1_4_'));
    });

    test('flushes queued scores in FIFO order with idempotency keys', () async {
      await queue.enqueue(
        Score(id: '1', strokes: 4, holeId: 'h-1', userId: 'u-1', groupId: 'g-1', status: 'DRAFT'),
        now: DateTime.utc(2026, 11, 28, 9, 0),
      );
      await queue.enqueue(
        Score(id: '2', strokes: 3, holeId: 'h-2', userId: 'u-1', groupId: 'g-1', status: 'DRAFT'),
        now: DateTime.utc(2026, 11, 28, 9, 5),
      );

      final sent = <String>[];
      final res = await queue.flush((score, key) async {
        sent.add('${score.holeId}:${score.strokes}:$key');
      });

      expect(res.syncedCount, 2);
      expect(res.remainingCount, 0);
      expect(sent.length, 2);
      expect(sent[0], startsWith('h-1:4:offline_'));
      expect(sent[1], startsWith('h-2:3:offline_'));
    });

    test('retains unsynced scores when network drops mid-flush and recovers on retry', () async {
      await queue.enqueue(
        Score(id: '1', strokes: 4, holeId: 'h-1', userId: 'u-1', groupId: 'g-1', status: 'DRAFT'),
        now: DateTime.utc(2026, 11, 28, 9, 0),
      );
      await queue.enqueue(
        Score(id: '2', strokes: 5, holeId: 'h-2', userId: 'u-1', groupId: 'g-1', status: 'DRAFT'),
        now: DateTime.utc(2026, 11, 28, 9, 5),
      );

      var attempt = 0;
      final firstFlush = await queue.flush((score, key) async {
        attempt++;
        if (attempt == 2) throw Exception('SocketException: Network unreachable');
      });

      expect(firstFlush.syncedCount, 1);
      expect(firstFlush.remainingCount, 1);

      final secondFlush = await queue.flush((score, key) async {
        expect(score.holeId, 'h-2');
      });

      expect(secondFlush.syncedCount, 1);
      expect(secondFlush.remainingCount, 0);
    });
  });
}
