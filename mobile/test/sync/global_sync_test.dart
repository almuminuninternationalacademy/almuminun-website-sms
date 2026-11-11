import 'dart:async';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' hide AuthState;
import 'package:almuminun_mobile/core/providers/connectivity_provider.dart';
import 'package:almuminun_mobile/features/attendance/providers/attendance_provider.dart';
import 'package:almuminun_mobile/features/auth/models/user_profile.dart';
import 'package:almuminun_mobile/features/auth/providers/auth_notifier.dart';
import 'package:almuminun_mobile/features/auth/providers/auth_state.dart';
import 'package:almuminun_mobile/features/remarks/providers/remarks_provider.dart';
import 'package:almuminun_mobile/features/scores/providers/scores_provider.dart';
import 'package:almuminun_mobile/features/sync/models/queue_sync_status.dart';
import 'package:almuminun_mobile/features/sync/providers/global_sync_provider.dart';

import '../mocks/fake_attendance_repository.dart';
import '../mocks/fake_remarks_repository.dart';
import '../mocks/fake_scores_repository.dart';

class _FakeConnectivity implements Connectivity {
  final _controller = StreamController<List<ConnectivityResult>>.broadcast();
  List<ConnectivityResult> currentStatus = [ConnectivityResult.wifi];

  _FakeConnectivity([bool isOnline = true]) {
    currentStatus = isOnline ? [ConnectivityResult.wifi] : [ConnectivityResult.none];
  }

  @override
  Future<List<ConnectivityResult>> checkConnectivity() async => currentStatus;

  @override
  Stream<List<ConnectivityResult>> get onConnectivityChanged => _controller.stream;

  void emit(List<ConnectivityResult> status) {
    currentStatus = status;
    _controller.add(status);
  }
}

void main() {
  group('CrossQueueSyncStatus Model', () {
    test('correctly aggregates counts across all three queues', () {
      const status = CrossQueueSyncStatus(
        attendance: QueueItemCount(pending: 2, failed: 1, rejected: 0),
        remarks: QueueItemCount(pending: 1, failed: 0, rejected: 1),
        scores: QueueItemCount(pending: 3, failed: 2, rejected: 2),
      );

      expect(status.totalPending, 6);
      expect(status.totalFailed, 3);
      expect(status.totalRejected, 3);
      expect(status.totalOutstanding, 12);
      expect(status.totalRetryable, 9);
      expect(status.hasOutstanding, isTrue);
      expect(status.hasRetryable, isTrue);
      expect(status.hasRejections, isTrue);
    });

    test('empty status reports zero and false for flags', () {
      const status = CrossQueueSyncStatus();

      expect(status.totalPending, 0);
      expect(status.totalFailed, 0);
      expect(status.totalRejected, 0);
      expect(status.totalOutstanding, 0);
      expect(status.hasOutstanding, isFalse);
      expect(status.hasRejections, isFalse);
    });
  });

  group('GlobalSyncNotifier', () {
    late FakeAttendanceRepository fakeAttendanceRepo;
    late FakeRemarksRepository fakeRemarksRepo;
    late FakeScoresRepository fakeScoresRepo;
    late _FakeConnectivity fakeConnectivity;

    final testTeacher = UserProfile(
      id: 'teacher-101',
      fullName: 'Teacher One',
      role: 'teacher',
      jobTitle: 'Senior Islamic Studies Teacher',
      sectionScope: null,
    );

    final testUser = User(
      id: 'teacher-101',
      appMetadata: {},
      userMetadata: {},
      aud: 'authenticated',
      createdAt: DateTime.now().toIso8601String(),
    );

    ProviderContainer createContainer({bool isOnline = true, bool isAuthenticated = true}) {
      fakeAttendanceRepo = FakeAttendanceRepository();
      fakeRemarksRepo = FakeRemarksRepository();
      fakeScoresRepo = FakeScoresRepository();
      fakeConnectivity = _FakeConnectivity(isOnline);

      final container = ProviderContainer(
        overrides: [
          attendanceRepositoryProvider.overrideWithValue(fakeAttendanceRepo),
          remarksRepositoryProvider.overrideWithValue(fakeRemarksRepo),
          scoresRepositoryProvider.overrideWithValue(fakeScoresRepo),
          connectivityProvider.overrideWith(
            (ref) => ConnectivityNotifier(connectivity: fakeConnectivity),
          ),
          authNotifierProvider.overrideWith(
            (ref) => _StubAuthNotifier(
              isAuthenticated
                  ? Authenticated(user: testUser, profile: testTeacher)
                  : const Unauthenticated(),
            ),
          ),
        ],
      );

      return container;
    }

    test('offline guard stops execution without calling repository flushes', () async {
      final container = createContainer(isOnline: false);
      container.read(connectivityProvider.notifier).setStatus(NetworkStatus.offline);

      final notifier = container.read(globalSyncNotifierProvider.notifier);

      final result = await notifier.syncEverything();

      expect(result.isSuccess, isFalse);
      expect(result.errorMessage, contains('offline'));
      expect(fakeAttendanceRepo.flushCallCount, 0);
      expect(fakeRemarksRepo.flushCallCount, 0);
      expect(fakeScoresRepo.flushCallCount, 0);
    });

    test('unauthenticated guard returns auth error without calling repositories', () async {
      final container = createContainer(isAuthenticated: false);
      final notifier = container.read(globalSyncNotifierProvider.notifier);

      final result = await notifier.syncEverything();

      expect(result.isSuccess, isFalse);
      expect(result.errorMessage, contains('not authenticated'));
      expect(fakeAttendanceRepo.flushCallCount, 0);
      expect(fakeRemarksRepo.flushCallCount, 0);
      expect(fakeScoresRepo.flushCallCount, 0);
    });

    test('online and authenticated flushes all three queues in sequence with isManual: true', () async {
      final container = createContainer(isOnline: true, isAuthenticated: true);

      // Prepopulate pending items in fake repositories
      await fakeAttendanceRepo.saveAttendanceMark(
        studentId: 's1',
        classId: 'c1',
        termId: 't1',
        date: '2026-11-09',
        status: 'present',
      );
      await fakeRemarksRepo.saveRemark(
        studentId: 's1',
        classId: 'c1',
        termId: 't1',
        remark: 'Excellent student',
      );
      await fakeScoresRepo.saveDraftScore(
        studentId: 's1',
        sectionSubjectId: 'ss1',
        termId: 't1',
        classId: 'c1',
        assignmentId: 'a1',
        ca1: 18,
        ca2: 19,
        exam: 55,
      );

      final notifier = container.read(globalSyncNotifierProvider.notifier);
      final result = await notifier.syncEverything();

      expect(result.isSuccess, isTrue);
      expect(result.totalAttempted, 3);
      expect(result.syncedCount, 3);
      expect(result.failedCount, 0);
      expect(result.rejectedCount, 0);
      expect(fakeAttendanceRepo.flushCallCount, 1);
      expect(fakeRemarksRepo.flushCallCount, 1);
      expect(fakeScoresRepo.flushCallCount, 1);
    });
  });
}

class _StubAuthNotifier extends StateNotifier<AuthState> implements AuthNotifier {
  _StubAuthNotifier(super.state);

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}
