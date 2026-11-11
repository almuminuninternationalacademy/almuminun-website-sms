import 'dart:io';
import 'package:flutter_test/flutter_test.dart';
import 'package:hive/hive.dart';
import 'package:almuminun_mobile/core/database/hive_boxes.dart';
import 'package:almuminun_mobile/core/database/hive_service.dart';
import 'package:almuminun_mobile/features/academic/models/academic_context.dart';
import 'package:almuminun_mobile/features/academic/models/assigned_class.dart';
import 'package:almuminun_mobile/features/academic/models/roster_student.dart';
import 'package:almuminun_mobile/features/academic/models/teacher_subject_assignment.dart';
import 'package:almuminun_mobile/features/sync/models/sync_metadata.dart';
import 'package:almuminun_mobile/features/sync/repositories/sync_repository.dart';

void main() {
  late Directory tempDir;
  late SupabaseSyncRepository repository;

  setUpAll(() {
    tempDir = Directory.systemTemp.createTempSync('sync_repo_test_');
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
    repository = SupabaseSyncRepository();
  });

  group('SupabaseSyncRepository Box Population Tests', () {
    test('correctly populates all five Hive boxes from mocked Supabase payload', () async {
      final mockTerm = {
        'id': 'term-uuid-1',
        'name': 'first',
        'starts_on': '2026-09-15',
        'ends_on': '2026-12-20',
        'sessions': {
          'id': 'session-uuid-1',
          'label': '2026/2027',
        },
      };

      final mockFormMaster = [
        {
          'id': 'fm-uuid-1',
          'class_id': 'class-uuid-pry4',
          'term_id': 'term-uuid-1',
          'classes': {
            'id': 'class-uuid-pry4',
            'name': 'Primary 4',
            'academic_section': 'primary',
          },
        },
      ];

      final mockSubjectAssignments = [
        {
          'id': 'tsa-uuid-1',
          'class_id': 'class-uuid-pry4',
          'section_subject_id': 'sec-sub-math',
          'is_submitted': true,
          'submitted_at': '2026-11-04T10:00:00Z',
          'classes': {
            'id': 'class-uuid-pry4',
            'name': 'Primary 4',
            'academic_section': 'primary',
          },
          'section_subjects': {
            'id': 'sec-sub-math',
            'code': 'PRY-MTH',
            'subjects': {
              'name': 'Mathematics',
            },
          },
        },
        {
          'id': 'tsa-uuid-2',
          'class_id': 'class-uuid-jss1',
          'section_subject_id': 'sec-sub-arb',
          'is_submitted': false,
          'submitted_at': null,
          'classes': {
            'id': 'class-uuid-jss1',
            'name': 'JSS 1 A',
            'academic_section': 'jss',
          },
          'section_subjects': {
            'id': 'sec-sub-arb',
            'code': 'JSS-ARB',
            'subjects': {
              'name': 'Arabic Studies',
            },
          },
        },
      ];

      final mockStudents = [
        {
          'id': 'student-1',
          'admission_number': 'ALM/2026/0001',
          'full_name': 'Zaynab Umar',
          'class_id': 'class-uuid-pry4',
        },
        {
          'id': 'student-2',
          'admission_number': 'ALM/2026/0002',
          'full_name': 'Uthman Danfodio',
          'class_id': 'class-uuid-pry4',
        },
        {
          'id': 'student-3',
          'admission_number': 'ALM/2026/0045',
          'full_name': 'Aisha Bello',
          'class_id': 'class-uuid-jss1',
        },
      ];

      final result = await repository.populateFromData(
        termData: mockTerm,
        formMasterData: mockFormMaster,
        subjectAssignmentData: mockSubjectAssignments,
        studentsData: mockStudents,
      );

      expect(result.isSuccess, isTrue);
      expect(result.classesCount, equals(2));
      expect(result.studentsCount, equals(3));
      expect(result.assignmentsCount, equals(2));

      // 1. Verify ActiveAcademicContext Box
      final contextBox = Hive.box<ActiveAcademicContext>(HiveBoxes.academicContext);
      final activeContext = contextBox.get('current');
      expect(activeContext, isNotNull);
      expect(activeContext!.sessionId, equals('session-uuid-1'));
      expect(activeContext.sessionLabel, equals('2026/2027'));
      expect(activeContext.termName, equals('first'));

      // 2. Verify AssignedClasses Box & Form Master flag preservation
      final classesBox = Hive.box<AssignedClass>(HiveBoxes.assignedClasses);
      expect(classesBox.length, equals(2));

      final pry4 = classesBox.get('class-uuid-pry4');
      expect(pry4, isNotNull);
      expect(pry4!.name, equals('Primary 4'));
      expect(pry4.isFormMaster, isTrue); // Assigned Form Master

      final jss1 = classesBox.get('class-uuid-jss1');
      expect(jss1, isNotNull);
      expect(jss1!.name, equals('JSS 1 A'));
      expect(jss1.isFormMaster, isFalse); // Subject-only class

      // 3. Verify RosterStudents Box
      final studentsBox = Hive.box<RosterStudent>(HiveBoxes.rosterStudents);
      expect(studentsBox.length, equals(3));
      expect(studentsBox.get('student-1')?.fullName, equals('Zaynab Umar'));
      expect(studentsBox.get('student-3')?.admissionNumber, equals('ALM/2026/0045'));

      // 4. Verify SubjectAssignments Box
      final subBox = Hive.box<TeacherSubjectAssignment>(HiveBoxes.subjectAssignments);
      expect(subBox.length, equals(2));

      final math = subBox.get('tsa-uuid-1');
      expect(math, isNotNull);
      expect(math!.subjectCode, equals('PRY-MTH'));
      expect(math.subjectName, equals('Mathematics'));
      expect(math.isSubmitted, isTrue);

      final arabic = subBox.get('tsa-uuid-2');
      expect(arabic, isNotNull);
      expect(arabic!.subjectCode, equals('JSS-ARB'));
      expect(arabic.subjectName, equals('Arabic Studies'));
      expect(arabic.isSubmitted, isFalse);

      // 5. Verify SyncMetadata Box
      final metaBox = Hive.box<SyncMetadata>(HiveBoxes.syncMetadata);
      final meta = metaBox.get('metadata');
      expect(meta, isNotNull);
      expect(meta!.isSuccess, isTrue);
      expect(meta.lastSyncedAt, isNotNull);
      expect(meta.errorMessage, isNull);
    });

    test('replaces stale records on subsequent sync', () async {
      final initialTerm = {
        'id': 'term-old',
        'name': 'first',
        'sessions': {'id': 'sess-old', 'label': '2025/2026'},
      };
      final initialClasses = [
        {
          'id': 'old-class',
          'class_id': 'old-class',
          'classes': {'id': 'old-class', 'name': 'Old Class', 'academic_section': 'primary'},
        }
      ];

      await repository.populateFromData(
        termData: initialTerm,
        formMasterData: initialClasses,
        subjectAssignmentData: [],
        studentsData: [],
      );

      expect(Hive.box<AssignedClass>(HiveBoxes.assignedClasses).containsKey('old-class'), isTrue);

      // Subsequent sync with completely new classes
      final newTerm = {
        'id': 'term-new',
        'name': 'second',
        'sessions': {'id': 'sess-new', 'label': '2026/2027'},
      };
      final newClasses = [
        {
          'id': 'new-class',
          'class_id': 'new-class',
          'classes': {'id': 'new-class', 'name': 'New Class', 'academic_section': 'jss'},
        }
      ];

      await repository.populateFromData(
        termData: newTerm,
        formMasterData: newClasses,
        subjectAssignmentData: [],
        studentsData: [],
      );

      final classesBox = Hive.box<AssignedClass>(HiveBoxes.assignedClasses);
      expect(classesBox.containsKey('old-class'), isFalse); // Stale class purged!
      expect(classesBox.containsKey('new-class'), isTrue); // New class present
      expect(classesBox.length, equals(1));
    });

    test('returns failure and records error when active term is null', () async {
      final result = await repository.populateFromData(
        termData: null,
        formMasterData: [],
        subjectAssignmentData: [],
        studentsData: [],
      );

      expect(result.isSuccess, isFalse);
      expect(result.errorMessage, contains('No active academic term'));

      final meta = Hive.box<SyncMetadata>(HiveBoxes.syncMetadata).get('metadata');
      expect(meta, isNotNull);
      expect(meta!.isSuccess, isFalse);
      expect(meta.errorMessage, contains('No active academic term'));
    });
  });
}

