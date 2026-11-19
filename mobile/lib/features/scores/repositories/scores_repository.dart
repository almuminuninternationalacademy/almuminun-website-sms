import 'package:hive/hive.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../../../core/database/hive_boxes.dart';
import '../../../core/sync/sync_backoff_policy.dart';
import '../../academic/models/roster_student.dart';
import '../../academic/models/teacher_subject_assignment.dart';
import '../../enrollment/models/student_enrollment_record.dart';
import '../models/score_flush_result.dart';
import '../models/subject_score_record.dart';
import '../utils/score_grade_evaluator.dart';

abstract class ScoresRepository {
  SubjectScoreRecord? getScoreForStudent(
    String studentId,
    String sectionSubjectId,
    String termId,
  );

  List<SubjectScoreRecord> getScoresForAssignment(
    String sectionSubjectId,
    String termId,
  );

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
  });

  List<SubjectScoreRecord> getPendingOrFailedScores();

  List<SubjectScoreRecord> getRejectedScores();

  bool isAssignmentPendingSubmission(String assignmentId);

  bool isAssignmentSubmitted(String assignmentId);

  List<String> getPendingSubmissionAssignmentIds();

  Future<ScoreSubmissionResult> submitAssignmentScores({
    required String assignmentId,
    required String teacherId,
    required bool isOnline,
  });

  Future<ScoreFlushResult> flushPendingScores({
    required String teacherId,
    bool isManual = false,
    DateTime? now,
  });
}

class HiveScoresRepository implements ScoresRepository {
  final Box<SubjectScoreRecord> _scoresBox;
  final Box<TeacherSubjectAssignment> _assignmentsBox;
  final Box<RosterStudent> _rosterBox;
  final Box<StudentEnrollmentRecord> _enrollmentsBox;
  final Box<String> _pendingSubmissionsBox;
  final SupabaseClient? _supabase;
  final Future<void> Function(List<Map<String, dynamic>> payload)? _customUpsertScores;
  final Future<void> Function(String assignmentId)? _customSubmitRpc;

  HiveScoresRepository({
    Box<SubjectScoreRecord>? scoresBox,
    Box<TeacherSubjectAssignment>? assignmentsBox,
    Box<RosterStudent>? rosterBox,
    Box<StudentEnrollmentRecord>? enrollmentsBox,
    Box<String>? pendingSubmissionsBox,
    SupabaseClient? supabase,
    Future<void> Function(List<Map<String, dynamic>> payload)? customUpsertScores,
    Future<void> Function(String assignmentId)? customSubmitRpc,
  })  : _scoresBox = scoresBox ?? Hive.box<SubjectScoreRecord>(HiveBoxes.subjectScores),
        _assignmentsBox = assignmentsBox ??
            Hive.box<TeacherSubjectAssignment>(HiveBoxes.subjectAssignments),
        _rosterBox = rosterBox ?? Hive.box<RosterStudent>(HiveBoxes.rosterStudents),
        _enrollmentsBox = enrollmentsBox ??
            Hive.box<StudentEnrollmentRecord>(HiveBoxes.studentEnrollments),
        _pendingSubmissionsBox = pendingSubmissionsBox ??
            Hive.box<String>(HiveBoxes.pendingSubmissions),
        _supabase = supabase,
        _customUpsertScores = customUpsertScores,
        _customSubmitRpc = customSubmitRpc;

  @override
  SubjectScoreRecord? getScoreForStudent(
    String studentId,
    String sectionSubjectId,
    String termId,
  ) {
    final key = '$studentId-$sectionSubjectId-$termId';
    return _scoresBox.get(key);
  }

  @override
  List<SubjectScoreRecord> getScoresForAssignment(
    String sectionSubjectId,
    String termId,
  ) {
    return _scoresBox.values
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
    final clampedCa1 = ScoreGradeEvaluator.clampCa(ca1);
    final clampedCa2 = ScoreGradeEvaluator.clampCa(ca2);
    final clampedExam = ScoreGradeEvaluator.clampExam(exam);
    final computedTotal = ScoreGradeEvaluator.computeTotal(
      clampedCa1,
      clampedCa2,
      clampedExam,
    );
    final derivedRemark =
        ScoreGradeEvaluator.evaluateGrade(computedTotal)?.remark;

    final record = SubjectScoreRecord.create(
      studentId: studentId,
      sectionSubjectId: sectionSubjectId,
      termId: termId,
      classId: classId,
      assignmentId: assignmentId,
      ca1: clampedCa1,
      ca2: clampedCa2,
      exam: clampedExam,
      remark: derivedRemark,
      syncStatus: ScoreSyncStatus.pending,
      updatedAt: DateTime.now(),
    );

    await _scoresBox.put(record.id, record);
  }

