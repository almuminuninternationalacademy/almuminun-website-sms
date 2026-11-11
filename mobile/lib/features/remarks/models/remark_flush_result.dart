class RemarkFlushResult {
  final int totalAttempted;
  final int syncedCount;
  final int failedCount;
  final int rejectedCount;
  final String? errorMessage;

  const RemarkFlushResult({
    required this.totalAttempted,
    required this.syncedCount,
    required this.failedCount,
    this.rejectedCount = 0,
    this.errorMessage,
  });

  bool get isSuccess =>
      errorMessage == null && failedCount == 0 && rejectedCount == 0;
}

