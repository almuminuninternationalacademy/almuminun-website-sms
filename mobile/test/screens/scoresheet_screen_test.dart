import 'dart:async';
import 'dart:io';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:almuminun_mobile/l10n/app_localizations.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:hive/hive.dart';
import 'package:almuminun_mobile/core/database/hive_boxes.dart';
import 'package:almuminun_mobile/core/database/hive_service.dart';
import 'package:almuminun_mobile/core/providers/connectivity_provider.dart';
import 'package:almuminun_mobile/features/academic/models/academic_context.dart';
import 'package:almuminun_mobile/features/academic/models/roster_student.dart';
import 'package:almuminun_mobile/features/academic/models/teacher_subject_assignment.dart';
import 'package:almuminun_mobile/features/auth/models/user_profile.dart';
import 'package:almuminun_mobile/features/auth/providers/auth_notifier.dart';
import 'package:almuminun_mobile/features/auth/providers/auth_state.dart';
import 'package:almuminun_mobile/features/scores/providers/scores_provider.dart';
import 'package:almuminun_mobile/features/scores/screens/scoresheet_screen.dart';
import 'package:supabase_flutter/supabase_flutter.dart' hide AuthState;
import '../mocks/fake_auth_repository.dart';
import '../mocks/fake_scores_repository.dart';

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
  late FakeScoresRepository fakeScoresRepository;
  late FakeAuthRepository fakeAuthRepository;

  final teacherProfile = UserProfile(
    id: 'teacher-1',
    fullName: 'Ustadh Abubakar',
    role: 'teacher',
    jobTitle: 'Senior Arabic Teacher',
    sectionScope: null,
  );

  setUpAll(() {
    GoogleFonts.config.allowRuntimeFetching = false;
    tempDir = Directory.systemTemp.createTempSync('scoresheet_screen_test_');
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
    fakeScoresRepository = FakeScoresRepository();
    fakeAuthRepository = FakeAuthRepository();
  });

  Widget createScoresheetScreen({
    NetworkStatus networkStatus = NetworkStatus.online,
    String? initialAssignmentId,
  }) {
    final connectivity = _FakeConnectivity(
      networkStatus.isOnline ? [ConnectivityResult.wifi] : [ConnectivityResult.none],
    );

    return ProviderScope(
      overrides: [
        scoresRepositoryProvider.overrideWithValue(fakeScoresRepository),
        authRepositoryProvider.overrideWithValue(fakeAuthRepository),
        connectivityProvider.overrideWith((ref) {
          final notifier = ConnectivityNotifier(connectivity: connectivity);
          notifier.setStatus(networkStatus);
          return notifier;
        }),
      ],
      child: MaterialApp(
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: ScoresheetScreen(initialAssignmentId: initialAssignmentId),
      ),
    );
  }

  void authenticateTeacher(WidgetTester tester) {
    final container = ProviderScope.containerOf(tester.element(find.byType(ScoresheetScreen)));
    container.read(authNotifierProvider.notifier).state = Authenticated(
      user: User(
        id: 'teacher-1',
        appMetadata: {},
        userMetadata: {},
        aud: 'authenticated',
        createdAt: '2026-10-01',
      ),
      profile: teacherProfile,
    );
  }

  group('ScoresheetScreen Widget Tests', () {
    testWidgets('renders empty state when teacher has NO subject assignments', (tester) async {
      await tester.pumpWidget(createScoresheetScreen());
      await tester.pumpAndSettle();

      expect(find.text('Scoresheet'), findsOneWidget);
      expect(find.text('No Subject Assignments Found'), findsOneWidget);
      expect(find.text('Return to Home'), findsOneWidget);
    });

    testWidgets('renders assignment details, roster card, inputs, and calculates live Total and Grade', (tester) async {
      await tester.runAsync(() async {
        final assignmentsBox = Hive.box<TeacherSubjectAssignment>(HiveBoxes.subjectAssignments);
        final rosterBox = Hive.box<RosterStudent>(HiveBoxes.rosterStudents);
        final contextBox = Hive.box<ActiveAcademicContext>(HiveBoxes.academicContext);

        await assignmentsBox.put(
          'assign-1',
          TeacherSubjectAssignment(
            id: 'assign-1',
            sectionSubjectId: 'ss-1',
            classId: 'c1',
            className: 'Primary 5A',
            subjectName: 'Arabic Language',
            subjectCode: 'ARB',
            isSubmitted: false,
          ),
        );

        await rosterBox.put(
          's1',
          RosterStudent(
            id: 's1',
            fullName: 'Zainab Lawal',
            admissionNumber: 'ALM/2026/001',
            classId: 'c1',
          ),
        );

        await contextBox.put(
          'current',
          ActiveAcademicContext(
            sessionId: 'session-2026',
            sessionLabel: '2026/2027 Academic Session',
            termId: 'term-1',
            termName: 'first',
            startsOn: '2026-09-01',
            endsOn: '2026-12-18',
          ),
        );
      });

      await tester.pumpWidget(createScoresheetScreen(initialAssignmentId: 'assign-1'));
      await tester.pumpAndSettle();
      authenticateTeacher(tester);
      await tester.pumpAndSettle();

      // Verify Header & Assignment Information
      expect(find.text('ARB'), findsOneWidget);
      expect(find.text('Arabic Language — Primary 5A'), findsOneWidget);
      expect(find.text('Draft Mode (Editable)'), findsOneWidget);
      expect(find.text('Zainab Lawal'), findsOneWidget);
      expect(find.text('ALM/2026/001'), findsOneWidget);

      // Initially no score entered
      expect(find.text('No Score'), findsOneWidget);
      expect(find.text('--'), findsOneWidget); // Total placeholder
      expect(find.text('-'), findsOneWidget); // Grade placeholder
      expect(find.text('—'), findsOneWidget); // Auto-remark placeholder

      // Enter scores: CA1 = 18, CA2 = 19, Exam = 53
      final textFields = find.byType(TextField);
      expect(textFields, findsNWidgets(3)); // Only CA1, CA2, Exam (Remark is read-only)

      await tester.enterText(textFields.at(0), '18');
      await tester.pump(const Duration(milliseconds: 50));
      await tester.enterText(textFields.at(1), '19');
      await tester.pump(const Duration(milliseconds: 50));
      await tester.enterText(textFields.at(2), '53');
      await tester.pump(const Duration(milliseconds: 50));

      // Total = 90, Grade = A (70-100), Auto-remark = EXCELLENT
      expect(find.text('90'), findsOneWidget);
      expect(find.text('A'), findsOneWidget);
      expect(find.text('EXCELLENT'), findsOneWidget);
      expect(find.text('Pending Sync'), findsOneWidget);
      expect(find.text('1 / 1 Complete'), findsOneWidget);

      // Update Exam = 2 -> Total = 39, Grade = F, Auto-remark = POOR
      await tester.enterText(textFields.at(2), '2');
      await tester.pump(const Duration(milliseconds: 50));
      expect(find.text('39'), findsOneWidget);
      expect(find.text('F'), findsOneWidget);
      expect(find.text('POOR'), findsOneWidget);
    });

    testWidgets('completeness gate blocks submission with dialog when students are incomplete', (tester) async {
      await tester.runAsync(() async {
        final assignmentsBox = Hive.box<TeacherSubjectAssignment>(HiveBoxes.subjectAssignments);
        final rosterBox = Hive.box<RosterStudent>(HiveBoxes.rosterStudents);
        final contextBox = Hive.box<ActiveAcademicContext>(HiveBoxes.academicContext);

        await assignmentsBox.put(
          'assign-1',
          TeacherSubjectAssignment(
            id: 'assign-1',
            sectionSubjectId: 'ss-1',
            classId: 'c1',
            className: 'Primary 5A',
            subjectName: 'Mathematics',
            subjectCode: 'MTH',
            isSubmitted: false,
          ),
        );

        await rosterBox.put(
          's1',
          RosterStudent(
            id: 's1',
            fullName: 'Fatima Umar',
            admissionNumber: 'ALM/2026/002',
            classId: 'c1',
          ),
        );

        await contextBox.put(
          'current',
          ActiveAcademicContext(
            sessionId: 'session-2026',
            sessionLabel: '2026/2027 Academic Session',
            termId: 'term-1',
            termName: 'first',
          ),
        );
      });

      await tester.pumpWidget(createScoresheetScreen(initialAssignmentId: 'assign-1'));
      await tester.pumpAndSettle();
      authenticateTeacher(tester);
      await tester.pumpAndSettle();

      // Student has incomplete scores: submit button displays (1 Incomplete)
      final submitButton = find.text('Submit Scores (1 Incomplete)');
      expect(submitButton, findsOneWidget);

      await tester.tap(submitButton);
      await tester.pumpAndSettle();

      // Completeness Dialog appears
      expect(find.text('Incomplete Scoresheet'), findsOneWidget);
      expect(find.text('• Fatima Umar'), findsOneWidget);

      // Dismiss dialog
      await tester.tap(find.text('Close'));
      await tester.pumpAndSettle();
      expect(find.text('Incomplete Scoresheet'), findsNothing);
    });

    testWidgets('successful online submission flips status to Submitted & Locked', (tester) async {
      await tester.runAsync(() async {
        final assignmentsBox = Hive.box<TeacherSubjectAssignment>(HiveBoxes.subjectAssignments);
        final rosterBox = Hive.box<RosterStudent>(HiveBoxes.rosterStudents);
        final contextBox = Hive.box<ActiveAcademicContext>(HiveBoxes.academicContext);

        await assignmentsBox.put(
          'assign-1',
          TeacherSubjectAssignment(
            id: 'assign-1',
            sectionSubjectId: 'ss-1',
            classId: 'c1',
            className: 'Primary 5A',
            subjectName: 'Basic Science',
            subjectCode: 'BSC',
            isSubmitted: false,
          ),
        );

        await rosterBox.put(
          's1',
          RosterStudent(
            id: 's1',
            fullName: 'Aliyu Bello',
            admissionNumber: 'ALM/2026/003',
            classId: 'c1',
          ),
        );

        await contextBox.put(
          'current',
          ActiveAcademicContext(
            sessionId: 'session-2026',
            sessionLabel: '2026/2027 Academic Session',
            termId: 'term-1',
            termName: 'first',
          ),
        );
      });

      await tester.pumpWidget(createScoresheetScreen(initialAssignmentId: 'assign-1'));
      await tester.pumpAndSettle();
      authenticateTeacher(tester);
      await tester.pumpAndSettle();

      // Enter complete scores
      final textFields = find.byType(TextField);
      await tester.enterText(textFields.at(0), '17');
      await tester.pump(const Duration(milliseconds: 50));
      await tester.enterText(textFields.at(1), '18');
      await tester.pump(const Duration(milliseconds: 50));
      await tester.enterText(textFields.at(2), '50');
      await tester.pump(const Duration(milliseconds: 50));

      // Tap Submit Scores
      final submitButton = find.text('Submit Scores');
      expect(submitButton, findsOneWidget);

      await tester.tap(submitButton);
      await tester.pumpAndSettle();

      // Confirmation dialog
      expect(find.text('Submit Scores?'), findsOneWidget);
      await tester.tap(find.text('Confirm & Submit'));
      await tester.pumpAndSettle();

      // Assignment is submitted
      expect(find.text('Submitted & Locked'), findsOneWidget);
      expect(find.text('Scores submitted and locked for report card generation.'), findsOneWidget);
    });

    testWidgets('offline submission queues assignment and displays Submission Queued (Offline)', (tester) async {
      await tester.runAsync(() async {
        final assignmentsBox = Hive.box<TeacherSubjectAssignment>(HiveBoxes.subjectAssignments);
        final rosterBox = Hive.box<RosterStudent>(HiveBoxes.rosterStudents);
        final contextBox = Hive.box<ActiveAcademicContext>(HiveBoxes.academicContext);

        await assignmentsBox.put(
          'assign-offline',
          TeacherSubjectAssignment(
            id: 'assign-offline',
            sectionSubjectId: 'ss-2',
            classId: 'c1',
            className: 'Primary 5A',
            subjectName: 'English Studies',
            subjectCode: 'ENG',
            isSubmitted: false,
          ),
        );

        await rosterBox.put(
          's1',
          RosterStudent(
            id: 's1',
            fullName: 'Khadijah Sani',
            admissionNumber: 'ALM/2026/004',
            classId: 'c1',
          ),
        );

        await contextBox.put(
          'current',
          ActiveAcademicContext(
            sessionId: 'session-2026',
            sessionLabel: '2026/2027 Academic Session',
            termId: 'term-1',
            termName: 'first',
          ),
        );
      });

      await tester.pumpWidget(createScoresheetScreen(
        networkStatus: NetworkStatus.offline,
        initialAssignmentId: 'assign-offline',
      ));
      await tester.pumpAndSettle();
      authenticateTeacher(tester);
      await tester.pumpAndSettle();

      // Enter complete scores
      final textFields = find.byType(TextField);
      await tester.enterText(textFields.at(0), '16');
      await tester.pump(const Duration(milliseconds: 50));
      await tester.enterText(textFields.at(1), '17');
      await tester.pump(const Duration(milliseconds: 50));
      await tester.enterText(textFields.at(2), '45');
      await tester.pump(const Duration(milliseconds: 50));

      // Tap Submit Scores
      final submitButton = find.text('Submit Scores');
      expect(submitButton, findsOneWidget);

      await tester.tap(submitButton);
      await tester.pumpAndSettle();

      // Confirmation dialog
      expect(find.text('Submit Scores?'), findsOneWidget);
      await tester.tap(find.text('Confirm & Submit'));
      await tester.pumpAndSettle();

      // Queued offline status is displayed
      expect(find.text('Submission Queued (Offline)'), findsOneWidget);
    });
  });
}
