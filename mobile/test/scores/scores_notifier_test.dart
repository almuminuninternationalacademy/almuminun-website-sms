import 'dart:async';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' hide AuthState;
import 'package:almuminun_mobile/core/providers/connectivity_provider.dart';
import 'package:almuminun_mobile/features/auth/models/user_profile.dart';
import 'package:almuminun_mobile/features/auth/providers/auth_notifier.dart';
import 'package:almuminun_mobile/features/auth/providers/auth_state.dart';
import 'package:almuminun_mobile/features/scores/models/subject_score_record.dart';
import 'package:almuminun_mobile/features/scores/providers/scores_provider.dart';
import '../mocks/fake_auth_repository.dart';
import '../mocks/fake_scores_repository.dart';

class _FakeConnectivity implements Connectivity {
  final _controller = StreamController<List<ConnectivityResult>>.broadcast();
  List<ConnectivityResult> currentStatus = [ConnectivityResult.wifi];

  _FakeConnectivity();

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
  TestWidgetsFlutterBinding.ensureInitialized();

  late FakeScoresRepository fakeScoresRepository;
  late FakeAuthRepository fakeAuthRepository;
  late _FakeConnectivity fakeConnectivity;
  late ProviderContainer container;

  final teacherProfile = UserProfile(
    id: 'teacher-uuid-123',
    fullName: 'Ustadh Abubakar',
    role: 'teacher',
    jobTitle: 'Senior Mathematics Teacher',
    sectionScope: null,
  );

  setUp(() async {
    fakeScoresRepository = FakeScoresRepository();
    fakeAuthRepository = FakeAuthRepository();
    fakeConnectivity = _FakeConnectivity();

    container = ProviderContainer(
      overrides: [
        scoresRepositoryProvider.overrideWithValue(fakeScoresRepository),
        authRepositoryProvider.overrideWithValue(fakeAuthRepository),
        connectivityInstanceProvider.overrideWithValue(fakeConnectivity),
      ],
    );

    // Warm up connectivity
    container.read(connectivityProvider);
    await Future.delayed(Duration.zero);
  });

  tearDown(() {
    container.dispose();
  });