  @override
  List<SubjectScoreRecord> getPendingOrFailedScores() {
    return _scoresBox.values
        .where((s) =>
            s.syncStatus == ScoreSyncStatus.pending ||
            s.syncStatus == ScoreSyncStatus.failed)
        .toList();
  }

  @override
  List<SubjectScoreRecord> getRejectedScores() {
    return _scoresBox.values
        .where((s) => s.syncStatus == ScoreSyncStatus.rejectedLocked)
        .toList();
  }

  @override
  bool isAssignmentPendingSubmission(String assignmentId) {
    return _pendingSubmissionsBox.containsKey(assignmentId);
  }

  @override
  bool isAssignmentSubmitted(String assignmentId) {
    return _assignmentsBox.get(assignmentId)?.isSubmitted ?? false;
  }

  @override
  List<String> getPendingSubmissionAssignmentIds() {
    return _pendingSubmissionsBox.values.toList();
  }

  /// Evaluates the completeness gate and submits scores either via RPC or queued offline.
  @override
  Future<ScoreSubmissionResult> submitAssignmentScores({
    required String assignmentId,
    required String teacherId,
    required bool isOnline,
  }) async {
    final assignment = _assignmentsBox.get(assignmentId);
    if (assignment == null) {
      return ScoreSubmissionResult.failure('Teacher subject assignment not found.');
    }

    if (assignment.isSubmitted) {
      return ScoreSubmissionResult.failure(
        'Scores for this assignment have already been submitted.',
      );
    }

    // 1. Completeness Gate: Identify enrolled students for this class and subject
    // If student_enrollments_box has data, enforce is_active == true.
    // Otherwise fallback to all roster students for the class.
    final classEnrollments = _enrollmentsBox.values
        .where((e) =>
            e.classId == assignment.classId &&
            e.sectionSubjectId == assignment.sectionSubjectId &&
            e.isActive)
        .toList();

    List<String> enrolledStudentIds;
    if (classEnrollments.isNotEmpty) {
      enrolledStudentIds = classEnrollments.map((e) => e.studentId).toList();
    } else {
      enrolledStudentIds = _rosterBox.values
          .where((s) => s.classId == assignment.classId)
          .map((s) => s.id)
          .toList();
    }

    final missingStudentNames = <String>[];
    for (final sId in enrolledStudentIds) {
      final key = '$sId-${assignment.sectionSubjectId}-${_getTermIdForAssignment(assignment)}';
      final score = _scoresBox.get(key);
      if (score == null || !score.isComplete) {
        final rosterStudent = _rosterBox.get(sId);
        final name = rosterStudent?.fullName ?? 'Student ID $sId';
        missingStudentNames.add(name);
      }
    }

    if (missingStudentNames.isNotEmpty) {
      return ScoreSubmissionResult.incomplete(
        missingStudents: missingStudentNames,
      );
    }

    // 2. Online Submission Path
    if (isOnline) {
      try {
        // First flush any pending scores for this assignment
        await _flushScoresForAssignment(assignment.sectionSubjectId, teacherId);

        // Call submit_subject_scores RPC
        if (_customSubmitRpc != null) {
          await _customSubmitRpc(assignmentId);
        } else {
          final client = _resolveSupabaseClient();
          if (client == null) {
            throw Exception('Supabase client is not initialized.');
          }
          await client.rpc(
            'submit_subject_scores',
            params: {'p_assignment_id': assignmentId},
          );
        }

        // Mark local assignment as submitted
        final updatedAssignment = assignment.copyWith(
          isSubmitted: true,
          submittedAt: DateTime.now().toIso8601String(),
        );
        await _assignmentsBox.put(assignmentId, updatedAssignment);

        // Mark local scores for this assignment as synced
        final scores = getScoresForAssignment(
          assignment.sectionSubjectId,
          _getTermIdForAssignment(assignment),
        );
        for (final score in scores) {
          await _scoresBox.put(
            score.id,
            score.copyWith(
              syncStatus: ScoreSyncStatus.synced,
              syncError: null,
              retryCount: 0,
              lastAttemptAt: null,
            ),
          );
        }

        // Clear from pending submissions if present
        await _pendingSubmissionsBox.delete(assignmentId);

        return ScoreSubmissionResult.success();
      } catch (e) {
        if (SyncBackoffPolicy.isTermLockedError(e)) {
          final friendlyMsg =
              SyncBackoffPolicy.getTerminalLockedMessage('assignment submission');
          final scores = getScoresForAssignment(
            assignment.sectionSubjectId,
            _getTermIdForAssignment(assignment),
          );
          for (final score in scores) {
            await _scoresBox.put(
              score.id,
              score.copyWith(
                syncStatus: ScoreSyncStatus.rejectedLocked,
                syncError: friendlyMsg,
                lastAttemptAt: DateTime.now(),
              ),
            );
          }
          await _pendingSubmissionsBox.delete(assignmentId);
          return ScoreSubmissionResult(
            isSubmitted: false,
            isRejectedLocked: true,
            errorMessage: friendlyMsg,
          );
        }
        return ScoreSubmissionResult.failure(e.toString());
      }
    }

    // 3. Offline Queued Path
    await _pendingSubmissionsBox.put(assignmentId, assignmentId);
    final queuedAssignment = assignment.copyWith(
      isSubmitted: true,
      submittedAt: DateTime.now().toIso8601String(),
    );
    await _assignmentsBox.put(assignmentId, queuedAssignment);

    return ScoreSubmissionResult.queuedOffline();
  }

