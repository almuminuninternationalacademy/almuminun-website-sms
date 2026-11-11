import 'package:hive/hive.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../../../core/database/hive_boxes.dart';
import '../../../core/sync/sync_backoff_policy.dart';
import '../models/attendance_flush_result.dart';
import '../models/attendance_record.dart';

abstract class AttendanceRepository {
  List<AttendanceRecord> getAttendanceForClassAndDate(String classId, String date);

  Future<void> saveAttendanceMark({
    required String studentId,
    required String classId,
    required String termId,
    required String date,
    required String status,
  });

  Future<void> markAllPresent({
    required List<String> studentIds,
    required String classId,
    required String termId,
    required String date,
  });

  List<AttendanceRecord> getPendingOrFailedRecords();

  List<AttendanceRecord> getRejectedRecords();

  Future<AttendanceFlushResult> flushPendingRecords({
    required String teacherId,
    bool isManual = false,
    DateTime? now,
  });
}

class HiveAttendanceRepository implements AttendanceRepository {
  final Box<AttendanceRecord> _box;
  final SupabaseClient? _supabase;
  final Future<void> Function(List<Map<String, dynamic>> payload)? _customUpsert;

  HiveAttendanceRepository({
    Box<AttendanceRecord>? box,
    SupabaseClient? supabase,
    Future<void> Function(List<Map<String, dynamic>> payload)? customUpsert,
  })  : _box = box ?? Hive.box<AttendanceRecord>(HiveBoxes.attendanceRecords),
        _supabase = supabase,
        _customUpsert = customUpsert;

  @override
  List<AttendanceRecord> getAttendanceForClassAndDate(String classId, String date) {
    return _box.values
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
    final record = AttendanceRecord(
      id: key,
      studentId: studentId,
      classId: classId,
      termId: termId,
      date: date,
      status: status,
      syncStatus: AttendanceSyncStatus.pending,
      updatedAt: DateTime.now(),
      syncError: null,
      retryCount: 0,
      lastAttemptAt: null,
    );
    await _box.put(key, record);
  }

  @override
  Future<void> markAllPresent({
    required List<String> studentIds,
    required String classId,
    required String termId,
    required String date,
  }) async {
    final now = DateTime.now();
    final Map<String, AttendanceRecord> entries = {};

    for (final studentId in studentIds) {
      final key = '$studentId-$date';
      entries[key] = AttendanceRecord(
        id: key,
        studentId: studentId,
        classId: classId,
        termId: termId,
        date: date,
        status: AttendanceStatus.present,
        syncStatus: AttendanceSyncStatus.pending,
        updatedAt: now,
        syncError: null,
        retryCount: 0,
        lastAttemptAt: null,
      );
    }

    if (entries.isNotEmpty) {
      await _box.putAll(entries);
    }
  }

  @override
  List<AttendanceRecord> getPendingOrFailedRecords() {
    return _box.values
        .where((r) =>
            r.syncStatus == AttendanceSyncStatus.pending ||
            r.syncStatus == AttendanceSyncStatus.failed)
        .toList();
  }

  @override
  List<AttendanceRecord> getRejectedRecords() {
    return _box.values
        .where((r) => r.syncStatus == AttendanceSyncStatus.rejectedLocked)
        .toList();
  }

  @override
  Future<AttendanceFlushResult> flushPendingRecords({
    required String teacherId,
    bool isManual = false,
    DateTime? now,
  }) async {
    final allPending = getPendingOrFailedRecords();
    if (allPending.isEmpty) {
      return const AttendanceFlushResult(
        totalAttempted: 0,
        syncedCount: 0,
        failedCount: 0,
        rejectedCount: 0,
      );
    }

    final toFlush = allPending.where((r) {
      return SyncBackoffPolicy.shouldAttempt(
        retryCount: r.retryCount,
        lastAttemptAt: r.lastAttemptAt,
        isManual: isManual,
        now: now,
      );
    }).toList();

    if (toFlush.isEmpty) {
      return const AttendanceFlushResult(
        totalAttempted: 0,
        syncedCount: 0,
        failedCount: 0,
        rejectedCount: 0,
      );
    }

    final attemptTime = now ?? DateTime.now();

    try {
      final payload = toFlush.map((r) => r.toSupabaseMap(teacherId)).toList();

      if (_customUpsert != null) {
        await _customUpsert(payload);
      } else {
        SupabaseClient supabase;
        if (_supabase != null) {
          supabase = _supabase;
        } else {
          try {
            supabase = Supabase.instance.client;
          } catch (_) {
            return AttendanceFlushResult(
              totalAttempted: toFlush.length,
              syncedCount: 0,
              failedCount: toFlush.length,
              rejectedCount: 0,
              errorMessage: 'Supabase client is not initialized',
            );
          }
        }

        await supabase
            .from('attendance')
            .upsert(payload, onConflict: 'student_id, date');
      }

      // Update all processed records to synced with reset retry counters
      final Map<String, AttendanceRecord> syncedEntries = {};
      for (final r in toFlush) {
        syncedEntries[r.id] = r.copyWith(
          syncStatus: AttendanceSyncStatus.synced,
          syncError: null,
          retryCount: 0,
          lastAttemptAt: null,
        );
      }
      await _box.putAll(syncedEntries);

      return AttendanceFlushResult(
        totalAttempted: toFlush.length,
        syncedCount: toFlush.length,
        failedCount: 0,
        rejectedCount: 0,
      );
    } catch (e) {
      final isLocked = SyncBackoffPolicy.isTermLockedError(e);

      if (isLocked) {
        // Terminal state: Term was published or locked; reject further retries
        final friendlyMsg =
            SyncBackoffPolicy.getTerminalLockedMessage('attendance record');
        final Map<String, AttendanceRecord> rejectedEntries = {};
        for (final r in toFlush) {
          rejectedEntries[r.id] = r.copyWith(
            syncStatus: AttendanceSyncStatus.rejectedLocked,
            syncError: friendlyMsg,
            lastAttemptAt: attemptTime,
          );
        }
        await _box.putAll(rejectedEntries);

        return AttendanceFlushResult(
          totalAttempted: toFlush.length,
          syncedCount: 0,
          failedCount: 0,
          rejectedCount: toFlush.length,
          errorMessage: friendlyMsg,
        );
      } else {
        // Transient failure: increment retry count and apply backoff on next cycle
        final Map<String, AttendanceRecord> failedEntries = {};
        for (final r in toFlush) {
          failedEntries[r.id] = r.copyWith(
            syncStatus: AttendanceSyncStatus.failed,
            syncError: e.toString(),
            retryCount: r.retryCount + 1,
            lastAttemptAt: attemptTime,
          );
        }
        await _box.putAll(failedEntries);

        return AttendanceFlushResult(
          totalAttempted: toFlush.length,
          syncedCount: 0,
          failedCount: toFlush.length,
          rejectedCount: 0,
          errorMessage: e.toString(),
        );
      }
    }
  }
}


