import 'package:almuminun_mobile/features/scores/models/score_flush_result.dart';
import 'package:almuminun_mobile/features/scores/models/subject_score_record.dart';
import 'package:almuminun_mobile/features/scores/repositories/scores_repository.dart';
import 'package:almuminun_mobile/features/scores/utils/score_grade_evaluator.dart';

class FakeScoresRepository implements ScoresRepository {
  final Map<String, SubjectScoreRecord> scoreStorage = {};
  final Set<String> pendingSubmissions = {};
  final Set<String> submittedAssignments = {};

  int flushCallCount = 0;
  int submitCallCount = 0;
  bool shouldFailFlush = false;
  bool shouldFailSubmit = false;
  String? flushErrorMessage;
  String? submitErrorMessage;

  /// Function to mock completeness check if needed
  List<String> Function(String assignmentId)? incompleteStudentsMock;

  @override
  SubjectScoreRecord? getScoreForStudent(
    String studentId,
    String sectionSubjectId,
    String termId,
  ) {
    final key = '$studentId-$sectionSubjectId-$termId';
    return scoreStorage[key];
  }

  @override
  List<SubjectScoreRecord> getScoresForAssignment(
    String sectionSubjectId,
    String termId,
  ) {
    return scoreStorage.values
        .where((s) => s.sectionSubjectId == sectionSubjectId && s.termId == termId)
        .toList();
  }

  @override
  Future<void> saveDraftScore({
    required String studentId,
    required String sectionSubjectId,
    required String termId,
    required String classId,
    required String assignmentId,
    double? ca1,
    double? ca2,
    double? exam,
    String? remark,
  }) async {
    final key = '$studentId-$sectionSubjectId-$termId';
    scoreStorage[key] = SubjectScoreRecord.create(
      studentId: studentId,
      sectionSubjectId: sectionSubjectId,
      termId: termId,
      classId: classId,
      assignmentId: assignmentId,
      ca1: ScoreGradeEvaluator.clampCa(ca1),
      ca2: ScoreGradeEvaluator.clampCa(ca2),
      exam: ScoreGradeEvaluator.clampExam(exam),
      remark: remark,
      syncStatus: ScoreSyncStatus.pending,
      updatedAt: DateTime.now(),
    );
  }

  @override
  List<SubjectScoreRecord> getPendingOrFailedScores() {
    return scoreStorage.values
        .where((s) =>
            s.syncStatus == ScoreSyncStatus.pending ||
            s.syncStatus == ScoreSyncStatus.failed)
        .toList();
  }

  @override
  List<SubjectScoreRecord> getRejectedScores() {
    return scoreStorage.values
        .where((s) => s.syncStatus == ScoreSyncStatus.rejectedLocked)
        .toList();
  }

  @override
  bool isAssignmentPendingSubmission(String assignmentId) {
    return pendingSubmissions.contains(assignmentId);
  }

  @override
  bool isAssignmentSubmitted(String assignmentId) {
    return submittedAssignments.contains(assignmentId);
  }

  @override
  List<String> getPendingSubmissionAssignmentIds() {
    return pendingSubmissions.toList();
  }

  @override
  Future<ScoreSubmissionResult> submitAssignmentScores({
    required String assignmentId,
    required String teacherId,
    required bool isOnline,
  }) async {
    submitCallCount++;

    if (incompleteStudentsMock != null) {
      final missing = incompleteStudentsMock!(assignmentId);
      if (missing.isNotEmpty) {
        return ScoreSubmissionResult.incomplete(missingStudents: missing);
      }
    }

    if (shouldFailSubmit) {
      return ScoreSubmissionResult.failure(
        submitErrorMessage ?? 'Supabase RPC error submitting scores.',
      );
    }

    if (isOnline) {
      submittedAssignments.add(assignmentId);
      pendingSubmissions.remove(assignmentId);

      // Mark scores synced
      for (final s in scoreStorage.values.where((s) => s.assignmentId == assignmentId)) {
        scoreStorage[s.id] = s.copyWith(
          syncStatus: ScoreSyncStatus.synced,
          syncError: null,
        );
      }
      return ScoreSubmissionResult.success();
    }

    // Offline path
    pendingSubmissions.add(assignmentId);
    submittedAssignments.add(assignmentId);
    return ScoreSubmissionResult.queuedOffline();
  }

  @override
  Future<ScoreFlushResult> flushPendingScores({
    required String teacherId,
    bool isManual = false,
    DateTime? now,
  }) async {
    flushCallCount++;
    final pending = getPendingOrFailedScores();

    if (shouldFailFlush) {
      final error = flushErrorMessage ?? 'Network error flushing scores.';
      for (final s in pending) {
        scoreStorage[s.id] = s.copyWith(
          syncStatus: ScoreSyncStatus.failed,
          syncError: error,
        );
      }
      return ScoreFlushResult(
        totalAttempted: pending.length,
        syncedCount: 0,
        failedCount: pending.length,
        errorMessage: error,
      );
    }

    for (final s in pending) {
      scoreStorage[s.id] = s.copyWith(
        syncStatus: ScoreSyncStatus.synced,
        syncError: null,
      );
    }

    final successfullySubmitted = <String>[];
    for (final aId in pendingSubmissions.toList()) {
      submittedAssignments.add(aId);
      pendingSubmissions.remove(aId);
      successfullySubmitted.add(aId);
    }

    return ScoreFlushResult(
      totalAttempted: pending.length,
      syncedCount: pending.length,
      failedCount: 0,
      submittedAssignmentIds: successfullySubmitted,
    );
  }
}