  /// Flushes pending score drafts to Supabase `subject_scores`, then flushes any queued offline submissions.
  @override
  Future<ScoreFlushResult> flushPendingScores({
    required String teacherId,
    bool isManual = false,
    DateTime? now,
  }) async {
    final allPending = getPendingOrFailedScores();
    final toFlushScores = allPending.where((s) {
      return SyncBackoffPolicy.shouldAttempt(
        retryCount: s.retryCount,
        lastAttemptAt: s.lastAttemptAt,
        isManual: isManual,
        now: now,
      );
    }).toList();

    int syncedCount = 0;
    int failedCount = 0;
    int rejectedCount = 0;
    String? scoreError;
    final attemptTime = now ?? DateTime.now();

    if (toFlushScores.isNotEmpty) {
      try {
        final payload = toFlushScores.map((s) => s.toSupabaseMap(teacherId)).toList();

        if (_customUpsertScores != null) {
          await _customUpsertScores(payload);
        } else {
          final client = _resolveSupabaseClient();
          if (client == null) {
            throw Exception('Supabase client is not initialized.');
          }
          await client.from('subject_scores').upsert(
                payload,
                onConflict: 'student_id, section_subject_id, term_id',
              );
        }

        for (final s in toFlushScores) {
          await _scoresBox.put(
            s.id,
            s.copyWith(
              syncStatus: ScoreSyncStatus.synced,
              syncError: null,
              retryCount: 0,
              lastAttemptAt: null,
            ),
          );
        }
        syncedCount = toFlushScores.length;
      } catch (e) {
        if (SyncBackoffPolicy.isTermLockedError(e)) {
          final friendlyMsg =
              SyncBackoffPolicy.getTerminalLockedMessage('score draft');
          rejectedCount += toFlushScores.length;
          scoreError = friendlyMsg;
          for (final s in toFlushScores) {
            await _scoresBox.put(
              s.id,
              s.copyWith(
                syncStatus: ScoreSyncStatus.rejectedLocked,
                syncError: friendlyMsg,
                lastAttemptAt: attemptTime,
              ),
            );
          }
        } else {
          scoreError = e.toString();
          failedCount += toFlushScores.length;
          for (final s in toFlushScores) {
            await _scoresBox.put(
              s.id,
              s.copyWith(
                syncStatus: ScoreSyncStatus.failed,
                syncError: scoreError,
                retryCount: s.retryCount + 1,
                lastAttemptAt: attemptTime,
              ),
            );
          }
        }
      }
    }

    // Process queued offline submissions
    final pendingSubmissions = getPendingSubmissionAssignmentIds();
    final successfullySubmitted = <String>[];

    for (final assignmentId in pendingSubmissions) {
      try {
        if (_customSubmitRpc != null) {
          await _customSubmitRpc(assignmentId);
        } else {
          final client = _resolveSupabaseClient();
          if (client == null) {
            throw Exception('Supabase client is not initialized.');
          }
          await client.rpc(
            'submit_subject_scores',
            params: {'p_assignment_id': assignmentId},
          );
        }

        await _pendingSubmissionsBox.delete(assignmentId);
        final assignment = _assignmentsBox.get(assignmentId);
        if (assignment != null) {
          await _assignmentsBox.put(
            assignmentId,
            assignment.copyWith(
              isSubmitted: true,
              submittedAt: DateTime.now().toIso8601String(),
            ),
          );
        }
        successfullySubmitted.add(assignmentId);
      } catch (e) {
        if (SyncBackoffPolicy.isTermLockedError(e)) {
          final friendlyMsg =
              SyncBackoffPolicy.getTerminalLockedMessage('assignment submission');
          await _pendingSubmissionsBox.delete(assignmentId);
          final assignment = _assignmentsBox.get(assignmentId);
          if (assignment != null) {
            final scores = getScoresForAssignment(
              assignment.sectionSubjectId,
              _getTermIdForAssignment(assignment),
            );
            for (final s in scores) {
              await _scoresBox.put(
                s.id,
                s.copyWith(
                  syncStatus: ScoreSyncStatus.rejectedLocked,
                  syncError: friendlyMsg,
                  lastAttemptAt: attemptTime,
                ),
              );
            }
          }
          rejectedCount++;
          scoreError = friendlyMsg;
        } else {
          failedCount++;
          scoreError = (scoreError != null)
              ? '$scoreError | RPC failed for $assignmentId: $e'
              : 'RPC submission error: $e';
        }
      }
    }

    return ScoreFlushResult(
      totalAttempted: toFlushScores.length + pendingSubmissions.length,
      syncedCount: syncedCount,
      failedCount: failedCount,
      rejectedCount: rejectedCount,
      submittedAssignmentIds: successfullySubmitted,
      errorMessage: scoreError,
    );
  }

