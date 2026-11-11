import 'dart:async';
import 'dart:io';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hive/hive.dart';
import 'package:supabase_flutter/supabase_flutter.dart' hide AuthState;
import 'package:almuminun_mobile/core/database/hive_service.dart';
import 'package:almuminun_mobile/core/providers/connectivity_provider.dart';
import 'package:almuminun_mobile/features/attendance/models/attendance_record.dart';
import 'package:almuminun_mobile/features/attendance/providers/attendance_provider.dart';
import 'package:almuminun_mobile/features/auth/models/user_profile.dart';
import 'package:almuminun_mobile/features/auth/providers/auth_notifier.dart';
import 'package:almuminun_mobile/features/auth/providers/auth_state.dart';
import '../mocks/fake_attendance_repository.dart';
import '../mocks/fake_auth_repository.dart';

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

  late Directory tempDir;
  late FakeAttendanceRepository fakeAttendanceRepository;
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
    tempDir = Directory.systemTemp.createTempSync('attendance_notifier_test_');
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

    fakeAttendanceRepository = FakeAttendanceRepository();
    fakeAuthRepository = FakeAuthRepository();
    fakeConnectivity = _FakeConnectivity();

    container = ProviderContainer(
      overrides: [
        attendanceRepositoryProvider.overrideWithValue(fakeAttendanceRepository),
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

  group('AttendanceNotifier State & Queue Flush Tests', () {
    test('Offline guard: flushPendingQueue does NOT call repository or network when offline', () async {
      // Simulate disconnected state
      fakeConnectivity.emit([ConnectivityResult.none]);
      await Future.delayed(Duration.zero);

      final notifier = container.read(attendanceNotifierProvider.notifier);
      final result = await notifier.flushPendingQueue();

      expect(result.isSuccess, isFalse);
      expect(result.errorMessage, contains('offline'));
      expect(fakeAttendanceRepository.flushCallCount, 0);
    });

    test('Unauthenticated guard: flushPendingQueue rejects unauthenticated caller', () async {
      fakeConnectivity.emit([ConnectivityResult.wifi]);
      await Future.delayed(Duration.zero);

      final notifier = container.read(attendanceNotifierProvider.notifier);
      final result = await notifier.flushPendingQueue();

      expect(result.isSuccess, isFalse);
      expect(result.errorMessage, contains('not authenticated'));
      expect(fakeAttendanceRepository.flushCallCount, 0);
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

      final notifier = container.read(attendanceNotifierProvider.notifier);

      // Seed pending record
      await notifier.toggleAttendance(
        studentId: 'student-1',
        classId: 'class-1',
        termId: 'term-1',
        date: '2026-11-05',
        currentStatus: AttendanceStatus.absent,
      );

      final result = await notifier.flushPendingQueue();

      expect(result.isSuccess, isTrue);
      expect(fakeAttendanceRepository.flushCallCount, 1);
      final state = container.read(attendanceNotifierProvider);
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

      fakeAttendanceRepository.shouldFailFlush = true;
      fakeAttendanceRepository.flushErrorMessage = 'Cloud database connection reset';

      final notifier = container.read(attendanceNotifierProvider.notifier);
      await notifier.toggleAttendance(
        studentId: 'student-1',
        classId: 'class-1',
        termId: 'term-1',
        date: '2026-11-05',
        currentStatus: AttendanceStatus.absent,
      );

      final result = await notifier.flushPendingQueue();

      expect(result.isSuccess, isFalse);
      expect(result.errorMessage, contains('connection reset'));
      final state = container.read(attendanceNotifierProvider);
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

      final notifier = container.read(attendanceNotifierProvider.notifier);

      // Write attendance while offline
      await notifier.markAllPresent(
        studentIds: ['student-1', 'student-2'],
        classId: 'class-1',
        termId: 'term-1',
        date: '2026-11-05',
      );

      expect(fakeAttendanceRepository.flushCallCount, 0);

      // Reconnect to network: transition from offline -> online
      fakeConnectivity.emit([ConnectivityResult.wifi]);
      await Future.delayed(const Duration(milliseconds: 20));

      // Auto-flush triggered!
      expect(fakeAttendanceRepository.flushCallCount, 1);
    });

    test('toggleAttendance and markAllPresent perform local updates', () async {
      final notifier = container.read(attendanceNotifierProvider.notifier);

      await notifier.toggleAttendance(
        studentId: 'student-10',
        classId: 'class-pry-2',
        termId: 'term-1',
        date: '2026-11-05',
        currentStatus: AttendanceStatus.absent,
      );

      var records = fakeAttendanceRepository.getAttendanceForClassAndDate('class-pry-2', '2026-11-05');
      expect(records.length, 1);
      expect(records.first.status, AttendanceStatus.present);

      // Toggle again to absent
      await notifier.toggleAttendance(
        studentId: 'student-10',
        classId: 'class-pry-2',
        termId: 'term-1',
        date: '2026-11-05',
        currentStatus: AttendanceStatus.present,
      );

      records = fakeAttendanceRepository.getAttendanceForClassAndDate('class-pry-2', '2026-11-05');
      expect(records.first.status, AttendanceStatus.absent);

      // Mark all present
      await notifier.markAllPresent(
        studentIds: ['student-10', 'student-11', 'student-12'],
        classId: 'class-pry-2',
        termId: 'term-1',
        date: '2026-11-05',
      );

      records = fakeAttendanceRepository.getAttendanceForClassAndDate('class-pry-2', '2026-11-05');
      expect(records.length, 3);
      expect(records.every((r) => r.status == AttendanceStatus.present), isTrue);
    });
  });
}

