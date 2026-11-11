import 'dart:io';
import 'package:flutter_test/flutter_test.dart';
import 'package:hive/hive.dart';
import 'package:almuminun_mobile/core/database/hive_boxes.dart';
import 'package:almuminun_mobile/core/database/hive_service.dart';
import 'package:almuminun_mobile/features/remarks/models/term_remark_record.dart';
import 'package:almuminun_mobile/features/remarks/repositories/remarks_repository.dart';

void main() {
  late Directory tempDir;
  late Box<TermRemarkRecord> remarksBox;

  setUpAll(() {
    tempDir = Directory.systemTemp.createTempSync('remarks_repo_test_');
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
    remarksBox = Hive.box<TermRemarkRecord>(HiveBoxes.termRemarks);
  });

  group('HiveRemarksRepository Round-Trip & Queue Tests', () {
    test('saveRemark creates and updates local remark record in Hive', () async {
      final repository = HiveRemarksRepository(box: remarksBox);

      await repository.saveRemark(
        studentId: 'student-1',
        classId: 'class-pry-1',
        termId: 'term-1',
        remark: 'Excellent progress in Quran memorization and Arabic.',
      );

      final record = repository.getRemarkForStudent('student-1', 'term-1');
      expect(record, isNotNull);
      expect(record!.id, 'student-1-term-1');
      expect(record.studentId, 'student-1');
      expect(record.classId, 'class-pry-1');
      expect(record.termId, 'term-1');
      expect(record.remark, 'Excellent progress in Quran memorization and Arabic.');
      expect(record.syncStatus, RemarkSyncStatus.pending);
      expect(record.isPending, isTrue);

      // Update remark
      await repository.saveRemark(
        studentId: 'student-1',
        classId: 'class-pry-1',
        termId: 'term-1',
        remark: 'Outstanding performance overall.',
      );

      final updated = repository.getRemarkForStudent('student-1', 'term-1');
      expect(updated, isNotNull);
      expect(updated!.remark, 'Outstanding performance overall.');
      expect(remarksBox.length, 1, reason: 'Composite key avoids duplicate rows');
    });

    test('getRemarksForClass filters by classId and termId', () async {
      final repository = HiveRemarksRepository(box: remarksBox);

      await repository.saveRemark(
        studentId: 'student-1',
        classId: 'class-pry-1',
        termId: 'term-1',
        remark: 'Remark 1',
      );
      await repository.saveRemark(
        studentId: 'student-2',
        classId: 'class-pry-1',
        termId: 'term-1',
        remark: 'Remark 2',
      );
      await repository.saveRemark(
        studentId: 'student-3',
        classId: 'class-jss-1',
        termId: 'term-1',
        remark: 'Remark 3',
      );
      await repository.saveRemark(
        studentId: 'student-4',
        classId: 'class-pry-1',
        termId: 'term-2',
        remark: 'Remark 4',
      );

      final pryRemarks = repository.getRemarksForClass('class-pry-1', 'term-1');
      expect(pryRemarks.length, 2);
      expect(pryRemarks.map((r) => r.studentId).toSet(), {'student-1', 'student-2'});
    });

    test('flushPendingRemarks success path marks local records as synced', () async {
      final repository = HiveRemarksRepository(
        box: remarksBox,
        customUpsert: (payload) async {
          expect(payload.length, 2);
          expect(payload[0]['student_id'], 'student-1');
          expect(payload[0]['term_id'], 'term-1');
          expect(payload[0]['form_teacher_remark'], 'Remark 1');
          expect(payload[1]['student_id'], 'student-2');
          expect(payload[1]['form_teacher_remark'], 'Remark 2');
        },
      );

      await repository.saveRemark(
        studentId: 'student-1',
        classId: 'class-1',
        termId: 'term-1',
        remark: 'Remark 1',
      );
      await repository.saveRemark(
        studentId: 'student-2',
        classId: 'class-1',
        termId: 'term-1',
        remark: 'Remark 2',
      );

      expect(repository.getPendingOrFailedRemarks().length, 2);

      final flushResult = await repository.flushPendingRemarks(teacherId: 'teacher-42');
      expect(flushResult.isSuccess, isTrue);
      expect(flushResult.syncedCount, 2);
      expect(flushResult.failedCount, 0);

      // Verify records in Hive are now synced
      final stored = repository.getRemarksForClass('class-1', 'term-1');
      expect(stored.every((r) => r.isSynced), isTrue);
      expect(repository.getPendingOrFailedRemarks(), isEmpty);
    });

    test('flushPendingRemarks failure path marks records as failed without losing them', () async {
      final repository = HiveRemarksRepository(
        box: remarksBox,
        customUpsert: (payload) async {
          throw Exception('Supabase connection refused / RLS violation');
        },
      );

      await repository.saveRemark(
        studentId: 'student-1',
        classId: 'class-1',
        termId: 'term-1',
        remark: 'Good work',
      );

      final flushResult = await repository.flushPendingRemarks(teacherId: 'teacher-42');
      expect(flushResult.isSuccess, isFalse);
      expect(flushResult.failedCount, 1);
      expect(flushResult.errorMessage, contains('RLS violation'));

      // Verify record is preserved in Hive as failed
      final stored = repository.getRemarkForStudent('student-1', 'term-1');
      expect(stored, isNotNull);
      expect(stored!.isFailed, isTrue);
      expect(stored.syncError, contains('RLS violation'));
      expect(stored.remark, 'Good work');

      // Still queued for retry
      final retryQueue = repository.getPendingOrFailedRemarks();
      expect(retryQueue.length, 1);
      expect(retryQueue.first.id, 'student-1-term-1');
      expect(repository.getRejectedRemarks(), isEmpty);
    });

    test('flushPendingRemarks marks record as rejected_locked when term is locked/published', () async {
      final repository = HiveRemarksRepository(
        box: remarksBox,
        customUpsert: (payload) async {
          throw Exception('PostgrestException: term remarks locked because term is finalized');
        },
      );

      await repository.saveRemark(
        studentId: 'student-locked',
        classId: 'class-1',
        termId: 'term-locked',
        remark: 'Late remark entry',
      );

      final flushResult = await repository.flushPendingRemarks(teacherId: 'teacher-42');
      expect(flushResult.isSuccess, isFalse);
      expect(flushResult.rejectedCount, 1);
      expect(flushResult.failedCount, 0);
      expect(flushResult.errorMessage, contains('This term was published'));

      final rejectedList = repository.getRejectedRemarks();
      expect(rejectedList.length, 1);
      expect(rejectedList.first.isRejected, isTrue);
      expect(repository.getPendingOrFailedRemarks(), isEmpty);
    });

    test('flushPendingRemarks respects backoff window on automatic retry but bypasses on manual sync', () async {
      int upsertCallCount = 0;
      final repository = HiveRemarksRepository(
        box: remarksBox,
        customUpsert: (payload) async {
          upsertCallCount++;
        },
      );

      final baseTime = DateTime(2026, 11, 9, 10, 0, 0);
      final record = TermRemarkRecord(
        id: 'student-backoff-t1',
        studentId: 'student-backoff',
        classId: 'c1',
        termId: 't1',
        remark: 'Remark with backoff',
        syncStatus: RemarkSyncStatus.failed,
        updatedAt: baseTime,
        retryCount: 1,
        lastAttemptAt: baseTime,
      );
      await remarksBox.put(record.id, record);

      // Auto flush at 10s (backoff is 30s) -> skipped
      final autoResult = await repository.flushPendingRemarks(
        teacherId: 'teacher-1',
        isManual: false,
        now: baseTime.add(const Duration(seconds: 10)),
      );
      expect(autoResult.totalAttempted, 0);
      expect(upsertCallCount, 0);

      // Manual flush at 10s -> executes immediately
      final manualResult = await repository.flushPendingRemarks(
        teacherId: 'teacher-1',
        isManual: true,
        now: baseTime.add(const Duration(seconds: 10)),
      );
      expect(manualResult.totalAttempted, 1);
      expect(manualResult.syncedCount, 1);
      expect(upsertCallCount, 1);
      expect(remarksBox.get(record.id)!.isSynced, isTrue);
    });

    test('HiveService.clearAllBoxes clears term remarks box', () async {
      final repository = HiveRemarksRepository(box: remarksBox);

      await repository.saveRemark(
        studentId: 'student-1',
        classId: 'class-1',
        termId: 'term-1',
        remark: 'Remark text',
      );
      expect(remarksBox.values.length, 1);

      await HiveService.clearAllBoxes();
      expect(remarksBox.values.length, 0);
    });
  });
}