  Future<void> _flushScoresForAssignment(
    String sectionSubjectId,
    String teacherId,
  ) async {
    final pendingForAssignment = _scoresBox.values
        .where((s) =>
            s.sectionSubjectId == sectionSubjectId &&
            (s.syncStatus == ScoreSyncStatus.pending ||
                s.syncStatus == ScoreSyncStatus.failed))
        .toList();

    if (pendingForAssignment.isEmpty) return;

    final payload =
        pendingForAssignment.map((s) => s.toSupabaseMap(teacherId)).toList();

    if (_customUpsertScores != null) {
      await _customUpsertScores(payload);
    } else {
      final client = _resolveSupabaseClient();
      if (client == null) {
        throw Exception('Supabase client is not initialized.');
      }
      await client.from('subject_scores').upsert(
            payload,
            onConflict: 'student_id, section_subject_id, term_id',
          );
    }

    for (final s in pendingForAssignment) {
      await _scoresBox.put(
        s.id,
        s.copyWith(
          syncStatus: ScoreSyncStatus.synced,
          syncError: null,
        ),
      );
    }
  }

  String _getTermIdForAssignment(TeacherSubjectAssignment assignment) {
    final firstScore = _scoresBox.values
        .where((s) => s.sectionSubjectId == assignment.sectionSubjectId)
        .firstOrNull;
    if (firstScore != null) return firstScore.termId;

    final firstEnrollment = _enrollmentsBox.values
        .where((e) => e.sectionSubjectId == assignment.sectionSubjectId)
        .firstOrNull;
    if (firstEnrollment != null) return firstEnrollment.termId;

    return '';
  }

  SupabaseClient? _resolveSupabaseClient() {
    if (_supabase != null) return _supabase;
    try {
      return Supabase.instance.client;
    } catch (_) {
      return null;
    }
  }
}
