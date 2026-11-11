import 'package:almuminun_mobile/features/remarks/models/remark_flush_result.dart';
import 'package:almuminun_mobile/features/remarks/models/term_remark_record.dart';
import 'package:almuminun_mobile/features/remarks/repositories/remarks_repository.dart';

class FakeRemarksRepository implements RemarksRepository {
  final Map<String, TermRemarkRecord> storage = {};
  int flushCallCount = 0;
  bool shouldFailFlush = false;
  String? flushErrorMessage;

  @override
  TermRemarkRecord? getRemarkForStudent(String studentId, String termId) {
    final key = '$studentId-$termId';
    return storage[key];
  }

  @override
  List<TermRemarkRecord> getRemarksForClass(String classId, String termId) {
    return storage.values
        .where((r) => r.classId == classId && r.termId == termId)
        .toList();
  }

  @override
  Future<void> saveRemark({
    required String studentId,
    required String classId,
    required String termId,
    required String remark,
  }) async {
    final key = '$studentId-$termId';
    storage[key] = TermRemarkRecord(
      id: key,
      studentId: studentId,
      classId: classId,
      termId: termId,
      remark: remark,
      syncStatus: RemarkSyncStatus.pending,
      updatedAt: DateTime.now(),
      syncError: null,
    );
  }

  @override
  List<TermRemarkRecord> getPendingOrFailedRemarks() {
    return storage.values
        .where((r) =>
            r.syncStatus == RemarkSyncStatus.pending ||
            r.syncStatus == RemarkSyncStatus.failed)
        .toList();
  }

  @override
  List<TermRemarkRecord> getRejectedRemarks() {
    return storage.values
        .where((r) => r.syncStatus == RemarkSyncStatus.rejectedLocked)
        .toList();
  }

  @override
  Future<RemarkFlushResult> flushPendingRemarks({
    required String teacherId,
    bool isManual = false,
    DateTime? now,
  }) async {
    flushCallCount++;
    final pending = getPendingOrFailedRemarks();

    if (shouldFailFlush) {
      final error = flushErrorMessage ?? 'Network error pushing remarks';
      for (final r in pending) {
        storage[r.id] = r.copyWith(
          syncStatus: RemarkSyncStatus.failed,
          syncError: error,
        );
      }
      return RemarkFlushResult(
        totalAttempted: pending.length,
        syncedCount: 0,
        failedCount: pending.length,
        errorMessage: error,
      );
    }

    for (final r in pending) {
      storage[r.id] = r.copyWith(
        syncStatus: RemarkSyncStatus.synced,
        syncError: null,
      );
    }

    return RemarkFlushResult(
      totalAttempted: pending.length,
      syncedCount: pending.length,
      failedCount: 0,
    );
  }
}

