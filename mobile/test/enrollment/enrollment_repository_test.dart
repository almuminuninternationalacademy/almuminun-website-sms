import 'dart:io';
import 'package:flutter_test/flutter_test.dart';
import 'package:hive/hive.dart';
import 'package:almuminun_mobile/core/database/hive_boxes.dart';
import 'package:almuminun_mobile/core/database/hive_service.dart';
import 'package:almuminun_mobile/features/enrollment/models/student_enrollment_record.dart';
import 'package:almuminun_mobile/features/enrollment/repositories/enrollment_repository.dart';

void main() {
  late Directory tempDir;
  late Box<StudentEnrollmentRecord> enrollmentBox;

  setUpAll(() {
    tempDir = Directory.systemTemp.createTempSync('enrollment_repo_test_');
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
    enrollmentBox = Hive.box<StudentEnrollmentRecord>(HiveBoxes.studentEnrollments);
  });

  group('HiveEnrollmentRepository Tests', () {
    test('saveEnrollments and query by class and student', () async {
      final repository = HiveEnrollmentRepository(box: enrollmentBox);

      final records = [
        StudentEnrollmentRecord(
          id: 'enr-1',
          studentId: 'student-1',
          sectionSubjectId: 'sec-subj-1',
          classId: 'class-pry-1',
          termId: 'term-1',
          subjectCode: 'ARB',
          subjectName: 'Arabic Language',
          isActive: true,
        ),
        StudentEnrollmentRecord(
          id: 'enr-2',
          studentId: 'student-1',
          sectionSubjectId: 'sec-subj-2',
          classId: 'class-pry-1',
          termId: 'term-1',
          subjectCode: 'QUR',
          subjectName: 'Quran Studies',
          isActive: true,
        ),
        StudentEnrollmentRecord(
          id: 'enr-3',
          studentId: 'student-2',
          sectionSubjectId: 'sec-subj-1',
          classId: 'class-pry-1',
          termId: 'term-1',
          subjectCode: 'ARB',
          subjectName: 'Arabic Language',
          isActive: false, // Dropped exception!
        ),
      ];

      await repository.saveEnrollments(records);

      final classEnrollments = repository.getEnrollmentsForClass('class-pry-1', 'term-1');
      expect(classEnrollments.length, 3);

      final s1Enrollments = repository.getEnrollmentsForStudent('student-1', 'term-1');
      expect(s1Enrollments.length, 2);
      expect(repository.hasDroppedExceptions('student-1', 'term-1'), isFalse);

      final s2Enrollments = repository.getEnrollmentsForStudent('student-2', 'term-1');
      expect(s2Enrollments.length, 1);
      expect(repository.hasDroppedExceptions('student-2', 'term-1'), isTrue);

      final exceptionCount = repository.countStudentsWithExceptions(
        ['student-1', 'student-2'],
        'term-1',
      );
      expect(exceptionCount, 1);
    });

    test('HiveService.clearAllBoxes clears student enrollments box', () async {
      final repository = HiveEnrollmentRepository(box: enrollmentBox);

      await repository.saveEnrollments([
        StudentEnrollmentRecord(
          id: 'enr-1',
          studentId: 'student-1',
          sectionSubjectId: 'sec-subj-1',
          classId: 'class-1',
          termId: 'term-1',
          subjectCode: 'MATH',
          subjectName: 'Mathematics',
          isActive: true,
        ),
      ]);
      expect(enrollmentBox.values.length, 1);

      await HiveService.clearAllBoxes();
      expect(enrollmentBox.values.length, 0);
    });
  });
}

