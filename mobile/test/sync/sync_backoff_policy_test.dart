import 'package:flutter_test/flutter_test.dart';
import 'package:almuminun_mobile/core/sync/sync_backoff_policy.dart';

void main() {
  group('SyncBackoffPolicy', () {
    test('backoff duration scales as specified: 0s, 30s, 2m, 10m cap', () {
      expect(SyncBackoffPolicy.getBackoffDuration(0), Duration.zero);
      expect(SyncBackoffPolicy.getBackoffDuration(-1), Duration.zero);
      expect(SyncBackoffPolicy.getBackoffDuration(1), const Duration(seconds: 30));
      expect(SyncBackoffPolicy.getBackoffDuration(2), const Duration(minutes: 2));
      expect(SyncBackoffPolicy.getBackoffDuration(3), const Duration(minutes: 10));
      expect(SyncBackoffPolicy.getBackoffDuration(5), const Duration(minutes: 10));
      expect(SyncBackoffPolicy.getBackoffDuration(100), const Duration(minutes: 10));
    });

    test('manual attempt always attempts regardless of retry count or last attempt', () {
      final now = DateTime(2026, 11, 9, 10, 0, 0);
      final lastAttempt = DateTime(2026, 11, 9, 9, 59, 59); // 1 second ago

      expect(
        SyncBackoffPolicy.shouldAttempt(
          retryCount: 5,
          lastAttemptAt: lastAttempt,
          isManual: true,
          now: now,
        ),
        isTrue,
      );
    });

    test('automatic attempt respects backoff duration for each retry attempt', () {
      final base = DateTime(2026, 11, 9, 10, 0, 0);

      // Attempt 1: 30 seconds backoff
      expect(
        SyncBackoffPolicy.shouldAttempt(
          retryCount: 1,
          lastAttemptAt: base,
          isManual: false,
          now: base.add(const Duration(seconds: 15)),
        ),
        isFalse,
      );
      expect(
        SyncBackoffPolicy.shouldAttempt(
          retryCount: 1,
          lastAttemptAt: base,
          isManual: false,
          now: base.add(const Duration(seconds: 30)),
        ),
        isTrue,
      );

      // Attempt 2: 2 minutes backoff
      expect(
        SyncBackoffPolicy.shouldAttempt(
          retryCount: 2,
          lastAttemptAt: base,
          isManual: false,
          now: base.add(const Duration(seconds: 90)),
        ),
        isFalse,
      );
      expect(
        SyncBackoffPolicy.shouldAttempt(
          retryCount: 2,
          lastAttemptAt: base,
          isManual: false,
          now: base.add(const Duration(minutes: 2)),
        ),
        isTrue,
      );

      // Attempt 3: 10 minutes cap
      expect(
        SyncBackoffPolicy.shouldAttempt(
          retryCount: 3,
          lastAttemptAt: base,
          isManual: false,
          now: base.add(const Duration(minutes: 5)),
        ),
        isFalse,
      );
      expect(
        SyncBackoffPolicy.shouldAttempt(
          retryCount: 3,
          lastAttemptAt: base,
          isManual: false,
          now: base.add(const Duration(minutes: 10)),
        ),
        isTrue,
      );
    });

    test('detects term-locked or published errors accurately', () {
      expect(
        SyncBackoffPolicy.isTermLockedError('PostgrestException: Cannot submit scores: this class term is already published.'),
        isTrue,
      );
      expect(
        SyncBackoffPolicy.isTermLockedError('PostgresError: violates row-level security policy for table "attendance"'),
        isTrue,
      );
      expect(
        SyncBackoffPolicy.isTermLockedError('Term is locked for editing'),
        isTrue,
      );
      expect(
        SyncBackoffPolicy.isTermLockedError('SocketException: Failed host lookup: supabase.co'),
        isFalse,
      );
      expect(
        SyncBackoffPolicy.isTermLockedError(null),
        isFalse,
      );
    });

    test('formats friendly terminal message for locked records', () {
      final msg = SyncBackoffPolicy.getTerminalLockedMessage('attendance record');
      expect(msg, contains('This term was published before your device could sync'));
      expect(msg, contains('attendance record'));
    });
  });
}
