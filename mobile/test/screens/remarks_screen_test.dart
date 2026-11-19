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
import 'package:almuminun_mobile/features/academic/models/assigned_class.dart';
import 'package:almuminun_mobile/features/academic/models/roster_student.dart';
import 'package:almuminun_mobile/features/remarks/models/term_remark_record.dart';
import 'package:almuminun_mobile/features/remarks/providers/remarks_provider.dart';
import 'package:almuminun_mobile/features/remarks/screens/remarks_screen.dart';
import '../mocks/fake_remarks_repository.dart';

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
  late FakeRemarksRepository fakeRemarksRepository;

  setUpAll(() {
    GoogleFonts.config.allowRuntimeFetching = false;
    tempDir = Directory.systemTemp.createTempSync('remarks_screen_test_');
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
    fakeRemarksRepository = FakeRemarksRepository();
  });

  Widget createRemarksScreen({
    NetworkStatus networkStatus = NetworkStatus.online,
    String? initialClassId,
  }) {
    final connectivity = _FakeConnectivity(
      networkStatus.isOnline ? [ConnectivityResult.wifi] : [ConnectivityResult.none],
    );

    return ProviderScope(
      overrides: [
        remarksRepositoryProvider.overrideWithValue(fakeRemarksRepository),
        connectivityProvider.overrideWith((ref) {
          final notifier = ConnectivityNotifier(connectivity: connectivity);
          notifier.setStatus(networkStatus);
          return notifier;
        }),
      ],
      child: MaterialApp(
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: RemarksScreen(initialClassId: initialClassId),
      ),
    );
  }

  group('RemarksScreen Widget Tests', () {
    testWidgets('renders empty state when teacher has NO Form Master classes', (tester) async {
      await tester.pumpWidget(createRemarksScreen());
      await tester.pumpAndSettle();

      expect(find.text('Term Remarks'), findsOneWidget);
      expect(find.text('Form Master Access Required'), findsOneWidget);
      expect(find.text('Return to Home'), findsOneWidget);
    });

    testWidgets('renders roster, No Remark badge, and quick suggestions for Form Master class', (tester) async {
      await tester.runAsync(() async {
        final classesBox = Hive.box<AssignedClass>(HiveBoxes.assignedClasses);
        await classesBox.put(
          'c1',
          AssignedClass(
            id: 'c1',
            name: 'Primary 5A',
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
            fullName: 'Amina Bello',
            classId: 'c1',
          ),
        );
      });

      await tester.pumpWidget(createRemarksScreen(initialClassId: 'c1'));
      await tester.pumpAndSettle();

      expect(find.text('Amina Bello'), findsOneWidget);
      expect(find.text('ALM/2026/001'), findsOneWidget);
      expect(find.text('No Remark'), findsOneWidget);
      expect(find.text('Save Remark'), findsOneWidget);
      expect(find.text('Excellent academic performance and good conduct.'), findsOneWidget);
    });

    testWidgets('saving remark creates pending record and updates badge to Pending Sync', (tester) async {
      await tester.runAsync(() async {
        final classesBox = Hive.box<AssignedClass>(HiveBoxes.assignedClasses);
        await classesBox.put(
          'c1',
          AssignedClass(
            id: 'c1',
            name: 'Primary 5A',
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
            fullName: 'Amina Bello',
            classId: 'c1',
          ),
        );
      });

      await tester.pumpWidget(createRemarksScreen(initialClassId: 'c1'));
      await tester.pumpAndSettle();

      // Enter remark
      final textFieldFinder = find.byType(TextField);
      expect(textFieldFinder, findsOneWidget);
      await tester.enterText(textFieldFinder, 'Hardworking and well behaved student.');
      await tester.pump();

      // Scroll and tap Save Remark
      final saveBtn = find.text('Save Remark');
      await tester.drag(find.byType(ListView), const Offset(0, -150));
      await tester.pumpAndSettle();
      await tester.tap(saveBtn);
      await tester.pumpAndSettle();

      // Expect Pending Sync badges to appear
      expect(find.textContaining('Pending Sync'), findsWidgets);

      // Verify repository storage
      final record = fakeRemarksRepository.getRemarkForStudent('s1', 'term-1');
      expect(record, isNotNull);
      expect(record!.remark, 'Hardworking and well behaved student.');
      expect(record.syncStatus, RemarkSyncStatus.pending);
    });

    testWidgets('draft-not-lost-on-navigation: remark saved to repository is restored on re-opening screen', (tester) async {
      await tester.runAsync(() async {
        final classesBox = Hive.box<AssignedClass>(HiveBoxes.assignedClasses);
        await classesBox.put(
          'c1',
          AssignedClass(
            id: 'c1',
            name: 'Primary 5A',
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
            fullName: 'Amina Bello',
            classId: 'c1',
          ),
        );
      });

      // Open screen first time
      await tester.pumpWidget(createRemarksScreen(initialClassId: 'c1'));
      await tester.pumpAndSettle();

      // Type and save draft
      await tester.enterText(find.byType(TextField), 'Consistently excels in class tests.');
      final saveBtn = find.text('Save Remark');
      await tester.drag(find.byType(ListView), const Offset(0, -150));
      await tester.pumpAndSettle();
      await tester.tap(saveBtn);
      await tester.pumpAndSettle();

      // Simulate navigating away by pumping a completely different screen
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(body: Text('Temporary Placeholder Screen')),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('Temporary Placeholder Screen'), findsOneWidget);

      // Return to RemarksScreen
      await tester.pumpWidget(createRemarksScreen(initialClassId: 'c1'));
      await tester.pumpAndSettle();

      // Verify draft remark text and Pending Sync badge are restored
      expect(find.text('Consistently excels in class tests.'), findsOneWidget);
      expect(find.textContaining('Pending Sync'), findsWidgets);
    });

    testWidgets('offline indicator and disabled sync button when offline', (tester) async {
      await tester.runAsync(() async {
        final classesBox = Hive.box<AssignedClass>(HiveBoxes.assignedClasses);
        await classesBox.put(
          'c1',
          AssignedClass(
            id: 'c1',
            name: 'Primary 5A',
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
            fullName: 'Amina Bello',
            classId: 'c1',
          ),
        );

        await fakeRemarksRepository.saveRemark(
          studentId: 's1',
          classId: 'c1',
          termId: 'term-1',
          remark: 'Offline draft',
        );
      });

      // Pump in offline state
      await tester.pumpWidget(
        createRemarksScreen(networkStatus: NetworkStatus.offline, initialClassId: 'c1'),
      );
      await tester.pumpAndSettle();

      expect(find.textContaining('Offline'), findsWidgets);

      // Verify Sync button is disabled
      final syncButton = tester.widget<OutlinedButton>(find.byType(OutlinedButton));
      expect(syncButton.onPressed, isNull);
    });
  });
}
