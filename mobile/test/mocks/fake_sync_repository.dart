import 'package:almuminun_mobile/features/academic/models/academic_context.dart';
import 'package:almuminun_mobile/features/sync/models/sync_result.dart';
import 'package:almuminun_mobile/features/sync/repositories/sync_repository.dart';

class FakeSyncRepository implements SyncRepository {
  int syncCallCount = 0;
  SyncResult? nextResult;
  Exception? throwError;

  @override
  Future<SyncResult> syncTeacherData({required String teacherId}) async {
    syncCallCount++;

    if (throwError != null) {
      throw throwError!;
    }

    if (nextResult != null) {
      return nextResult!;
    }

    return SyncResult.success(
      academicContext: ActiveAcademicContext(
        sessionId: 'sess-1',
        sessionLabel: '2026/2027',
        termId: 'term-1',
        termName: 'first',
      ),
      classesCount: 2,
      studentsCount: 30,
      assignmentsCount: 3,
      syncedAt: DateTime(2026, 11, 5, 12, 0),
    );
  }
}

