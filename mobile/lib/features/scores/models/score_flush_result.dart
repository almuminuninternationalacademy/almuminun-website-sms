class ScoreFlushResult {
  final int totalAttempted;
  final int syncedCount;
  final int failedCount;
  final int rejectedCount;
  final List<String> submittedAssignmentIds;
  final String? errorMessage;

  const ScoreFlushResult({
    required this.totalAttempted,
    required this.syncedCount,
    required this.failedCount,
    this.rejectedCount = 0,
    this.submittedAssignmentIds = const [],
    this.errorMessage,
  });

  bool get isSuccess =>
      failedCount == 0 && rejectedCount == 0 && errorMessage == null;

  ScoreFlushResult copyWith({
    int? totalAttempted,
    int? syncedCount,
    int? failedCount,
    int? rejectedCount,
    List<String>? submittedAssignmentIds,
    String? errorMessage,
  }) {
    return ScoreFlushResult(
      totalAttempted: totalAttempted ?? this.totalAttempted,
      syncedCount: syncedCount ?? this.syncedCount,
      failedCount: failedCount ?? this.failedCount,
      rejectedCount: rejectedCount ?? this.rejectedCount,
      submittedAssignmentIds:
          submittedAssignmentIds ?? this.submittedAssignmentIds,
      errorMessage: errorMessage ?? this.errorMessage,
    );
  }
}

class ScoreSubmissionResult {
  final bool isSubmitted;
  final bool isQueuedOffline;
  final bool isRejectedLocked;
  final String? errorMessage;
  final List<String> missingStudents;

  const ScoreSubmissionResult({
    required this.isSubmitted,
    this.isQueuedOffline = false,
    this.isRejectedLocked = false,
    this.errorMessage,
    this.missingStudents = const [],
  });

  bool get isSuccess => (isSubmitted || isQueuedOffline) && errorMessage == null;
  bool get isIncomplete => missingStudents.isNotEmpty;

  factory ScoreSubmissionResult.success() => const ScoreSubmissionResult(
        isSubmitted: true,
        isQueuedOffline: false,
      );

  factory ScoreSubmissionResult.queuedOffline() => const ScoreSubmissionResult(
        isSubmitted: true,
        isQueuedOffline: true,
      );

  factory ScoreSubmissionResult.incomplete({
    required List<String> missingStudents,
  }) =>
      ScoreSubmissionResult(
        isSubmitted: false,
        errorMessage:
            'Cannot submit scores. All enrolled students must have complete scores (CA1, CA2, Exam).',
        missingStudents: missingStudents,
      );

  factory ScoreSubmissionResult.failure(String error) => ScoreSubmissionResult(
        isSubmitted: false,
        errorMessage: error,
      );
}
