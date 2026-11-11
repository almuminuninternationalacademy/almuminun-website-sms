import 'dart:io';
import 'package:flutter_test/flutter_test.dart';
import 'package:hive/hive.dart';
import 'package:almuminun_mobile/core/database/hive_boxes.dart';
import 'package:almuminun_mobile/core/database/hive_service.dart';
import 'package:almuminun_mobile/features/academic/models/academic_context.dart';
import 'package:almuminun_mobile/features/academic/models/assigned_class.dart';
import 'package:almuminun_mobile/features/academic/models/roster_student.dart';
import 'package:almuminun_mobile/features/academic/models/teacher_subject_assignment.dart';
import 'package:almuminun_mobile/features/attendance/models/attendance_record.dart';
import 'package:almuminun_mobile/features/scores/models/subject_score_record.dart';
import 'package:almuminun_mobile/features/sync/models/sync_metadata.dart';

void main() {
  late Directory tempDir;

  setUpAll(() {
    tempDir = Directory.systemTemp.createTempSync('hive_roundtrip_test_');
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
  });

  group('Hive Box Read/Write Round-Trips', () {
    test('ActiveAcademicContext round-trip in academicContext box', () async {
      final box = Hive.box<ActiveAcademicContext>(HiveBoxes.academicContext);
      expect(box.isEmpty, isTrue);

      final context = ActiveAcademicContext(
        sessionId: 'sess-2026-2027',
        sessionLabel: '2026/2027',
        termId: 'term-first-2026',
        termName: 'first',
        startsOn: '2026-09-10',
        endsOn: '2026-12-18',
      );

      await box.put('current', context);
      expect(box.length, equals(1));

      final retrieved = box.get('current');
      expect(retrieved, isNotNull);
      expect(retrieved!.sessionId, equals('sess-2026-2027'));
      expect(retrieved.sessionLabel, equals('2026/2027'));
      expect(retrieved.termId, equals('term-first-2026'));
      expect(retrieved.termName, equals('first'));
      expect(retrieved.startsOn, equals('2026-09-10'));
      expect(retrieved.endsOn, equals('2026-12-18'));
    });

    test('AssignedClass round-trip in assignedClasses box', () async {
      final box = Hive.box<AssignedClass>(HiveBoxes.assignedClasses);
      expect(box.isEmpty, isTrue);

      final class1 = AssignedClass(
        id: 'cls-pry-4',
        name: 'Primary 4',
        academicSection: 'primary',
        isFormMaster: true,
      );

      final class2 = AssignedClass(
        id: 'cls-jss-1a',
        name: 'JSS 1 A',
        academicSection: 'jss',
        isFormMaster: false,
      );

      await box.put(class1.id, class1);
      await box.put(class2.id, class2);
      expect(box.length, equals(2));

      final retrieved1 = box.get('cls-pry-4');
      expect(retrieved1, isNotNull);
      expect(retrieved1!.name, equals('Primary 4'));
      expect(retrieved1.academicSection, equals('primary'));
      expect(retrieved1.isFormMaster, isTrue);

      final retrieved2 = box.get('cls-jss-1a');
      expect(retrieved2, isNotNull);
      expect(retrieved2!.isFormMaster, isFalse);
    });

    test('RosterStudent round-trip in rosterStudents box', () async {
      final box = Hive.box<RosterStudent>(HiveBoxes.rosterStudents);
      expect(box.isEmpty, isTrue);

      final s1 = RosterStudent(
        id: 'stu-1',
        admissionNumber: 'ALM/2026/0001',
        fullName: 'Zaynab Umar',
        classId: 'cls-pry-4',
      );

      final s2 = RosterStudent(
        id: 'stu-2',
        admissionNumber: 'ALM/2026/0002',
        fullName: 'Bilal Ahmad',
        classId: 'cls-pry-4',
      );

      await box.putAll({s1.id: s1, s2.id: s2});
      expect(box.length, equals(2));

      final studentsInClass =
          box.values.where((s) => s.classId == 'cls-pry-4').toList();
      expect(studentsInClass.length, equals(2));
      expect(studentsInClass.first.fullName, equals('Zaynab Umar'));
      expect(studentsInClass.last.admissionNumber, equals('ALM/2026/0002'));
    });

    test('TeacherSubjectAssignment round-trip in subjectAssignments box', () async {
      final box = Hive.box<TeacherSubjectAssignment>(HiveBoxes.subjectAssignments);
      expect(box.isEmpty, isTrue);

      final assignment = TeacherSubjectAssignment(
        id: 'tsa-math-pry4',
        classId: 'cls-pry-4',
        className: 'Primary 4',
        sectionSubjectId: 'sec-sub-math',
        subjectCode: 'PRY-MTH',
        subjectName: 'Mathematics',
        isSubmitted: false,
        submittedAt: null,
      );

      await box.put(assignment.id, assignment);
      expect(box.length, equals(1));

      final retrieved = box.get('tsa-math-pry4');
      expect(retrieved, isNotNull);
      expect(retrieved!.subjectCode, equals('PRY-MTH'));
      expect(retrieved.subjectName, equals('Mathematics'));
      expect(retrieved.className, equals('Primary 4'));
      expect(retrieved.isSubmitted, isFalse);
    });

    test('SyncMetadata round-trip and timestamp update in syncMetadata box', () async {
      final box = Hive.box<SyncMetadata>(HiveBoxes.syncMetadata);
      expect(box.isEmpty, isTrue);

      final initialTime = DateTime(2026, 11, 5, 8, 30);
      final meta1 = SyncMetadata(
        lastSyncedAt: initialTime,
        isSuccess: true,
        errorMessage: null,
      );

      await box.put('metadata', meta1);
      expect(box.get('metadata')?.lastSyncedAt, equals(initialTime));
      expect(box.get('metadata')?.isSuccess, isTrue);

      // Update timestamp to simulated second sync
      final updatedTime = DateTime(2026, 11, 5, 12, 45);
      final meta2 = SyncMetadata(
        lastSyncedAt: updatedTime,
        isSuccess: true,
        errorMessage: null,
      );

      await box.put('metadata', meta2);
      expect(box.get('metadata')?.lastSyncedAt, equals(updatedTime));
      expect(box.length, equals(1));
    });

    test('AttendanceRecord round-trip in attendanceRecords box', () async {
      final box = Hive.box<AttendanceRecord>(HiveBoxes.attendanceRecords);
      expect(box.isEmpty, isTrue);

      final record = AttendanceRecord(
        id: 'stu-1-2026-11-05',
        studentId: 'stu-1',
        classId: 'cls-1',
        termId: 'term-1',
        date: '2026-11-05',
        status: AttendanceStatus.present,
        syncStatus: AttendanceSyncStatus.pending,
        updatedAt: DateTime(2026, 11, 5, 9, 0),
      );

      await box.put(record.id, record);
      expect(box.length, equals(1));

      final retrieved = box.get('stu-1-2026-11-05');
      expect(retrieved, isNotNull);
      expect(retrieved!.studentId, equals('stu-1'));
      expect(retrieved.status, equals(AttendanceStatus.present));
      expect(retrieved.syncStatus, equals(AttendanceSyncStatus.pending));
      expect(retrieved.isPending, isTrue);
    });

    test('HiveService.clearAllBoxes clears all teacher data', () async {
      final contextBox = Hive.box<ActiveAcademicContext>(HiveBoxes.academicContext);
      final classesBox = Hive.box<AssignedClass>(HiveBoxes.assignedClasses);
      final studentsBox = Hive.box<RosterStudent>(HiveBoxes.rosterStudents);
      final subBox = Hive.box<TeacherSubjectAssignment>(HiveBoxes.subjectAssignments);
      final metaBox = Hive.box<SyncMetadata>(HiveBoxes.syncMetadata);
      final attBox = Hive.box<AttendanceRecord>(HiveBoxes.attendanceRecords);

      await contextBox.put(
        'current',
        ActiveAcademicContext(
          sessionId: '1',
          sessionLabel: '26/27',
          termId: '1',
          termName: 'first',
        ),
      );
      await classesBox.put(
        '1',
        AssignedClass(
          id: '1',
          name: 'P1',
          academicSection: 'primary',
          isFormMaster: true,
        ),
      );
      await studentsBox.put(
        '1',
        RosterStudent(
          id: '1',
          admissionNumber: '001',
          fullName: 'Ali',
          classId: '1',
        ),
      );
      await subBox.put(
        '1',
        TeacherSubjectAssignment(
          id: '1',
          classId: '1',
          className: 'P1',
          sectionSubjectId: '1',
          subjectCode: 'MTH',
          subjectName: 'Math',
          isSubmitted: true,
        ),
      );
      await metaBox.put(
        'metadata',
        SyncMetadata(lastSyncedAt: DateTime.now(), isSuccess: true),
      );
      await attBox.put(
        'att-1',
        AttendanceRecord(
          id: 'att-1',
          studentId: '1',
          classId: '1',
          termId: '1',
          date: '2026-11-05',
          status: AttendanceStatus.present,
          syncStatus: AttendanceSyncStatus.pending,
          updatedAt: DateTime.now(),
        ),
      );

      expect(contextBox.isNotEmpty, isTrue);
      expect(classesBox.isNotEmpty, isTrue);
      expect(studentsBox.isNotEmpty, isTrue);
      expect(subBox.isNotEmpty, isTrue);
      expect(metaBox.isNotEmpty, isTrue);
      expect(attBox.isNotEmpty, isTrue);

      final scoreBox = Hive.box<SubjectScoreRecord>(HiveBoxes.subjectScores);
      await scoreBox.put(
        'score-1',
        SubjectScoreRecord.create(
          studentId: '1',
          sectionSubjectId: 'sec-1',
          termId: 'term-1',
          classId: 'class-1',
          assignmentId: 'assign-1',
          ca1: 18.5,
          ca2: 19.0,
          exam: 55.0,
        ),
      );
      expect(scoreBox.isNotEmpty, isTrue);

      final pendingSubBox = Hive.box<String>(HiveBoxes.pendingSubmissions);
      await pendingSubBox.put('assign-1', 'assign-1');
      expect(pendingSubBox.isNotEmpty, isTrue);

      await HiveService.clearAllBoxes();

      expect(contextBox.isEmpty, isTrue);
      expect(classesBox.isEmpty, isTrue);
      expect(studentsBox.isEmpty, isTrue);
      expect(subBox.isEmpty, isTrue);
      expect(metaBox.isEmpty, isTrue);
      expect(attBox.isEmpty, isTrue);
      expect(scoreBox.isEmpty, isTrue);
      expect(pendingSubBox.isEmpty, isTrue);
    });

    test('SubjectScoreRecord round-trip in subjectScores box', () async {
      final box = Hive.box<SubjectScoreRecord>(HiveBoxes.subjectScores);
      expect(box.isEmpty, isTrue);

      final score = SubjectScoreRecord.create(
        studentId: 'student-uuid-1',
        sectionSubjectId: 'sec-subj-1',
        termId: 'term-1',
        classId: 'class-1',
        assignmentId: 'assign-1',
        ca1: 17.5,
        ca2: 18.0,
        exam: 52.0,
      );

      await box.put(score.id, score);
      expect(box.length, equals(1));

      final retrieved = box.get('student-uuid-1-sec-subj-1-term-1');
      expect(retrieved, isNotNull);
      expect(retrieved!.studentId, 'student-uuid-1');
      expect(retrieved.ca1, 17.5);
      expect(retrieved.ca2, 18.0);
      expect(retrieved.exam, 52.0);
      expect(retrieved.total, 87.5);
      expect(retrieved.grade, 'A');
      expect(retrieved.isComplete, isTrue);
      expect(retrieved.isPending, isTrue);
    });
  });
}

