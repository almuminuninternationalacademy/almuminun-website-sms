import 'dart:io';
import 'package:flutter_test/flutter_test.dart';
import 'package:hive/hive.dart';
import 'package:almuminun_mobile/core/database/hive_boxes.dart';
import 'package:almuminun_mobile/core/database/hive_service.dart';
import 'package:almuminun_mobile/features/academic/models/roster_student.dart';
import 'package:almuminun_mobile/features/academic/models/teacher_subject_assignment.dart';
import 'package:almuminun_mobile/features/enrollment/models/student_enrollment_record.dart';
import 'package:almuminun_mobile/features/scores/models/subject_score_record.dart';
import 'package:almuminun_mobile/features/scores/repositories/scores_repository.dart';

void main() {
  late Directory tempDir;
  late Box<SubjectScoreRecord> scoresBox;
  late Box<TeacherSubjectAssignment> assignmentsBox;
  late Box<RosterStudent> rosterBox;
  late Box<StudentEnrollmentRecord> enrollmentsBox;
  late Box<String> pendingSubmissionsBox;

  setUpAll(() {
    tempDir = Directory.systemTemp.createTempSync('scores_repo_test_');
    Hive.init(tempDir.path);
    HiveService.registerAdapters();
  });

  tearDownAll(() async {
    await Hive.close();
    if (tempDir.existsSync()) {
      tempDir.deleteSync(recursive: true);
    }
  });

  setUp(() async {
    await HiveService.openBoxes();
    await HiveService.clearAllBoxes();
    scoresBox = Hive.box<SubjectScoreRecord>(HiveBoxes.subjectScores);
    assignmentsBox =
        Hive.box<TeacherSubjectAssignment>(HiveBoxes.subjectAssignments);
    rosterBox = Hive.box<RosterStudent>(HiveBoxes.rosterStudents);
    enrollmentsBox =
        Hive.box<StudentEnrollmentRecord>(HiveBoxes.studentEnrollments);
    pendingSubmissionsBox = Hive.box<String>(HiveBoxes.pendingSubmissions);
  });

  group('HiveScoresRepository Tests', () {
    test('saveDraftScore writes record to Hive with bounds clamping and pending status', () async {
      final repository = HiveScoresRepository(
        scoresBox: scoresBox,
        assignmentsBox: assignmentsBox,
        rosterBox: rosterBox,
        enrollmentsBox: enrollmentsBox,
        pendingSubmissionsBox: pendingSubmissionsBox,
      );

      // Save draft with out-of-range values to test clamping
      await repository.saveDraftScore(
        studentId: 's-1',
        sectionSubjectId: 'sec-subj-1',
        termId: 'term-1',
        classId: 'class-1',
        assignmentId: 'assign-1',
        ca1: 25.0, // should clamp to 20.0
        ca2: -5.0, // should clamp to 0.0
        exam: 75.0, // should clamp to 60.0
      );

      final record = repository.getScoreForStudent('s-1', 'sec-subj-1', 'term-1');
      expect(record, isNotNull);
      expect(record!.id, 's-1-sec-subj-1-term-1');
      expect(record.ca1, 20.0);
      expect(record.ca2, 0.0);
      expect(record.exam, 60.0);
      expect(record.total, 80.0);
      expect(record.grade, 'A');
      expect(record.isComplete, isTrue);
      expect(record.isPending, isTrue);
    });

    test('getScoresForAssignment filters by sectionSubjectId and termId', () async {
      final repository = HiveScoresRepository(
        scoresBox: scoresBox,
        assignmentsBox: assignmentsBox,
        rosterBox: rosterBox,
        enrollmentsBox: enrollmentsBox,
        pendingSubmissionsBox: pendingSubmissionsBox,
      );

      await repository.saveDraftScore(
        studentId: 's-1',
        sectionSubjectId: 'sec-1',
        termId: 'term-1',
        classId: 'c-1',
        assignmentId: 'a-1',
        ca1: 15.0,
      );
      await repository.saveDraftScore(
        studentId: 's-2',
        sectionSubjectId: 'sec-1',
        termId: 'term-1',
        classId: 'c-1',
        assignmentId: 'a-1',
        ca1: 16.0,
      );
      await repository.saveDraftScore(
        studentId: 's-3',
        sectionSubjectId: 'sec-2',
        termId: 'term-1',
        classId: 'c-1',
        assignmentId: 'a-2',
        ca1: 17.0,
      );

      final scores = repository.getScoresForAssignment('sec-1', 'term-1');
      expect(scores.length, 2);
      expect(scores.map((s) => s.studentId).toSet(), {'s-1', 's-2'});
    });

    test('Completeness gate blocks submission when any enrolled student has incomplete scores', () async {
      final repository = HiveScoresRepository(
        scoresBox: scoresBox,
        assignmentsBox: assignmentsBox,
        rosterBox: rosterBox,
        enrollmentsBox: enrollmentsBox,
        pendingSubmissionsBox: pendingSubmissionsBox,
      );

      // Seed assignment
      await assignmentsBox.put(
        'assign-1',
        TeacherSubjectAssignment(
          id: 'assign-1',
          classId: 'class-1',
          className: 'Primary 5A',
          sectionSubjectId: 'sec-1',
          subjectCode: 'MTH',
          subjectName: 'Mathematics',
          isSubmitted: false,
        ),
      );

      // Seed 2 students in class
      await rosterBox.put(
        's-1',
        RosterStudent(id: 's-1', admissionNumber: 'ALM/001', fullName: 'Amina Bello', classId: 'class-1'),
      );
      await rosterBox.put(
        's-2',
        RosterStudent(id: 's-2', admissionNumber: 'ALM/002', fullName: 'Bilal Musa', classId: 'class-1'),
      );

      // Active enrollments
      await enrollmentsBox.put(
        'enr-1',
        StudentEnrollmentRecord(
          id: 'enr-1',
          studentId: 's-1',
          sectionSubjectId: 'sec-1',
          classId: 'class-1',
          termId: 'term-1',
          subjectCode: 'MTH',
          subjectName: 'Mathematics',
          isActive: true,
        ),
      );
      await enrollmentsBox.put(
        'enr-2',
        StudentEnrollmentRecord(
          id: 'enr-2',
          studentId: 's-2',
          sectionSubjectId: 'sec-1',
          classId: 'class-1',
          termId: 'term-1',
          subjectCode: 'MTH',
          subjectName: 'Mathematics',
          isActive: true,
        ),
      );

      // Give s-1 complete scores, but s-2 only partial scores (missing Exam)
      await repository.saveDraftScore(
        studentId: 's-1',
        sectionSubjectId: 'sec-1',
        termId: 'term-1',
        classId: 'class-1',
        assignmentId: 'assign-1',
        ca1: 18.0,
        ca2: 17.0,
        exam: 50.0,
      );
      await repository.saveDraftScore(
        studentId: 's-2',
        sectionSubjectId: 'sec-1',
        termId: 'term-1',
        classId: 'class-1',
        assignmentId: 'assign-1',
        ca1: 18.0,
        ca2: 15.0,
        exam: null, // Incomplete!
      );

      final result = await repository.submitAssignmentScores(
        assignmentId: 'assign-1',
        teacherId: 'teacher-1',
        isOnline: true,
      );

      expect(result.isSuccess, isFalse);
      expect(result.isSubmitted, isFalse);
      expect(result.missingStudents, contains('Bilal Musa'));
      expect(assignmentsBox.get('assign-1')!.isSubmitted, isFalse);
    });

    test('Online submission success calls RPC and flips isSubmitted on local assignment', () async {
      bool rpcCalled = false;
      bool scoresUpserted = false;

      final repository = HiveScoresRepository(
        scoresBox: scoresBox,
        assignmentsBox: assignmentsBox,
        rosterBox: rosterBox,
        enrollmentsBox: enrollmentsBox,
        pendingSubmissionsBox: pendingSubmissionsBox,
        customUpsertScores: (payload) async {
          expect(payload.length, 1);
          expect(payload.first['student_id'], 's-1');
          scoresUpserted = true;
        },
        customSubmitRpc: (aId) async {
          expect(aId, 'assign-1');
          rpcCalled = true;
        },
      );

      await assignmentsBox.put(
        'assign-1',
        TeacherSubjectAssignment(
          id: 'assign-1',
          classId: 'class-1',
          className: 'Primary 5A',
          sectionSubjectId: 'sec-1',
          subjectCode: 'MTH',
          subjectName: 'Mathematics',
          isSubmitted: false,
        ),
      );

      await rosterBox.put(
        's-1',
        RosterStudent(id: 's-1', admissionNumber: 'ALM/001', fullName: 'Amina Bello', classId: 'class-1'),
      );

      await repository.saveDraftScore(
        studentId: 's-1',
        sectionSubjectId: 'sec-1',
        termId: 'term-1',
        classId: 'class-1',
        assignmentId: 'assign-1',
        ca1: 18.0,
        ca2: 17.0,
        exam: 50.0,
      );

      final result = await repository.submitAssignmentScores(
        assignmentId: 'assign-1',
        teacherId: 'teacher-1',
        isOnline: true,
      );

      expect(result.isSuccess, isTrue);
      expect(result.isSubmitted, isTrue);
      expect(result.isQueuedOffline, isFalse);
      expect(rpcCalled, isTrue);
      expect(scoresUpserted, isTrue);

      // Verify local assignment is now marked submitted
      final updatedAssignment = assignmentsBox.get('assign-1');
      expect(updatedAssignment!.isSubmitted, isTrue);

      // Verify local score is marked synced
      final score = repository.getScoreForStudent('s-1', 'sec-1', 'term-1');
      expect(score!.isSynced, isTrue);
      expect(repository.isAssignmentPendingSubmission('assign-1'), isFalse);
    });

    test('Offline submission queues assignment and updates local state', () async {
      final repository = HiveScoresRepository(
        scoresBox: scoresBox,
        assignmentsBox: assignmentsBox,
        rosterBox: rosterBox,
        enrollmentsBox: enrollmentsBox,
        pendingSubmissionsBox: pendingSubmissionsBox,
      );

      await assignmentsBox.put(
        'assign-2',
        TeacherSubjectAssignment(
          id: 'assign-2',
          classId: 'class-2',
          className: 'JSS 1',
          sectionSubjectId: 'sec-2',
          subjectCode: 'ENG',
          subjectName: 'English',
          isSubmitted: false,
        ),
      );

      await rosterBox.put(
        's-1',
        RosterStudent(id: 's-1', admissionNumber: 'ALM/001', fullName: 'Amina Bello', classId: 'class-2'),
      );

      await repository.saveDraftScore(
        studentId: 's-1',
        sectionSubjectId: 'sec-2',
        termId: 'term-1',
        classId: 'class-2',
        assignmentId: 'assign-2',
        ca1: 19.0,
        ca2: 18.0,
        exam: 54.0,
      );

      final result = await repository.submitAssignmentScores(
        assignmentId: 'assign-2',
        teacherId: 'teacher-1',
        isOnline: false,
      );

      expect(result.isSuccess, isTrue);
      expect(result.isQueuedOffline, isTrue);
      expect(repository.isAssignmentPendingSubmission('assign-2'), isTrue);
      expect(assignmentsBox.get('assign-2')!.isSubmitted, isTrue);
    });

    test('flushPendingScores pushes scores and completes queued submissions', () async {
      bool rpcCalled = false;

      final repository = HiveScoresRepository(
        scoresBox: scoresBox,
        assignmentsBox: assignmentsBox,
        rosterBox: rosterBox,
        enrollmentsBox: enrollmentsBox,
        pendingSubmissionsBox: pendingSubmissionsBox,
        customUpsertScores: (payload) async {
          expect(payload.length, 1);
        },
        customSubmitRpc: (aId) async {
          expect(aId, 'assign-queued');
          rpcCalled = true;
        },
      );

      await assignmentsBox.put(
        'assign-queued',
        TeacherSubjectAssignment(
          id: 'assign-queued',
          classId: 'class-1',
          className: 'Primary 5',
          sectionSubjectId: 'sec-1',
          subjectCode: 'MTH',
          subjectName: 'Math',
          isSubmitted: true,
        ),
      );

      await repository.saveDraftScore(
        studentId: 's-1',
        sectionSubjectId: 'sec-1',
        termId: 'term-1',
        classId: 'class-1',
        assignmentId: 'assign-queued',
        ca1: 15.0,
        ca2: 15.0,
        exam: 50.0,
      );

      // Queue assignment submission
      await pendingSubmissionsBox.put('assign-queued', 'assign-queued');

      expect(repository.getPendingOrFailedScores().length, 1);
      expect(repository.getPendingSubmissionAssignmentIds().length, 1);

      final flushResult = await repository.flushPendingScores(teacherId: 'teacher-1');
      expect(flushResult.isSuccess, isTrue);
      expect(flushResult.syncedCount, 1);
      expect(flushResult.submittedAssignmentIds, contains('assign-queued'));
      expect(rpcCalled, isTrue);
      expect(repository.isAssignmentPendingSubmission('assign-queued'), isFalse);
      expect(repository.getPendingOrFailedScores(), isEmpty);
    });

    test('flushPendingScores failure path marks records failed without dropping them', () async {
      final repository = HiveScoresRepository(
        scoresBox: scoresBox,
        assignmentsBox: assignmentsBox,
        rosterBox: rosterBox,
        enrollmentsBox: enrollmentsBox,
        pendingSubmissionsBox: pendingSubmissionsBox,
        customUpsertScores: (payload) async {
          throw Exception('Supabase database connection reset');
        },
      );

      await repository.saveDraftScore(
        studentId: 's-1',
        sectionSubjectId: 'sec-1',
        termId: 'term-1',
        classId: 'class-1',
        assignmentId: 'assign-1',
        ca1: 10.0,
      );

      final flushResult = await repository.flushPendingScores(teacherId: 'teacher-1');
      expect(flushResult.isSuccess, isFalse);
      expect(flushResult.failedCount, 1);

      // Record preserved as failed in Hive
      final record = repository.getScoreForStudent('s-1', 'sec-1', 'term-1');
      expect(record, isNotNull);
      expect(record!.isFailed, isTrue);
      expect(record.syncError, contains('connection reset'));
      expect(repository.getRejectedScores(), isEmpty);
    });

    test('flushPendingScores marks score drafts as rejected_locked when term is locked/published', () async {
      final repository = HiveScoresRepository(
        scoresBox: scoresBox,
        assignmentsBox: assignmentsBox,
        rosterBox: rosterBox,
        enrollmentsBox: enrollmentsBox,
        pendingSubmissionsBox: pendingSubmissionsBox,
        customUpsertScores: (payload) async {
          throw Exception('PostgrestException: Cannot submit scores: this class term is already published.');
        },
      );

      await repository.saveDraftScore(
        studentId: 's-locked',
        sectionSubjectId: 'sec-1',
        termId: 'term-1',
        classId: 'class-1',
        assignmentId: 'assign-1',
        ca1: 15.0,
      );

      final flushResult = await repository.flushPendingScores(teacherId: 'teacher-1');
      expect(flushResult.isSuccess, isFalse);
      expect(flushResult.rejectedCount, 1);
      expect(flushResult.failedCount, 0);

      final rejectedScores = repository.getRejectedScores();
      expect(rejectedScores.length, 1);
      expect(rejectedScores.first.isRejected, isTrue);
      expect(repository.getPendingOrFailedScores(), isEmpty);
    });

    test('flushPendingScores unqueues offline submission and marks scores rejected_locked on term locked RPC error', () async {
      final repository = HiveScoresRepository(
        scoresBox: scoresBox,
        assignmentsBox: assignmentsBox,
        rosterBox: rosterBox,
        enrollmentsBox: enrollmentsBox,
        pendingSubmissionsBox: pendingSubmissionsBox,
        customUpsertScores: (payload) async {},
        customSubmitRpc: (assignmentId) async {
          throw Exception('RPC Error: Cannot submit scores: this class term is already published.');
        },
      );

      await assignmentsBox.put(
        'assign-locked',
        TeacherSubjectAssignment(
          id: 'assign-locked',
          classId: 'c1',
          className: 'Primary 5A',
          sectionSubjectId: 'sec-locked',
          subjectCode: 'ENG',
          subjectName: 'English',
          isSubmitted: false,
        ),
      );
      await pendingSubmissionsBox.put('assign-locked', 'assign-locked');
      await repository.saveDraftScore(
        studentId: 's-1',
        sectionSubjectId: 'sec-locked',
        termId: 't1',
        classId: 'c1',
        assignmentId: 'assign-locked',
        ca1: 20,
        ca2: 20,
        exam: 50,
      );

      final flushResult = await repository.flushPendingScores(teacherId: 'teacher-1');
      expect(flushResult.isSuccess, isFalse);
      expect(flushResult.rejectedCount, 1);
      expect(pendingSubmissionsBox.containsKey('assign-locked'), isFalse, reason: 'Terminal error unqueues submission');
    });

    test('flushPendingScores respects backoff on automatic retry but bypasses on manual sync', () async {
      int upsertCallCount = 0;
      final repository = HiveScoresRepository(
        scoresBox: scoresBox,
        assignmentsBox: assignmentsBox,
        rosterBox: rosterBox,
        enrollmentsBox: enrollmentsBox,
        pendingSubmissionsBox: pendingSubmissionsBox,
        customUpsertScores: (payload) async {
          upsertCallCount++;
        },
      );

      final baseTime = DateTime(2026, 11, 9, 10, 0, 0);
      final score = SubjectScoreRecord(
        id: 's-backoff-sec1-t1',
        studentId: 's-backoff',
        sectionSubjectId: 'sec1',
        termId: 't1',
        classId: 'c1',
        assignmentId: 'a1',
        ca1: 15,
        syncStatus: ScoreSyncStatus.failed,
        updatedAt: baseTime,
        retryCount: 1,
        lastAttemptAt: baseTime,
      );
      await scoresBox.put(score.id, score);

      // Automatic flush at 10s (backoff is 30s) -> skipped
      final autoResult = await repository.flushPendingScores(
        teacherId: 'teacher-1',
        isManual: false,
        now: baseTime.add(const Duration(seconds: 10)),
      );
      expect(autoResult.totalAttempted, 0);
      expect(upsertCallCount, 0);

      // Manual flush at 10s -> bypasses backoff
      final manualResult = await repository.flushPendingScores(
        teacherId: 'teacher-1',
        isManual: true,
        now: baseTime.add(const Duration(seconds: 10)),
      );
      expect(manualResult.totalAttempted, 1);
      expect(manualResult.syncedCount, 1);
      expect(upsertCallCount, 1);
      expect(scoresBox.get(score.id)!.isSynced, isTrue);
    });
  });
}

