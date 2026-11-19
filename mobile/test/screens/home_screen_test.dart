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
import 'package:almuminun_mobile/features/academic/models/teacher_subject_assignment.dart';
import 'package:almuminun_mobile/features/auth/models/user_profile.dart';
import 'package:almuminun_mobile/features/auth/providers/auth_notifier.dart';
import 'package:almuminun_mobile/features/auth/providers/auth_state.dart';
import 'package:almuminun_mobile/features/home/screens/home_screen.dart';
import 'package:almuminun_mobile/features/sync/models/sync_metadata.dart';
import 'package:almuminun_mobile/features/sync/providers/sync_provider.dart';
import '../mocks/fake_auth_repository.dart';
import '../mocks/fake_sync_repository.dart';

class _FakeConnectivity implements Connectivity {
  final List<ConnectivityResult> results;
  _FakeConnectivity([this.results = const [ConnectivityResult.wifi]]);

  final _controller = StreamController<List<ConnectivityResult>>.broadcast();

  @override
  Future<List<ConnectivityResult>> checkConnectivity() async => results;

  @override
  Stream<List<ConnectivityResult>> get onConnectivityChanged => _controller.stream;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late Directory tempDir;
  late FakeSyncRepository fakeSyncRepository;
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
    tempDir = Directory.systemTemp.createTempSync('home_screen_test_');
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
  });

  Widget createHomeScreen({
    required NetworkStatus networkStatus,
  }) {
    final connectivity = _FakeConnectivity(
      networkStatus.isOnline ? [ConnectivityResult.wifi] : [ConnectivityResult.none],
    );

    return ProviderScope(
      overrides: [
        syncRepositoryProvider.overrideWithValue(fakeSyncRepository),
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
            session: null,
            formMasterClasses: ['Primary 4'],
            subjectAssignmentCount: 2,
          );
          return notifier;
        }),
        connectivityProvider.overrideWith((ref) {
          final notifier = ConnectivityNotifier(connectivity: connectivity);
          notifier.setStatus(networkStatus);
          return notifier;
        }),
      ],
      child: const MaterialApp(
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: HomeScreen(),
      ),
    );
  }

  group('HomeScreen Widget Tests', () {
    testWidgets('renders teacher profile card and empty local state correctly',
        (tester) async {
      await tester.pumpWidget(
        createHomeScreen(networkStatus: NetworkStatus.online),
      );
      await tester.pump();

      expect(find.text('Teacher Workspace'), findsOneWidget);
      expect(find.text('Ustadh Abubakar'), findsOneWidget);
      expect(find.text('Senior Arabic Teacher'), findsOneWidget);
      expect(find.text('Session/Term not synced yet'), findsOneWidget);
      expect(find.textContaining('Never synced'), findsOneWidget);
      expect(find.text('Sync Now'), findsOneWidget);
    });

    testWidgets('renders local Hive data correctly when boxes are populated',
        (tester) async {
      tester.view.devicePixelRatio = 1.0;
      tester.view.physicalSize = const Size(800, 1600);
      addTearDown(tester.view.resetDevicePixelRatio);
      addTearDown(tester.view.resetPhysicalSize);

      await tester.runAsync(() async {
        await Hive.box<ActiveAcademicContext>(HiveBoxes.academicContext).put(
          'current',
          ActiveAcademicContext(
            sessionId: 's1',
            sessionLabel: '2026/2027',
            termId: 't1',
            termName: 'first',
          ),
        );

        await Hive.box<AssignedClass>(HiveBoxes.assignedClasses).put(
          'cls-1',
          AssignedClass(
            id: 'cls-1',
            name: 'Primary 4',
            academicSection: 'primary',
            isFormMaster: true,
          ),
        );

        await Hive.box<RosterStudent>(HiveBoxes.rosterStudents).put(
          'stu-1',
          RosterStudent(
            id: 'stu-1',
            admissionNumber: 'ALM/2026/0001',
            fullName: 'Zaynab Umar',
            classId: 'cls-1',
          ),
        );

        await Hive.box<TeacherSubjectAssignment>(HiveBoxes.subjectAssignments).put(
          'tsa-1',
          TeacherSubjectAssignment(
            id: 'tsa-1',
            classId: 'cls-1',
            className: 'Primary 4',
            sectionSubjectId: 'sub-1',
            subjectCode: 'PRY-MTH',
            subjectName: 'Mathematics',
            isSubmitted: false,
          ),
        );

        final syncTime = DateTime(2026, 11, 5, 11, 30);
        await Hive.box<SyncMetadata>(HiveBoxes.syncMetadata).put(
          'metadata',
          SyncMetadata(lastSyncedAt: syncTime, isSuccess: true),
        );
      });

      await tester.pumpWidget(
        createHomeScreen(networkStatus: NetworkStatus.online),
      );
      await tester.pump();
      await tester.pump();

      // Verify active term header
      expect(find.text('2026/2027 • FIRST TERM'), findsOneWidget);

      // Verify summary metrics
      expect(find.text('Classes'), findsOneWidget);
      expect(find.text('Students'), findsOneWidget);
      expect(find.text('Subjects'), findsOneWidget);

      // Verify assigned class card
      expect(find.text('Primary 4'), findsNWidgets(2)); // Class card + Subject card
      expect(find.text('Form Master'), findsOneWidget);
      expect(find.text('1 students enrolled'), findsOneWidget);

      // Verify subject assignment card
      expect(find.text('PRY-MTH — Mathematics'), findsOneWidget);
      expect(find.text('In Progress'), findsOneWidget);
    });

    testWidgets('disables Sync button with offline indicator when disconnected',
        (tester) async {
      await tester.pumpWidget(
        createHomeScreen(networkStatus: NetworkStatus.offline),
      );
      await tester.pump();
      await tester.pump();

      expect(find.text('Offline'), findsOneWidget);
      expect(find.text('Offline — Connect to Sync'), findsOneWidget);

      // Verify button is disabled
      final button = tester.widget<ElevatedButton>(find.byType(ElevatedButton));
      expect(button.onPressed, isNull);
    });
  });
}
