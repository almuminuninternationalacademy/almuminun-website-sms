import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../models/student_enrollment_record.dart';
import '../repositories/enrollment_repository.dart';

class ClassTermParams {
  final String classId;
  final String termId;

  const ClassTermParams({required this.classId, required this.termId});

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ClassTermParams &&
          runtimeType == other.runtimeType &&
          classId == other.classId &&
          termId == other.termId;

  @override
  int get hashCode => classId.hashCode ^ termId.hashCode;
}

class StudentTermParams {
  final String studentId;
  final String termId;

  const StudentTermParams({required this.studentId, required this.termId});

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is StudentTermParams &&
          runtimeType == other.runtimeType &&
          studentId == other.studentId &&
          termId == other.termId;

  @override
  int get hashCode => studentId.hashCode ^ termId.hashCode;
}

final enrollmentRepositoryProvider = Provider<EnrollmentRepository>((ref) {
  return HiveEnrollmentRepository();
});

final classEnrollmentsProvider =
    Provider.family<List<StudentEnrollmentRecord>, ClassTermParams>((ref, params) {
  final repo = ref.watch(enrollmentRepositoryProvider);
  return repo.getEnrollmentsForClass(params.classId, params.termId);
});

final studentEnrollmentsProvider =
    Provider.family<List<StudentEnrollmentRecord>, StudentTermParams>((ref, params) {
  final repo = ref.watch(enrollmentRepositoryProvider);
  return repo.getEnrollmentsForStudent(params.studentId, params.termId);
});

