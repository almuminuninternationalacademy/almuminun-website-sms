import 'package:hive/hive.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../../../core/database/hive_boxes.dart';
import '../../../core/sync/sync_backoff_policy.dart';
import '../models/remark_flush_result.dart';
import '../models/term_remark_record.dart';

abstract class RemarksRepository {
  TermRemarkRecord? getRemarkForStudent(String studentId, String termId);

  List<TermRemarkRecord> getRemarksForClass(String classId, String termId);

  Future<void> saveRemark({
    required String studentId,
    required String classId,
    required String termId,
    required String remark,
  });

  List<TermRemarkRecord> getPendingOrFailedRemarks();

  List<TermRemarkRecord> getRejectedRemarks();

  Future<RemarkFlushResult> flushPendingRemarks({
    required String teacherId,
    bool isManual = false,
    DateTime? now,
  });
}

class HiveRemarksRepository implements RemarksRepository {
  final Box<TermRemarkRecord> _box;
  final SupabaseClient? _supabase;
  final Future<void> Function(List<Map<String, dynamic>> payload)? _customUpsert;

  HiveRemarksRepository({
    Box<TermRemarkRecord>? box,
    SupabaseClient? supabase,
    Future<void> Function(List<Map<String, dynamic>> payload)? customUpsert,
  })  : _box = box ?? Hive.box<TermRemarkRecord>(HiveBoxes.termRemarks),
        _supabase = supabase,
        _customUpsert = customUpsert;

  @override
  TermRemarkRecord? getRemarkForStudent(String studentId, String termId) {
    final key = '$studentId-$termId';
    return _box.get(key);
  }

  @override
  List<TermRemarkRecord> getRemarksForClass(String classId, String termId) {
    return _box.values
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
    final record = TermRemarkRecord(
      id: key,
      studentId: studentId,
      classId: classId,
      termId: termId,
      remark: remark,
      syncStatus: RemarkSyncStatus.pending,
      updatedAt: DateTime.now(),
      syncError: null,
      retryCount: 0,
      lastAttemptAt: null,
    );
    await _box.put(key, record);
  }

  @override
  List<TermRemarkRecord> getPendingOrFailedRemarks() {
    return _box.values
        .where((r) =>
            r.syncStatus == RemarkSyncStatus.pending ||
            r.syncStatus == RemarkSyncStatus.failed)
        .toList();
  }

  @override
  List<TermRemarkRecord> getRejectedRemarks() {
    return _box.values
        .where((r) => r.syncStatus == RemarkSyncStatus.rejectedLocked)
        .toList();
  }

  @override
  Future<RemarkFlushResult> flushPendingRemarks({
    required String teacherId,
    bool isManual = false,
    DateTime? now,
  }) async {
    final allPending = getPendingOrFailedRemarks();
    if (allPending.isEmpty) {
      return const RemarkFlushResult(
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
      return const RemarkFlushResult(
        totalAttempted: 0,
        syncedCount: 0,
        failedCount: 0,
        rejectedCount: 0,
      );
    }

    final attemptTime = now ?? DateTime.now();

    try {
      final payload = toFlush.map((r) => r.toSupabaseMap()).toList();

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
            return RemarkFlushResult(
              totalAttempted: toFlush.length,
              syncedCount: 0,
              failedCount: toFlush.length,
              rejectedCount: 0,
              errorMessage: 'Supabase client is not initialized',
            );
          }
        }

        await supabase
            .from('class_term_remarks')
            .upsert(payload, onConflict: 'student_id, term_id');
      }

      // Mark attempted records as synced with reset retry counters
      final Map<String, TermRemarkRecord> syncedEntries = {};
      for (final r in toFlush) {
        syncedEntries[r.id] = r.copyWith(
          syncStatus: RemarkSyncStatus.synced,
          syncError: null,
          retryCount: 0,
          lastAttemptAt: null,
        );
      }
      await _box.putAll(syncedEntries);

      return RemarkFlushResult(
        totalAttempted: toFlush.length,
        syncedCount: toFlush.length,
        failedCount: 0,
        rejectedCount: 0,
      );
    } catch (e) {
      final isLocked = SyncBackoffPolicy.isTermLockedError(e);

      if (isLocked) {
        // Terminal state: Term locked/published
        final friendlyMsg =
            SyncBackoffPolicy.getTerminalLockedMessage('term remark');
        final Map<String, TermRemarkRecord> rejectedEntries = {};
        for (final r in toFlush) {
          rejectedEntries[r.id] = r.copyWith(
            syncStatus: RemarkSyncStatus.rejectedLocked,
            syncError: friendlyMsg,
            lastAttemptAt: attemptTime,
          );
        }
        await _box.putAll(rejectedEntries);

        return RemarkFlushResult(
          totalAttempted: toFlush.length,
          syncedCount: 0,
          failedCount: 0,
          rejectedCount: toFlush.length,
          errorMessage: friendlyMsg,
        );
      } else {
        // Transient error: increment retry count
        final Map<String, TermRemarkRecord> failedEntries = {};
        for (final r in toFlush) {
          failedEntries[r.id] = r.copyWith(
            syncStatus: RemarkSyncStatus.failed,
            syncError: e.toString(),
            retryCount: r.retryCount + 1,
            lastAttemptAt: attemptTime,
          );
        }
        await _box.putAll(failedEntries);

        return RemarkFlushResult(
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


