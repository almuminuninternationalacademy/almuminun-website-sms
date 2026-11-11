import 'package:hive/hive.dart';
import '../../../core/database/hive_boxes.dart';
import '../models/student_enrollment_record.dart';

abstract class EnrollmentRepository {
  List<StudentEnrollmentRecord> getEnrollmentsForClass(String classId, String termId);

  List<StudentEnrollmentRecord> getEnrollmentsForStudent(String studentId, String termId);

  bool hasDroppedExceptions(String studentId, String termId);

  int countStudentsWithExceptions(List<String> studentIds, String termId);

  Future<void> saveEnrollments(List<StudentEnrollmentRecord> records);
}

class HiveEnrollmentRepository implements EnrollmentRepository {
  final Box<StudentEnrollmentRecord> _box;

  HiveEnrollmentRepository({Box<StudentEnrollmentRecord>? box})
      : _box = box ?? Hive.box<StudentEnrollmentRecord>(HiveBoxes.studentEnrollments);

  @override
  List<StudentEnrollmentRecord> getEnrollmentsForClass(String classId, String termId) {
    return _box.values
        .where((e) => e.classId == classId && e.termId == termId)
        .toList();
  }

  @override
  List<StudentEnrollmentRecord> getEnrollmentsForStudent(String studentId, String termId) {
    return _box.values
        .where((e) => e.studentId == studentId && e.termId == termId)
        .toList();
  }

  @override
  bool hasDroppedExceptions(String studentId, String termId) {
    return _box.values
        .any((e) => e.studentId == studentId && e.termId == termId && !e.isActive);
  }

  @override
  int countStudentsWithExceptions(List<String> studentIds, String termId) {
    int count = 0;
    for (final id in studentIds) {
      if (hasDroppedExceptions(id, termId)) {
        count++;
      }
    }
    return count;
  }

  @override
  Future<void> saveEnrollments(List<StudentEnrollmentRecord> records) async {
    final Map<String, StudentEnrollmentRecord> entries = {
      for (final r in records) r.id: r,
    };
    await _box.putAll(entries);
  }
}

