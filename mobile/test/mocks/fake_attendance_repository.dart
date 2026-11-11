import 'package:almuminun_mobile/features/attendance/models/attendance_flush_result.dart';
import 'package:almuminun_mobile/features/attendance/models/attendance_record.dart';
import 'package:almuminun_mobile/features/attendance/repositories/attendance_repository.dart';

class FakeAttendanceRepository implements AttendanceRepository {
  final Map<String, AttendanceRecord> storage = {};
  int flushCallCount = 0;
  bool shouldFailFlush = false;
  String? flushErrorMessage;

  @override
  List<AttendanceRecord> getAttendanceForClassAndDate(String classId, String date) {
    return storage.values
        .where((r) => r.classId == classId && r.date == date)
        .toList();
  }

  @override
  Future<void> saveAttendanceMark({
    required String studentId,
    required String classId,
    required String termId,
    required String date,
    required String status,
  }) async {
    final key = '$studentId-$date';
    storage[key] = AttendanceRecord(
      id: key,
      studentId: studentId,
      classId: classId,
      termId: termId,
      date: date,
      status: status,
      syncStatus: AttendanceSyncStatus.pending,
      updatedAt: DateTime.now(),
      syncError: null,
    );
  }

  @override
  Future<void> markAllPresent({
    required List<String> studentIds,
    required String classId,
    required String termId,
    required String date,
  }) async {
    final now = DateTime.now();
    for (final studentId in studentIds) {
      final key = '$studentId-$date';
      storage[key] = AttendanceRecord(
        id: key,
        studentId: studentId,
        classId: classId,
        termId: termId,
        date: date,
        status: AttendanceStatus.present,
        syncStatus: AttendanceSyncStatus.pending,
        updatedAt: now,
        syncError: null,
      );
    }
  }

  @override
  List<AttendanceRecord> getPendingOrFailedRecords() {
    return storage.values
        .where((r) =>
            r.syncStatus == AttendanceSyncStatus.pending ||
            r.syncStatus == AttendanceSyncStatus.failed)
        .toList();
  }

  @override
  List<AttendanceRecord> getRejectedRecords() {
    return storage.values
        .where((r) => r.syncStatus == AttendanceSyncStatus.rejectedLocked)
        .toList();
  }

  @override
  Future<AttendanceFlushResult> flushPendingRecords({
    required String teacherId,
    bool isManual = false,
    DateTime? now,
  }) async {
    flushCallCount++;
    final pending = getPendingOrFailedRecords();

    if (shouldFailFlush) {
      final error = flushErrorMessage ?? 'Network error pushing attendance';
      for (final r in pending) {
        storage[r.id] = r.copyWith(
          syncStatus: AttendanceSyncStatus.failed,
          syncError: error,
        );
      }
      return AttendanceFlushResult(
        totalAttempted: pending.length,
        syncedCount: 0,
        failedCount: pending.length,
        errorMessage: error,
      );
    }

    for (final r in pending) {
      storage[r.id] = r.copyWith(
        syncStatus: AttendanceSyncStatus.synced,
        syncError: null,
      );
    }

    return AttendanceFlushResult(
      totalAttempted: pending.length,
      syncedCount: pending.length,
      failedCount: 0,
    );
  }
}

