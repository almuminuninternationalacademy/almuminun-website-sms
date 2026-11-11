import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:hive/hive.dart';
import '../../../core/database/hive_boxes.dart';
import '../../../core/providers/connectivity_provider.dart';
import '../../attendance/models/attendance_record.dart';
import '../../attendance/providers/attendance_provider.dart';
import '../../auth/providers/auth_notifier.dart';
import '../../auth/providers/auth_state.dart';
import '../../remarks/models/term_remark_record.dart';
import '../../remarks/providers/remarks_provider.dart';
import '../../scores/models/subject_score_record.dart';
import '../../scores/providers/scores_provider.dart';
import '../models/queue_sync_status.dart';

/// Provider computing real-time queue item counts across Attendance, Remarks, and Scores.
final crossQueueSyncStatusProvider = Provider<CrossQueueSyncStatus>((ref) {
  // 1. Attendance Queue Counts
  int attPending = 0;
  int attFailed = 0;
  int attRejected = 0;
  if (Hive.isBoxOpen(HiveBoxes.attendanceRecords)) {
    final box = Hive.box<AttendanceRecord>(HiveBoxes.attendanceRecords);
    for (final r in box.values) {
      if (r.syncStatus == AttendanceSyncStatus.pending) {
        attPending++;
      } else if (r.syncStatus == AttendanceSyncStatus.failed) {
        attFailed++;
      } else if (r.syncStatus == AttendanceSyncStatus.rejectedLocked) {
        attRejected++;
      }
    }
  }

  // 2. Remarks Queue Counts
  int remPending = 0;
  int remFailed = 0;
  int remRejected = 0;
  if (Hive.isBoxOpen(HiveBoxes.termRemarks)) {
    final box = Hive.box<TermRemarkRecord>(HiveBoxes.termRemarks);
    for (final r in box.values) {
      if (r.syncStatus == RemarkSyncStatus.pending) {
        remPending++;
      } else if (r.syncStatus == RemarkSyncStatus.failed) {
        remFailed++;
      } else if (r.syncStatus == RemarkSyncStatus.rejectedLocked) {
        remRejected++;
      }
    }
  }

  // 3. Scores Queue Counts (Score drafts + offline queued submissions)
  int scoPending = 0;
  int scoFailed = 0;
  int scoRejected = 0;
  if (Hive.isBoxOpen(HiveBoxes.subjectScores)) {
    final box = Hive.box<SubjectScoreRecord>(HiveBoxes.subjectScores);
    for (final s in box.values) {
      if (s.syncStatus == ScoreSyncStatus.pending) {
        scoPending++;
      } else if (s.syncStatus == ScoreSyncStatus.failed) {
        scoFailed++;
      } else if (s.syncStatus == ScoreSyncStatus.rejectedLocked) {
        scoRejected++;
      }
    }
  }
  if (Hive.isBoxOpen(HiveBoxes.pendingSubmissions)) {
    final pBox = Hive.box<String>(HiveBoxes.pendingSubmissions);
    scoPending += pBox.length;
  }

  return CrossQueueSyncStatus(
    attendance: QueueItemCount(
      pending: attPending,
      failed: attFailed,
      rejected: attRejected,
    ),
    remarks: QueueItemCount(
      pending: remPending,
      failed: remFailed,
      rejected: remRejected,
    ),
    scores: QueueItemCount(
      pending: scoPending,
      failed: scoFailed,
      rejected: scoRejected,
    ),
  );
});

/// Notifier executing manual global "Sync Everything" action across all write queues.
class GlobalSyncNotifier extends StateNotifier<AsyncValue<GlobalSyncResult?>> {
  final Ref _ref;

  GlobalSyncNotifier(this._ref) : super(const AsyncValue.data(null));

  /// Flushes all three write queues sequentially with manual override (isManual: true),
  /// bypassing any active backoff windows.
  Future<GlobalSyncResult> syncEverything() async {
    final isOnline = _ref.read(connectivityProvider).isOnline;
    if (!isOnline) {
      final offlineResult = GlobalSyncResult(
        isSuccess: false,
        errorMessage: 'Device is offline. Connect to the internet to sync.',
        syncedAt: DateTime.now(),
      );
      state = AsyncValue.data(offlineResult);
      return offlineResult;
    }

    final authState = _ref.read(authNotifierProvider);
    if (authState is! Authenticated) {
      final authErrorResult = GlobalSyncResult(
        isSuccess: false,
        errorMessage: 'User is not authenticated. Please log in.',
        syncedAt: DateTime.now(),
      );
      state = AsyncValue.data(authErrorResult);
      return authErrorResult;
    }

    final teacherId = authState.profile.id;
    state = const AsyncValue.loading();

    try {
      final attendanceRepo = _ref.read(attendanceRepositoryProvider);
      final remarksRepo = _ref.read(remarksRepositoryProvider);
      final scoresRepo = _ref.read(scoresRepositoryProvider);

      // Execute sequential flush with isManual: true
      final attRes = await attendanceRepo.flushPendingRecords(
        teacherId: teacherId,
        isManual: true,
      );
      final remRes = await remarksRepo.flushPendingRemarks(
        teacherId: teacherId,
        isManual: true,
      );
      final scoRes = await scoresRepo.flushPendingScores(
        teacherId: teacherId,
        isManual: true,
      );

      final totalAttempted =
          attRes.totalAttempted + remRes.totalAttempted + scoRes.totalAttempted;
      final syncedCount =
          attRes.syncedCount + remRes.syncedCount + scoRes.syncedCount;
      final failedCount =
          attRes.failedCount + remRes.failedCount + scoRes.failedCount;
      final rejectedCount =
          attRes.rejectedCount + remRes.rejectedCount + scoRes.rejectedCount;

      final errors = <String>[];
      if (attRes.errorMessage != null) errors.add('Attendance: ${attRes.errorMessage}');
      if (remRes.errorMessage != null) errors.add('Remarks: ${remRes.errorMessage}');
      if (scoRes.errorMessage != null) errors.add('Scores: ${scoRes.errorMessage}');

      final isSuccess = failedCount == 0 && rejectedCount == 0 && errors.isEmpty;

      final result = GlobalSyncResult(
        isSuccess: isSuccess,
        totalAttempted: totalAttempted,
        syncedCount: syncedCount,
        failedCount: failedCount,
        rejectedCount: rejectedCount,
        errorMessage: errors.isNotEmpty ? errors.join(' | ') : null,
        syncedAt: DateTime.now(),
      );

      // Invalidate relevant providers so UI reflects updated state
      _ref.invalidate(crossQueueSyncStatusProvider);
      _ref.invalidate(attendanceNotifierProvider);
      _ref.invalidate(remarksNotifierProvider);
      _ref.invalidate(scoresNotifierProvider);

      state = AsyncValue.data(result);
      return result;
    } catch (e, st) {
      final failResult = GlobalSyncResult(
        isSuccess: false,
        errorMessage: e.toString(),
        syncedAt: DateTime.now(),
      );
      state = AsyncValue.error(e, st);
      return failResult;
    }
  }
}

final globalSyncNotifierProvider =
    StateNotifierProvider<GlobalSyncNotifier, AsyncValue<GlobalSyncResult?>>(
  (ref) => GlobalSyncNotifier(ref),
);
