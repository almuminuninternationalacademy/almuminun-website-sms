import 'dart:async';
import 'dart:io';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hive/hive.dart';
import 'package:supabase_flutter/supabase_flutter.dart' hide AuthState;
import 'package:almuminun_mobile/core/database/hive_service.dart';
import 'package:almuminun_mobile/core/providers/connectivity_provider.dart';
import 'package:almuminun_mobile/features/auth/models/user_profile.dart';
import 'package:almuminun_mobile/features/auth/providers/auth_notifier.dart';
import 'package:almuminun_mobile/features/auth/providers/auth_state.dart';
import 'package:almuminun_mobile/features/sync/models/sync_result.dart';
import 'package:almuminun_mobile/features/sync/providers/sync_provider.dart';
import '../mocks/fake_auth_repository.dart';
import '../mocks/fake_sync_repository.dart';

class _FakeConnectivity implements Connectivity {
  final _controller = StreamController<List<ConnectivityResult>>.broadcast();

  @override
  Future<List<ConnectivityResult>> checkConnectivity() async => [ConnectivityResult.wifi];

  @override
  Stream<List<ConnectivityResult>> get onConnectivityChanged => _controller.stream;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late Directory tempDir;
  late FakeSyncRepository fakeSyncRepository;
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

  setUpAll(() {
    tempDir = Directory.systemTemp.createTempSync('sync_notifier_test_');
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

    fakeSyncRepository = FakeSyncRepository();
    fakeAuthRepository = FakeAuthRepository();
    fakeConnectivity = _FakeConnectivity();

    container = ProviderContainer(
      overrides: [
        syncRepositoryProvider.overrideWithValue(fakeSyncRepository),
        authRepositoryProvider.overrideWithValue(fakeAuthRepository),
        connectivityInstanceProvider.overrideWithValue(fakeConnectivity),
      ],
    );
  });

  tearDown(() {
    container.dispose();
  });

  group('SyncNotifier Connectivity & State Tests', () {
    test('Offline guard: should NOT attempt network calls when offline', () async {
      // Set network to offline
      container.read(connectivityProvider.notifier).setStatus(NetworkStatus.offline);

      // Set user as authenticated
      container.read(authNotifierProvider.notifier).state = Authenticated(
        user: User(
          id: 'teacher-uuid-123',
          appMetadata: {},
          userMetadata: {},
          aud: 'authenticated',
          createdAt: '2026-10-01',
        ),
        profile: teacherProfile,
        session: null,
        formMasterClasses: ['Primary 4'],
        subjectAssignmentCount: 2,
      );

      final notifier = container.read(syncNotifierProvider.notifier);
      final result = await notifier.performSync();

      expect(result.isSuccess, isFalse);
      expect(result.errorMessage, contains('offline'));
      expect(fakeSyncRepository.syncCallCount, equals(0)); // Zero network calls!

      final state = container.read(syncNotifierProvider);
      expect(state, isA<SyncFailure>());
      expect((state as SyncFailure).error, contains('offline'));
    });

    test('Unauthenticated guard: should NOT sync if user not authenticated', () async {
      container.read(connectivityProvider.notifier).setStatus(NetworkStatus.online);
      container.read(authNotifierProvider.notifier).state = const Unauthenticated();

      final notifier = container.read(syncNotifierProvider.notifier);
      final result = await notifier.performSync();

      expect(result.isSuccess, isFalse);
      expect(fakeSyncRepository.syncCallCount, equals(0));

      final state = container.read(syncNotifierProvider);
      expect(state, isA<SyncFailure>());
      expect((state as SyncFailure).error, contains('not authenticated'));
    });

    test('Successful sync: executes repository, sets SyncSuccess, and updates timestamp', () async {
      container.read(connectivityProvider.notifier).setStatus(NetworkStatus.online);

      container.read(authNotifierProvider.notifier).state = Authenticated(
        user: User(
          id: 'teacher-uuid-123',
          appMetadata: {},
          userMetadata: {},
          aud: 'authenticated',
          createdAt: '2026-10-01',
        ),
        profile: teacherProfile,
        session: null,
        formMasterClasses: ['Primary 4'],
        subjectAssignmentCount: 3,
      );

      final notifier = container.read(syncNotifierProvider.notifier);
      final result = await notifier.performSync();

      expect(result.isSuccess, isTrue);
      expect(fakeSyncRepository.syncCallCount, equals(1));

      final state = container.read(syncNotifierProvider);
      expect(state, isA<SyncSuccess>());
      final success = state as SyncSuccess;
      expect(success.classesCount, equals(2));
      expect(success.studentsCount, equals(30));
      expect(success.assignmentsCount, equals(3));
      expect(success.metadata?.lastSyncedAt, isNotNull);
    });

    test('Sync failure from backend: transitions to SyncFailure and propagates error', () async {
      container.read(connectivityProvider.notifier).setStatus(NetworkStatus.online);

      container.read(authNotifierProvider.notifier).state = Authenticated(
        user: User(
          id: 'teacher-uuid-123',
          appMetadata: {},
          userMetadata: {},
          aud: 'authenticated',
          createdAt: '2026-10-01',
        ),
        profile: teacherProfile,
        session: null,
        formMasterClasses: [],
        subjectAssignmentCount: 0,
      );

      fakeSyncRepository.nextResult =
          SyncResult.failure('Database connection timeout');

      final notifier = container.read(syncNotifierProvider.notifier);
      final result = await notifier.performSync();

      expect(result.isSuccess, isFalse);
      expect(result.errorMessage, equals('Database connection timeout'));

      final state = container.read(syncNotifierProvider);
      expect(state, isA<SyncFailure>());
      expect((state as SyncFailure).error, equals('Database connection timeout'));
    });

    test('Sync repository throws exception: catches error and sets SyncFailure', () async {
      container.read(connectivityProvider.notifier).setStatus(NetworkStatus.online);

      container.read(authNotifierProvider.notifier).state = Authenticated(
        user: User(
          id: 'teacher-uuid-123',
          appMetadata: {},
          userMetadata: {},
          aud: 'authenticated',
          createdAt: '2026-10-01',
        ),
        profile: teacherProfile,
        session: null,
        formMasterClasses: [],
        subjectAssignmentCount: 0,
      );

      fakeSyncRepository.throwError = Exception('SocketException: Host unreachable');

      final notifier = container.read(syncNotifierProvider.notifier);
      final result = await notifier.performSync();

      expect(result.isSuccess, isFalse);
      final state = container.read(syncNotifierProvider);
      expect(state, isA<SyncFailure>());
      expect((state as SyncFailure).error, contains('SocketException'));
    });
  });
}