  group('ScoresNotifier State & Queue Flush Tests', () {
    test('Offline guard: flushPendingQueue does NOT call repository when offline', () async {
      fakeConnectivity.emit([ConnectivityResult.none]);
      await Future.delayed(Duration.zero);

      final notifier = container.read(scoresNotifierProvider.notifier);
      final result = await notifier.flushPendingQueue();

      expect(result.isSuccess, isFalse);
      expect(result.errorMessage, contains('offline'));
      expect(fakeScoresRepository.flushCallCount, 0);
    });

    test('Unauthenticated guard: flushPendingQueue rejects unauthenticated caller', () async {
      fakeConnectivity.emit([ConnectivityResult.wifi]);
      await Future.delayed(Duration.zero);

      final notifier = container.read(scoresNotifierProvider.notifier);
      final result = await notifier.flushPendingQueue();

      expect(result.isSuccess, isFalse);
      expect(result.errorMessage, contains('not authenticated'));
      expect(fakeScoresRepository.flushCallCount, 0);
    });

    test('Unauthenticated guard: submitScores rejects unauthenticated caller', () async {
      final notifier = container.read(scoresNotifierProvider.notifier);
      final result = await notifier.submitScores(assignmentId: 'assign-1');

      expect(result.isSuccess, isFalse);
      expect(result.errorMessage, contains('not authenticated'));
      expect(fakeScoresRepository.submitCallCount, 0);
    });

    test('Online and authenticated: flushPendingQueue executes repository and updates state', () async {
      fakeConnectivity.emit([ConnectivityResult.wifi]);
      await Future.delayed(Duration.zero);

      final authNotifier = container.read(authNotifierProvider.notifier);
      authNotifier.state = Authenticated(
        user: User(
          id: 'teacher-uuid-123',
          appMetadata: {},
          userMetadata: {},
          aud: 'authenticated',
          createdAt: '2026-10-01',
        ),
        profile: teacherProfile,
      );

      final notifier = container.read(scoresNotifierProvider.notifier);

      // Seed draft score
      await notifier.saveDraftScore(
        studentId: 'student-1',
        sectionSubjectId: 'ss-1',
        termId: 'term-1',
        classId: 'class-1',
        assignmentId: 'assign-1',
        ca1: 18,
        ca2: 19,
        exam: 55,
      );

      final result = await notifier.flushPendingQueue();

      expect(result.isSuccess, isTrue);
      expect(fakeScoresRepository.flushCallCount, 1);
      final state = container.read(scoresNotifierProvider);
      expect(state.isFlushing, isFalse);
      expect(state.lastFlushResult?.syncedCount, 1);
    });

    test('Submit scores online: succeeds and updates lastSubmissionResult', () async {
      fakeConnectivity.emit([ConnectivityResult.wifi]);
      await Future.delayed(Duration.zero);

      final authNotifier = container.read(authNotifierProvider.notifier);
      authNotifier.state = Authenticated(
        user: User(
          id: 'teacher-uuid-123',
          appMetadata: {},
          userMetadata: {},
          aud: 'authenticated',
          createdAt: '2026-10-01',
        ),
        profile: teacherProfile,
      );

      final notifier = container.read(scoresNotifierProvider.notifier);
      final result = await notifier.submitScores(assignmentId: 'assign-1');

      expect(result.isSuccess, isTrue);
      expect(result.isQueuedOffline, isFalse);
      expect(fakeScoresRepository.submitCallCount, 1);
      expect(fakeScoresRepository.submittedAssignments.contains('assign-1'), isTrue);
      expect(container.read(scoresNotifierProvider).lastSubmissionResult?.isSuccess, isTrue);
    });

    test('Submit scores offline: queues offline and reflects in state', () async {
      fakeConnectivity.emit([ConnectivityResult.none]);
      await Future.delayed(Duration.zero);

      final authNotifier = container.read(authNotifierProvider.notifier);
      authNotifier.state = Authenticated(
        user: User(
          id: 'teacher-uuid-123',
          appMetadata: {},
          userMetadata: {},
          aud: 'authenticated',
          createdAt: '2026-10-01',
        ),
        profile: teacherProfile,
      );

      final notifier = container.read(scoresNotifierProvider.notifier);
      final result = await notifier.submitScores(assignmentId: 'assign-2');

      expect(result.isSuccess, isTrue);
      expect(result.isQueuedOffline, isTrue);
      expect(fakeScoresRepository.submitCallCount, 1);
      expect(fakeScoresRepository.pendingSubmissions.contains('assign-2'), isTrue);
      expect(container.read(scoresNotifierProvider).lastSubmissionResult?.isQueuedOffline, isTrue);
    });

    test('Completeness gate: submitScores reports missing students when incomplete', () async {
      fakeConnectivity.emit([ConnectivityResult.wifi]);
      await Future.delayed(Duration.zero);

      final authNotifier = container.read(authNotifierProvider.notifier);
      authNotifier.state = Authenticated(
        user: User(
          id: 'teacher-uuid-123',
          appMetadata: {},
          userMetadata: {},
          aud: 'authenticated',
          createdAt: '2026-10-01',
        ),
        profile: teacherProfile,
      );

      fakeScoresRepository.incompleteStudentsMock = (assignmentId) => ['Zainab Lawal (ALM/2026/003)'];

      final notifier = container.read(scoresNotifierProvider.notifier);
      final result = await notifier.submitScores(assignmentId: 'assign-1');

      expect(result.isIncomplete, isTrue);
      expect(result.missingStudents, contains('Zainab Lawal (ALM/2026/003)'));
      expect(fakeScoresRepository.submittedAssignments.contains('assign-1'), isFalse);
    });

    test('Flush failure: records failure result without crashing state', () async {
      fakeConnectivity.emit([ConnectivityResult.wifi]);
      await Future.delayed(Duration.zero);

      final authNotifier = container.read(authNotifierProvider.notifier);
      authNotifier.state = Authenticated(
        user: User(
          id: 'teacher-uuid-123',
          appMetadata: {},
          userMetadata: {},
          aud: 'authenticated',
          createdAt: '2026-10-01',
        ),
        profile: teacherProfile,
      );

      fakeScoresRepository.shouldFailFlush = true;
      fakeScoresRepository.flushErrorMessage = 'Cloud database timeout';

      final notifier = container.read(scoresNotifierProvider.notifier);
      await notifier.saveDraftScore(
        studentId: 'student-1',
        sectionSubjectId: 'ss-1',
        termId: 'term-1',
        classId: 'class-1',
        assignmentId: 'assign-1',
        ca1: 15,
      );

      final result = await notifier.flushPendingQueue();

      expect(result.isSuccess, isFalse);
      expect(result.errorMessage, contains('timeout'));
      final state = container.read(scoresNotifierProvider);
      expect(state.isFlushing, isFalse);
      expect(state.lastFlushResult?.failedCount, 1);
    });

    test('Auto-flush trigger: automatically flushes queue when connectivity transitions from offline to online', () async {
      final authNotifier = container.read(authNotifierProvider.notifier);
      authNotifier.state = Authenticated(
        user: User(
          id: 'teacher-uuid-123',
          appMetadata: {},
          userMetadata: {},
          aud: 'authenticated',
          createdAt: '2026-10-01',
        ),
        profile: teacherProfile,
      );

      // Start offline
      fakeConnectivity.emit([ConnectivityResult.none]);
      await Future.delayed(const Duration(milliseconds: 10));

      final notifier = container.read(scoresNotifierProvider.notifier);

      // Save draft offline
      await notifier.saveDraftScore(
        studentId: 'student-1',
        sectionSubjectId: 'ss-1',
        termId: 'term-1',
        classId: 'class-1',
        assignmentId: 'assign-1',
        ca1: 17,
      );

      expect(fakeScoresRepository.flushCallCount, 0);

      // Reconnect online
      fakeConnectivity.emit([ConnectivityResult.wifi]);
      await Future.delayed(const Duration(milliseconds: 20));

      // Auto-flush triggered!
      expect(fakeScoresRepository.flushCallCount, 1);
    });

    test('saveDraftScore updates local repository and increments changeToken', () async {
      final notifier = container.read(scoresNotifierProvider.notifier);
      final initialToken = container.read(scoresNotifierProvider).changeToken;

      await notifier.saveDraftScore(
        studentId: 'student-10',
        sectionSubjectId: 'ss-2',
        termId: 'term-1',
        classId: 'class-2',
        assignmentId: 'assign-2',
        ca1: 19,
        ca2: 18,
        exam: 52,
      );

      final updatedToken = container.read(scoresNotifierProvider).changeToken;
      expect(updatedToken, initialToken + 1);

      final stored = fakeScoresRepository.getScoreForStudent('student-10', 'ss-2', 'term-1');
      expect(stored, isNotNull);
      expect(stored!.ca1, 19.0);
      expect(stored.ca2, 18.0);
      expect(stored.exam, 52.0);
      expect(stored.syncStatus, ScoreSyncStatus.pending);
    });
  });
}
