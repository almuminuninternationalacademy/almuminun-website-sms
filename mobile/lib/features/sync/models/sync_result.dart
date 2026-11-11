import '../../academic/models/academic_context.dart';

class SyncResult {
  final bool isSuccess;
  final String? errorMessage;
  final ActiveAcademicContext? academicContext;
  final int classesCount;
  final int studentsCount;
  final int assignmentsCount;
  final DateTime? syncedAt;

  const SyncResult({
    required this.isSuccess,
    this.errorMessage,
    this.academicContext,
    this.classesCount = 0,
    this.studentsCount = 0,
    this.assignmentsCount = 0,
    this.syncedAt,
  });

  factory SyncResult.success({
    required ActiveAcademicContext academicContext,
    required int classesCount,
    required int studentsCount,
    required int assignmentsCount,
    required DateTime syncedAt,
  }) {
    return SyncResult(
      isSuccess: true,
      academicContext: academicContext,
      classesCount: classesCount,
      studentsCount: studentsCount,
      assignmentsCount: assignmentsCount,
      syncedAt: syncedAt,
    );
  }

  factory SyncResult.failure(String error) {
    return SyncResult(
      isSuccess: false,
      errorMessage: error,
    );
  }

  factory SyncResult.offline() {
    return const SyncResult(
      isSuccess: false,
      errorMessage: 'Device is offline. Connect to internet to sync.',
    );
  }
}

