import 'dart:async';
import 'dart:io';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:almuminun_mobile/l10n/app_localizations.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:hive/hive.dart';
import 'package:supabase_flutter/supabase_flutter.dart' hide AuthState;
import 'package:almuminun_mobile/core/database/hive_boxes.dart';
import 'package:almuminun_mobile/core/database/hive_service.dart';
import 'package:almuminun_mobile/core/providers/connectivity_provider.dart';
import 'package:almuminun_mobile/features/academic/models/academic_context.dart';
import 'package:almuminun_mobile/features/academic/models/assigned_class.dart';
import 'package:almuminun_mobile/features/academic/models/roster_student.dart';
import 'package:almuminun_mobile/features/attendance/providers/attendance_provider.dart';
import 'package:almuminun_mobile/features/attendance/screens/attendance_screen.dart';
import 'package:almuminun_mobile/features/auth/models/user_profile.dart';
import 'package:almuminun_mobile/features/auth/providers/auth_notifier.dart';
import 'package:almuminun_mobile/features/auth/providers/auth_state.dart';
import '../mocks/fake_attendance_repository.dart';
import '../mocks/fake_auth_repository.dart';

class _FakeConnectivity implements Connectivity {
  final _controller = StreamController<List<ConnectivityResult>>.broadcast();
  final List<ConnectivityResult> initialStatus;

  _FakeConnectivity([this.initialStatus = const [ConnectivityResult.wifi]]);

  @override
  Future<List<ConnectivityResult>> checkConnectivity() async => initialStatus;

  @override
  Stream<List<ConnectivityResult>> get onConnectivityChanged => _controller.stream;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late Directory tempDir;
  late FakeAttendanceRepository fakeAttendanceRepository;
  late FakeAuthRepository fakeAuthRepository;

  final testTeacher = UserProfile(
    id: 'teacher-1',
    fullName: 'Ustadh Abubakar',
    role: 'teacher',
    jobTitle: 'Senior Arabic Teacher',
    sectionScope: null,
  );

  setUpAll(() {
    GoogleFonts.config.allowRuntimeFetching = false;
    tempDir = Directory.systemTemp.createTempSync('attendance_screen_test_');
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
  });

  Widget createAttendanceScreen({
    required NetworkStatus networkStatus,
    String? initialClassId,
  }) {
    final connectivity = _FakeConnectivity(
      networkStatus.isOnline ? [ConnectivityResult.wifi] : [ConnectivityResult.none],
    );

    return ProviderScope(
      overrides: [
        attendanceRepositoryProvider.overrideWithValue(fakeAttendanceRepository),
        authRepositoryProvider.overrideWithValue(fakeAuthRepository),
        connectivityInstanceProvider.overrideWithValue(connectivity),
        authNotifierProvider.overrideWith((ref) {
          final notifier = AuthNotifier(authRepository: fakeAuthRepository);
          notifier.state = Authenticated(
            user: User(
              id: 'teacher-1',
              appMetadata: {},
              userMetadata: {},
              aud: 'authenticated',
              createdAt: '2026-10-01',
            ),
            profile: testTeacher,
          );
          return notifier;
        }),
        connectivityProvider.overrideWith((ref) {
          final notifier = ConnectivityNotifier(connectivity: connectivity);
          notifier.setStatus(networkStatus);
          return notifier;
        }),
      ],
      child: MaterialApp(
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: AttendanceScreen(initialClassId: initialClassId),
      ),
    );
  }

  group('AttendanceScreen Widget Tests', () {
    testWidgets('renders empty state when teacher has NO Form Master classes', (tester) async {
      await tester.pumpWidget(
        createAttendanceScreen(networkStatus: NetworkStatus.online),
      );
      await tester.pumpAndSettle();

      expect(find.text('Morning Register'), findsOneWidget);
      expect(find.text('Form Master Access Required'), findsOneWidget);
      expect(find.text('Return to Home'), findsOneWidget);
    });

    testWidgets('renders roster and controls when Form Master class is assigned', (tester) async {
      await tester.runAsync(() async {
        final classesBox = Hive.box<AssignedClass>(HiveBoxes.assignedClasses);
        await classesBox.put(
          'c1',
          AssignedClass(
            id: 'c1',
            name: 'Primary 4B',
            academicSection: 'primary',
            isFormMaster: true,
          ),
        );

        final contextBox = Hive.box<ActiveAcademicContext>(HiveBoxes.academicContext);
        await contextBox.put(
          'current',
          ActiveAcademicContext(
            sessionId: 'sess-1',
            sessionLabel: '2026/2027',
            termId: 'term-1',
            termName: 'first',
          ),
        );

        final studentsBox = Hive.box<RosterStudent>(HiveBoxes.rosterStudents);
        await studentsBox.put(
          's1',
          RosterStudent(
            id: 's1',
            admissionNumber: 'ALM/2026/001',
            fullName: 'Fatima Al-Mansoor',
            classId: 'c1',
          ),
        );
        await studentsBox.put(
          's2',
          RosterStudent(
            id: 's2',
            admissionNumber: 'ALM/2026/002',
            fullName: 'Ibrahim Danjuma',
            classId: 'c1',
          ),
        );
      });

      await tester.pumpWidget(
        createAttendanceScreen(networkStatus: NetworkStatus.online),
      );
      await tester.pumpAndSettle();

      expect(find.text('Morning Register'), findsOneWidget);
      expect(find.text('Primary 4B'), findsOneWidget);
      expect(find.text('Mark All Present'), findsOneWidget);
      expect(find.text('Not Recorded'), findsOneWidget);

      expect(find.text('Fatima Al-Mansoor'), findsOneWidget);
      expect(find.text('Ibrahim Danjuma'), findsOneWidget);
      expect(find.text('ALM/2026/001'), findsOneWidget);
    });

    testWidgets('tapping Mark All Present updates all students to Present with Pending Sync status', (tester) async {
      await tester.runAsync(() async {
        final classesBox = Hive.box<AssignedClass>(HiveBoxes.assignedClasses);
        await classesBox.put(
          'c1',
          AssignedClass(
            id: 'c1',
            name: 'Primary 4B',
            academicSection: 'primary',
            isFormMaster: true,
          ),
        );

        final contextBox = Hive.box<ActiveAcademicContext>(HiveBoxes.academicContext);
        await contextBox.put(
          'current',
          ActiveAcademicContext(
            sessionId: 'sess-1',
            sessionLabel: '2026/2027',
            termId: 'term-1',
            termName: 'first',
          ),
        );

        final studentsBox = Hive.box<RosterStudent>(HiveBoxes.rosterStudents);
        await studentsBox.put(
          's1',
          RosterStudent(
            id: 's1',
            admissionNumber: 'ALM/2026/001',
            fullName: 'Fatima Al-Mansoor',
            classId: 'c1',
          ),
        );
      });

      await tester.pumpWidget(
        createAttendanceScreen(networkStatus: NetworkStatus.online),
      );
      await tester.pumpAndSettle();

      expect(find.text('Not Recorded'), findsOneWidget);

      // Tap "Mark All Present"
      await tester.tap(find.text('Mark All Present'));
      await tester.pumpAndSettle();

      // Session status now shows Pending Sync (1)
      expect(find.text('Pending Sync (1)'), findsOneWidget);
      expect(find.text('Present'), findsWidgets);
    });
  });
}
