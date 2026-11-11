/// Holds item counts for a single write queue.
class QueueItemCount {
  final int pending;
  final int failed;
  final int rejected;

  const QueueItemCount({
    this.pending = 0,
    this.failed = 0,
    this.rejected = 0,
  });

  int get totalOutstanding => pending + failed + rejected;
  int get retryableCount => pending + failed;
  bool get hasOutstanding => totalOutstanding > 0;
  bool get hasRejections => rejected > 0;
}

/// Consolidated snapshot of all local-first write queues across the app:
/// Attendance, Term Remarks, and Subject Scores.
class CrossQueueSyncStatus {
  final QueueItemCount attendance;
  final QueueItemCount remarks;
  final QueueItemCount scores;

  const CrossQueueSyncStatus({
    this.attendance = const QueueItemCount(),
    this.remarks = const QueueItemCount(),
    this.scores = const QueueItemCount(),
  });

  int get totalPending =>
      attendance.pending + remarks.pending + scores.pending;

  int get totalFailed =>
      attendance.failed + remarks.failed + scores.failed;

  int get totalRejected =>
      attendance.rejected + remarks.rejected + scores.rejected;

  int get totalOutstanding =>
      attendance.totalOutstanding +
      remarks.totalOutstanding +
      scores.totalOutstanding;

  int get totalRetryable =>
      attendance.retryableCount +
      remarks.retryableCount +
      scores.retryableCount;

  bool get hasOutstanding => totalOutstanding > 0;
  bool get hasRetryable => totalRetryable > 0;
  bool get hasRejections => totalRejected > 0;
}

/// Aggregate result returned after executing a manual or automatic "Sync Everything" cycle.
class GlobalSyncResult {
  final bool isSuccess;
  final int totalAttempted;
  final int syncedCount;
  final int failedCount;
  final int rejectedCount;
  final String? errorMessage;
  final DateTime syncedAt;

  const GlobalSyncResult({
    required this.isSuccess,
    this.totalAttempted = 0,
    this.syncedCount = 0,
    this.failedCount = 0,
    this.rejectedCount = 0,
    this.errorMessage,
    required this.syncedAt,
  });

  factory GlobalSyncResult.empty() {
    return GlobalSyncResult(
      isSuccess: true,
      syncedAt: DateTime.now(),
    );
  }
}

