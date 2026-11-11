import 'dart:io';
import 'package:flutter_test/flutter_test.dart';
import 'package:hive/hive.dart';
import 'package:almuminun_mobile/core/database/hive_boxes.dart';
import 'package:almuminun_mobile/core/database/hive_service.dart';
import 'package:almuminun_mobile/features/attendance/models/attendance_record.dart';
import 'package:almuminun_mobile/features/attendance/repositories/attendance_repository.dart';

void main() {
  late Directory tempDir;
  late Box<AttendanceRecord> attendanceBox;

  setUpAll(() {
    tempDir = Directory.systemTemp.createTempSync('attendance_repo_test_');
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
    attendanceBox = Hive.box<AttendanceRecord>(HiveBoxes.attendanceRecords);
  });

  group('HiveAttendanceRepository Round-Trip & Queue Tests', () {
    test('saveAttendanceMark creates and updates local attendance record in Hive', () async {
      final repository = HiveAttendanceRepository(box: attendanceBox);

      await repository.saveAttendanceMark(
        studentId: 'student-1',
        classId: 'class-pry-1',
        termId: 'term-1',
        date: '2026-11-05',
        status: AttendanceStatus.present,
      );

      final records = repository.getAttendanceForClassAndDate('class-pry-1', '2026-11-05');
      expect(records.length, 1);
      final r = records.first;
      expect(r.id, 'student-1-2026-11-05');
      expect(r.studentId, 'student-1');
      expect(r.classId, 'class-pry-1');
      expect(r.termId, 'term-1');
      expect(r.date, '2026-11-05');
      expect(r.status, AttendanceStatus.present);
      expect(r.syncStatus, AttendanceSyncStatus.pending);
      expect(r.isPending, isTrue);

      // Update to absent
      await repository.saveAttendanceMark(
        studentId: 'student-1',
        classId: 'class-pry-1',
        termId: 'term-1',
        date: '2026-11-05',
        status: AttendanceStatus.absent,
      );

      final updated = repository.getAttendanceForClassAndDate('class-pry-1', '2026-11-05');
      expect(updated.length, 1);
      expect(updated.first.status, AttendanceStatus.absent);
      expect(updated.first.isAbsent, isTrue);
    });

    test('markAllPresent marks all given students as present with pending sync status', () async {
      final repository = HiveAttendanceRepository(box: attendanceBox);

      final studentIds = ['student-1', 'student-2', 'student-3'];

      await repository.markAllPresent(
        studentIds: studentIds,
        classId: 'class-jss-1',
        termId: 'term-1',
        date: '2026-11-05',
      );

      final records = repository.getAttendanceForClassAndDate('class-jss-1', '2026-11-05');
      expect(records.length, 3);
      for (final r in records) {
        expect(r.status, AttendanceStatus.present);
        expect(r.syncStatus, AttendanceSyncStatus.pending);
        expect(r.isPending, isTrue);
      }
    });

    test('flushPendingRecords success path marks local records as synced', () async {
      final repository = HiveAttendanceRepository(
        box: attendanceBox,
        customUpsert: (payload) async {
          expect(payload.length, 2);
          expect(payload[0]['student_id'], 'student-1');
          expect(payload[0]['recorded_by'], 'teacher-42');
          expect(payload[1]['student_id'], 'student-2');
        },
      );

      await repository.saveAttendanceMark(
        studentId: 'student-1',
        classId: 'class-1',
        termId: 'term-1',
        date: '2026-11-05',
        status: AttendanceStatus.present,
      );
      await repository.saveAttendanceMark(
        studentId: 'student-2',
        classId: 'class-1',
        termId: 'term-1',
        date: '2026-11-05',
        status: AttendanceStatus.absent,
      );

      expect(repository.getPendingOrFailedRecords().length, 2);

      final flushResult = await repository.flushPendingRecords(teacherId: 'teacher-42');
      expect(flushResult.isSuccess, isTrue);
      expect(flushResult.syncedCount, 2);
      expect(flushResult.failedCount, 0);

      // Verify records in Hive are now synced
      final stored = repository.getAttendanceForClassAndDate('class-1', '2026-11-05');
      expect(stored.every((r) => r.isSynced), isTrue);
      expect(repository.getPendingOrFailedRecords(), isEmpty);
    });

    test('flushPendingRecords failure path marks records as failed without losing them', () async {
      final repository = HiveAttendanceRepository(
        box: attendanceBox,
        customUpsert: (payload) async {
          throw Exception('PostgreSQL RLS violation / Network timeout');
        },
      );

      await repository.saveAttendanceMark(
        studentId: 'student-1',
        classId: 'class-1',
        termId: 'term-1',
        date: '2026-11-05',
        status: AttendanceStatus.present,
      );

      final flushResult = await repository.flushPendingRecords(teacherId: 'teacher-42');
      expect(flushResult.isSuccess, isFalse);
      expect(flushResult.failedCount, 1);
      expect(flushResult.errorMessage, contains('RLS violation'));

      // Verify record is preserved in Hive as failed
      final stored = repository.getAttendanceForClassAndDate('class-1', '2026-11-05');
      expect(stored.length, 1);
      final failedRecord = stored.first;
      expect(failedRecord.isFailed, isTrue);
      expect(failedRecord.syncError, contains('RLS violation'));

      // Still queued for subsequent retry
      final retryQueue = repository.getPendingOrFailedRecords();
      expect(retryQueue.length, 1);
      expect(retryQueue.first.id, 'student-1-2026-11-05');
      expect(repository.getRejectedRecords(), isEmpty);
    });

    test('flushPendingRecords marks record as rejected_locked when term is locked/published', () async {
      final repository = HiveAttendanceRepository(
        box: attendanceBox,
        customUpsert: (payload) async {
          throw Exception('PostgrestException: Cannot submit: this class term is already published.');
        },
      );

      await repository.saveAttendanceMark(
        studentId: 'student-locked',
        classId: 'class-1',
        termId: 'term-published',
        date: '2026-11-05',
        status: AttendanceStatus.present,
      );

      final flushResult = await repository.flushPendingRecords(teacherId: 'teacher-42');
      expect(flushResult.isSuccess, isFalse);
      expect(flushResult.rejectedCount, 1);
      expect(flushResult.failedCount, 0);
      expect(flushResult.errorMessage, contains('This term was published'));

      // Verify record is terminal rejected_locked
      final rejectedList = repository.getRejectedRecords();
      expect(rejectedList.length, 1);
      expect(rejectedList.first.isRejected, isTrue);
      expect(rejectedList.first.syncError, contains('This term was published before your device could sync'));

      // Must be excluded from retry queue
      expect(repository.getPendingOrFailedRecords(), isEmpty);
    });

    test('flushPendingRecords respects backoff window on automatic retry but bypasses on manual sync', () async {
      int upsertCallCount = 0;
      final repository = HiveAttendanceRepository(
        box: attendanceBox,
        customUpsert: (payload) async {
          upsertCallCount++;
        },
      );

      // Pre-seed a failed record with retryCount = 1, attempted 10 seconds ago
      final baseTime = DateTime(2026, 11, 9, 10, 0, 0);
      final record = AttendanceRecord(
        id: 'student-backoff-2026-11-09',
        studentId: 'student-backoff',
        classId: 'c1',
        termId: 't1',
        date: '2026-11-09',
        status: AttendanceStatus.present,
        syncStatus: AttendanceSyncStatus.failed,
        updatedAt: baseTime,
        retryCount: 1,
        lastAttemptAt: baseTime,
      );
      await attendanceBox.put(record.id, record);

      // 1. Automatic flush at baseTime + 10s (backoff is 30s) -> should be skipped!
      final autoResult = await repository.flushPendingRecords(
        teacherId: 'teacher-1',
        isManual: false,
        now: baseTime.add(const Duration(seconds: 10)),
      );
      expect(autoResult.totalAttempted, 0);
      expect(upsertCallCount, 0);

      // 2. Manual flush at baseTime + 10s -> bypasses backoff and attempts immediately!
      final manualResult = await repository.flushPendingRecords(
        teacherId: 'teacher-1',
        isManual: true,
        now: baseTime.add(const Duration(seconds: 10)),
      );
      expect(manualResult.totalAttempted, 1);
      expect(manualResult.syncedCount, 1);
      expect(upsertCallCount, 1);

      final synced = attendanceBox.get(record.id);
      expect(synced!.isSynced, isTrue);
      expect(synced.retryCount, 0);
    });

    test('HiveService.clearAllBoxes clears attendance box', () async {
      final repository = HiveAttendanceRepository(box: attendanceBox);

      await repository.saveAttendanceMark(
        studentId: 'student-1',
        classId: 'class-1',
        termId: 'term-1',
        date: '2026-11-05',
        status: AttendanceStatus.present,
      );
      expect(attendanceBox.values.length, 1);

      await HiveService.clearAllBoxes();
      expect(attendanceBox.values.length, 0);
    });
  });
}

