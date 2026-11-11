import 'dart:async';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' hide AuthState;
import 'package:almuminun_mobile/core/providers/connectivity_provider.dart';
import 'package:almuminun_mobile/features/auth/models/user_profile.dart';
import 'package:almuminun_mobile/features/auth/providers/auth_notifier.dart';
import 'package:almuminun_mobile/features/auth/providers/auth_state.dart';
import 'package:almuminun_mobile/features/remarks/providers/remarks_provider.dart';
import '../mocks/fake_auth_repository.dart';
import '../mocks/fake_remarks_repository.dart';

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

  late FakeRemarksRepository fakeRemarksRepository;
  late FakeAuthRepository fakeAuthRepository;
  late _FakeConnectivity fakeConnectivity;
  late ProviderContainer container;

  final teacherProfile = UserProfile(
    id: 'teacher-uuid-123',
    fullName: 'Ustadh Abubakar',
    role: 'teacher',
    jobTitle: 'Senior Arabic Teacher',
    sectionScope: null,
  );

  setUp(() async {
    fakeRemarksRepository = FakeRemarksRepository();
    fakeAuthRepository = FakeAuthRepository();
    fakeConnectivity = _FakeConnectivity();

    container = ProviderContainer(
      overrides: [
        remarksRepositoryProvider.overrideWithValue(fakeRemarksRepository),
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

  group('RemarksNotifier State & Queue Flush Tests', () {
    test('Offline guard: flushPendingQueue does NOT call repository or network when offline', () async {
      fakeConnectivity.emit([ConnectivityResult.none]);
      await Future.delayed(Duration.zero);

      final notifier = container.read(remarksNotifierProvider.notifier);
      final result = await notifier.flushPendingQueue();

      expect(result.isSuccess, isFalse);
      expect(result.errorMessage, contains('offline'));
      expect(fakeRemarksRepository.flushCallCount, 0);
    });

    test('Unauthenticated guard: flushPendingQueue rejects unauthenticated caller', () async {
      fakeConnectivity.emit([ConnectivityResult.wifi]);
      await Future.delayed(Duration.zero);

      final notifier = container.read(remarksNotifierProvider.notifier);
      final result = await notifier.flushPendingQueue();

      expect(result.isSuccess, isFalse);
      expect(result.errorMessage, contains('not authenticated'));
      expect(fakeRemarksRepository.flushCallCount, 0);
    });

    test('Online and authenticated: flushPendingQueue executes repository and updates state', () async {
      fakeConnectivity.emit([ConnectivityResult.wifi]);
      await Future.delayed(Duration.zero);

      // Authenticate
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

      final notifier = container.read(remarksNotifierProvider.notifier);

      // Seed pending record
      await notifier.saveRemark(
        studentId: 'student-1',
        classId: 'class-1',
        termId: 'term-1',
        remark: 'Great dedication to learning.',
      );

      final result = await notifier.flushPendingQueue();

      expect(result.isSuccess, isTrue);
      expect(fakeRemarksRepository.flushCallCount, 1);
      final state = container.read(remarksNotifierProvider);
      expect(state.isFlushing, isFalse);
      expect(state.lastFlushResult?.syncedCount, 1);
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

      fakeRemarksRepository.shouldFailFlush = true;
      fakeRemarksRepository.flushErrorMessage = 'Cloud database connection reset';

      final notifier = container.read(remarksNotifierProvider.notifier);
      await notifier.saveRemark(
        studentId: 'student-1',
        classId: 'class-1',
        termId: 'term-1',
        remark: 'Draft remark',
      );

      final result = await notifier.flushPendingQueue();

      expect(result.isSuccess, isFalse);
      expect(result.errorMessage, contains('connection reset'));
      final state = container.read(remarksNotifierProvider);
      expect(state.isFlushing, isFalse);
      expect(state.lastFlushResult?.failedCount, 1);
    });

    test('Auto-flush trigger: automatically flushes queue when connectivity transitions from offline to online', () async {
      // Authenticate teacher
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

      // Start in offline mode
      fakeConnectivity.emit([ConnectivityResult.none]);
      await Future.delayed(const Duration(milliseconds: 10));

      final notifier = container.read(remarksNotifierProvider.notifier);

      // Write remark while offline
      await notifier.saveRemark(
        studentId: 'student-1',
        classId: 'class-1',
        termId: 'term-1',
        remark: 'Written offline',
      );

      expect(fakeRemarksRepository.flushCallCount, 0);

      // Reconnect to network: transition from offline -> online
      fakeConnectivity.emit([ConnectivityResult.wifi]);
      await Future.delayed(const Duration(milliseconds: 20));

      // Auto-flush triggered!
      expect(fakeRemarksRepository.flushCallCount, 1);
    });

    test('saveRemark performs local update and increments changeToken', () async {
      final notifier = container.read(remarksNotifierProvider.notifier);

      final initialToken = container.read(remarksNotifierProvider).changeToken;

      await notifier.saveRemark(
        studentId: 'student-10',
        classId: 'class-pry-2',
        termId: 'term-1',
        remark: 'Fluent Arabic reader.',
      );

      final updatedToken = container.read(remarksNotifierProvider).changeToken;
      expect(updatedToken, initialToken + 1);

      final stored = fakeRemarksRepository.getRemarkForStudent('student-10', 'term-1');
      expect(stored, isNotNull);
      expect(stored!.remark, 'Fluent Arabic reader.');
      expect(stored.syncStatus, 'pending');
    });
  });
}

