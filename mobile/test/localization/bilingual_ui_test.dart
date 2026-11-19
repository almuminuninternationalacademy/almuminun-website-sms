import 'dart:io';

import 'package:almuminun_mobile/core/database/hive_boxes.dart';
import 'package:almuminun_mobile/core/database/hive_service.dart';
import 'package:almuminun_mobile/core/providers/connectivity_provider.dart';
import 'package:almuminun_mobile/core/providers/locale_provider.dart';
import 'package:almuminun_mobile/features/academic/models/academic_context.dart';
import 'package:almuminun_mobile/features/academic/models/assigned_class.dart';
import 'package:almuminun_mobile/features/academic/models/roster_student.dart';
import 'package:almuminun_mobile/features/academic/models/teacher_subject_assignment.dart';
import 'package:almuminun_mobile/features/attendance/models/attendance_record.dart';
import 'package:almuminun_mobile/features/attendance/providers/attendance_provider.dart';
import 'package:almuminun_mobile/features/attendance/screens/attendance_screen.dart';
import 'package:almuminun_mobile/features/auth/models/user_profile.dart';
import 'package:almuminun_mobile/features/auth/providers/auth_notifier.dart';
import 'package:almuminun_mobile/features/auth/providers/auth_state.dart';
import 'package:almuminun_mobile/features/auth/screens/login_screen.dart';
import 'package:almuminun_mobile/features/home/screens/home_screen.dart';
import 'package:almuminun_mobile/features/remarks/models/term_remark_record.dart';
import 'package:almuminun_mobile/features/remarks/providers/remarks_provider.dart';
import 'package:almuminun_mobile/features/remarks/screens/remarks_screen.dart';
import 'package:almuminun_mobile/features/scores/models/subject_score_record.dart';
import 'package:almuminun_mobile/features/scores/providers/scores_provider.dart';
import 'package:almuminun_mobile/features/scores/screens/scoresheet_screen.dart';
import 'package:almuminun_mobile/features/sync/providers/sync_provider.dart';
import 'package:almuminun_mobile/l10n/app_localizations.dart';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hive/hive.dart';
import 'package:intl/intl.dart' as intl;
import 'package:supabase_flutter/supabase_flutter.dart';

import '../mocks/fake_attendance_repository.dart';
import '../mocks/fake_auth_repository.dart';
import '../mocks/fake_remarks_repository.dart';
import '../mocks/fake_scores_repository.dart';
import '../mocks/fake_sync_repository.dart';

class _StubConnectivity implements Connectivity {
  @override
  Future<List<ConnectivityResult>> checkConnectivity() async =>
      [ConnectivityResult.none];

  @override
  Stream<List<ConnectivityResult>> get onConnectivityChanged =>
      const Stream.empty();
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late Directory tempDir;

  setUpAll(() async {
    tempDir = Directory.systemTemp.createTempSync('hive_bilingual_test_');
    Hive.init(tempDir.path);
    HiveService.registerAdapters();

    const MethodChannel channel =
        MethodChannel('plugins.it_nomads.com/flutter_secure_storage');
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(channel, (call) async => null);
  });

  tearDownAll(() async {
    try {
      await Hive.close().timeout(const Duration(seconds: 2));
    } catch (_) {}
    try {
      if (tempDir.existsSync()) {
        tempDir.deleteSync(recursive: true);
      }
    } catch (_) {}
  });

  setUp(() async {
    await HiveService.openBoxes();
    await HiveService.clearAllBoxes();
    if (Hive.isBoxOpen(appSettingsBoxName)) {
      await Hive.box<dynamic>(appSettingsBoxName).clear();
      // Keep app_settings_box closed during widget tests so FakeAsync taps
      // don't leave unawaited Hive file writes locking Hive.close().
      await Hive.box<dynamic>(appSettingsBoxName).close();
    }
  });

  group('Phase 9.7 Bilingual Localization & State Parity Tests', () {
    test('EN and AR localizations load cleanly with distinct Phase 9.6/9.7 strings', () async {
      final en = await AppLocalizations.delegate.load(const Locale('en'));
      final ar = await AppLocalizations.delegate.load(const Locale('ar'));

      expect(en.offlineWriteQueues, 'Offline Write Queues');
      expect(ar.offlineWriteQueues, 'طوابير الحفظ دون اتصال');
      expect(en.syncEverything, 'Sync Everything');
      expect(ar.syncEverything, 'مزامنة الكل');
      expect(en.terminalSyncRejectionBanner, isNotEmpty);
      expect(ar.terminalSyncRejectionBanner, isNotEmpty);
      expect(en.termLockedBannerMessage('score entry'), contains('published'));
      expect(ar.termLockedBannerMessage(ar.termLockedItemScore), contains('نشر'));
      expect(en.backoffRetryScheduled(2), contains('2'));
      expect(ar.backoffRetryScheduled(2), contains('2'));
    });

    test('LocaleNotifier persists EN/AR preference to app_settings_box', () async {
      await Hive.openBox<dynamic>(appSettingsBoxName);
      final notifier = LocaleNotifier();
      expect(notifier.state.languageCode, 'en');

      await notifier.toggleLocale();
      expect(notifier.state.languageCode, 'ar');
      expect(Hive.box<dynamic>(appSettingsBoxName).get('preferred_locale'), 'ar');

      // Re-instantiate to verify persisted value is restored
      final restored = LocaleNotifier();
      expect(restored.state.languageCode, 'ar');
    });

    testWidgets('LoginScreen toggles between English and Arabic RTL', (tester) async {
      final fakeAuthRepo = FakeAuthRepository();
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            authRepositoryProvider.overrideWithValue(fakeAuthRepo),
          ],
          child: Consumer(
            builder: (context, ref, _) {
              final locale = ref.watch(localeProvider);
              return MaterialApp(
                locale: locale,
                localizationsDelegates: AppLocalizations.localizationsDelegates,
                supportedLocales: AppLocalizations.supportedLocales,
                home: const LoginScreen(),
              );
            },
          ),
        ),
      );
      await tester.pump();

      expect(find.text('Sign In'), findsNWidgets(2));
      expect(find.text('عربي'), findsOneWidget);

      await tester.tap(find.text('عربي'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 100));

      expect(find.text('تسجيل الدخول'), findsNWidgets(2));
      expect(find.text('EN'), findsOneWidget);
    });

    testWidgets('HomeScreen shows Offline-with-No-Cache banner and Arabic Offline Write Queues',
        (tester) async {
      final fakeAuthRepo = FakeAuthRepository();
      final fakeSyncRepo = FakeSyncRepository();
      final stubConnectivity = _StubConnectivity();
      const teacher = UserProfile(
        id: 't-1',
        fullName: 'Amina Muhammed',
        role: 'teacher',
        jobTitle: 'Form Master',
      );

      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            syncRepositoryProvider.overrideWithValue(fakeSyncRepo),
            authRepositoryProvider.overrideWithValue(fakeAuthRepo),
            attendanceRepositoryProvider.overrideWithValue(FakeAttendanceRepository()),
            remarksRepositoryProvider.overrideWithValue(FakeRemarksRepository()),
            scoresRepositoryProvider.overrideWithValue(FakeScoresRepository()),
            connectivityInstanceProvider.overrideWithValue(stubConnectivity),
            authNotifierProvider.overrideWith((ref) {
              final notifier = AuthNotifier(authRepository: fakeAuthRepo);
              notifier.state = Authenticated(
                user: User(
                  id: 't-1',
                  appMetadata: {},
                  userMetadata: {},
                  aud: 'authenticated',
                  createdAt: '2026-10-01',
                ),
                profile: teacher,
              );
              return notifier;
            }),
            connectivityProvider.overrideWith((ref) {
              final n = ConnectivityNotifier(connectivity: stubConnectivity);
              n.setStatus(NetworkStatus.offline);
              return n;
            }),
          ],
          child: Consumer(
            builder: (context, ref, _) {
              final locale = ref.watch(localeProvider);
              return MaterialApp(
                locale: locale,
                localizationsDelegates: AppLocalizations.localizationsDelegates,
                supportedLocales: AppLocalizations.supportedLocales,
                home: const HomeScreen(),
              );
            },
          ),
        ),
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 100));

      // Offline with no cached data shows explicit warning card
      expect(find.text('Offline with No Cached Data'), findsOneWidget);
      expect(find.text('Offline Write Queues'), findsOneWidget);

      // Toggle language to Arabic on HomeScreen
      await tester.tap(find.text('عربي'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 100));

      expect(find.text('غير متصل ولا توجد بيانات مخزنة'), findsOneWidget);
      expect(find.text('طوابير الحفظ دون اتصال'), findsOneWidget);
      expect(find.text('غير متصل — أعد الاتصال لإرسال الطوابير'), findsOneWidget);
    });

    testWidgets('Attendance, Remarks, and Scoresheet render TerminalRejectedBanner in EN and AR',
        (tester) async {
      final today = intl.DateFormat('yyyy-MM-dd').format(DateTime.now());
      await tester.runAsync(() async {
        await Hive.box<ActiveAcademicContext>(HiveBoxes.academicContext).put(
          'current',
          ActiveAcademicContext(
            sessionId: 's1',
            sessionLabel: '2026/2027',
            termId: 'term1',
            termName: 'first',
          ),
        );
        await Hive.box<AssignedClass>(HiveBoxes.assignedClasses).put(
          'c1',
          AssignedClass(
            id: 'c1',
            name: 'Primary 4',
            academicSection: 'primary',
            isFormMaster: true,
          ),
        );
        await Hive.box<RosterStudent>(HiveBoxes.rosterStudents).put(
          'stu1',
          RosterStudent(
            id: 'stu1',
            admissionNumber: 'ALM/2026/0001',
            fullName: 'Ibrahim Musa',
            classId: 'c1',
          ),
        );
        await Hive.box<TeacherSubjectAssignment>(HiveBoxes.subjectAssignments).put(
          'sub1',
          TeacherSubjectAssignment(
            id: 'sub1',
            classId: 'c1',
            className: 'Primary 4',
            sectionSubjectId: 'ss1',
            subjectCode: 'PRY-MTH',
            subjectName: 'Mathematics',
            isSubmitted: false,
          ),
        );

        await Hive.box<AttendanceRecord>(HiveBoxes.attendanceRecords).put(
          'stu1-$today',
          AttendanceRecord(
            id: 'stu1-$today',
            studentId: 'stu1',
            classId: 'c1',
            termId: 'term1',
            date: today,
            status: AttendanceStatus.present,
            syncStatus: 'rejected_locked',
            updatedAt: DateTime.now(),
            syncError: 'Term locked',
          ),
        );
        await Hive.box<TermRemarkRecord>(HiveBoxes.termRemarks).put(
          'stu1-term1',
          TermRemarkRecord(
            id: 'stu1-term1',
            studentId: 'stu1',
            classId: 'c1',
            termId: 'term1',
            remark: 'Good work',
            syncStatus: 'rejected_locked',
            updatedAt: DateTime.now(),
            syncError: 'Term locked',
          ),
        );
        await Hive.box<SubjectScoreRecord>(HiveBoxes.subjectScores).put(
          'stu1-ss1-term1',
          SubjectScoreRecord(
            id: 'stu1-ss1-term1',
            studentId: 'stu1',
            sectionSubjectId: 'ss1',
            termId: 'term1',
            classId: 'c1',
            assignmentId: 'sub1',
            ca1: 18,
            ca2: 17,
            exam: 50,
            syncStatus: 'rejected_locked',
            updatedAt: DateTime.now(),
            syncError: 'Term locked',
          ),
        );
      });

      final fakeAuthRepo = FakeAuthRepository();
      final fakeAttendanceRepo = FakeAttendanceRepository()
        ..storage['stu1-$today'] = AttendanceRecord(
          id: 'stu1-$today',
          studentId: 'stu1',
          classId: 'c1',
          termId: 'term1',
          date: today,
          status: AttendanceStatus.present,
          syncStatus: 'rejected_locked',
          updatedAt: DateTime.now(),
          syncError: 'Term locked',
        );
      final fakeRemarksRepo = FakeRemarksRepository()
        ..storage['stu1-term1'] = TermRemarkRecord(
          id: 'stu1-term1',
          studentId: 'stu1',
          classId: 'c1',
          termId: 'term1',
          remark: 'Good work',
          syncStatus: 'rejected_locked',
          updatedAt: DateTime.now(),
          syncError: 'Term locked',
        );
      final fakeScoresRepo = FakeScoresRepository()
        ..scoreStorage['stu1-ss1-term1'] = SubjectScoreRecord(
          id: 'stu1-ss1-term1',
          studentId: 'stu1',
          sectionSubjectId: 'ss1',
          termId: 'term1',
          classId: 'c1',
          assignmentId: 'sub1',
          ca1: 18,
          ca2: 17,
          exam: 50,
          syncStatus: 'rejected_locked',
          updatedAt: DateTime.now(),
          syncError: 'Term locked',
        );
      const teacher = UserProfile(
        id: 't-1',
        fullName: 'Amina Muhammed',
        role: 'teacher',
        jobTitle: 'Form Master',
      );

      // 1. AttendanceScreen (English)
      await tester.pumpWidget(
        ProviderScope(
          key: UniqueKey(),
          overrides: [
            attendanceRepositoryProvider.overrideWithValue(fakeAttendanceRepo),
            authRepositoryProvider.overrideWithValue(fakeAuthRepo),
            authNotifierProvider.overrideWith((ref) {
              final notifier = AuthNotifier(authRepository: fakeAuthRepo);
              notifier.state = Authenticated(
                user: User(
                  id: 't-1',
                  appMetadata: {},
                  userMetadata: {},
                  aud: 'authenticated',
                  createdAt: '2026-10-01',
                ),
                profile: teacher,
              );
              return notifier;
            }),
            connectivityInstanceProvider.overrideWithValue(_StubConnectivity()),
            connectivityProvider.overrideWith((ref) {
              final n = ConnectivityNotifier(connectivity: _StubConnectivity());
              n.setStatus(NetworkStatus.online);
              return n;
            }),
          ],
          child: const MaterialApp(
            locale: Locale('en'),
            localizationsDelegates: AppLocalizations.localizationsDelegates,
            supportedLocales: AppLocalizations.supportedLocales,
            home: AttendanceScreen(initialClassId: 'c1'),
          ),
        ),
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 100));
      expect(find.textContaining('This term was published before your device could sync'), findsOneWidget);

      // 2. RemarksScreen (Arabic)
      await tester.pumpWidget(
        ProviderScope(
          key: UniqueKey(),
          overrides: [
            remarksRepositoryProvider.overrideWithValue(fakeRemarksRepo),
            connectivityInstanceProvider.overrideWithValue(_StubConnectivity()),
            connectivityProvider.overrideWith((ref) {
              final n = ConnectivityNotifier(connectivity: _StubConnectivity());
              n.setStatus(NetworkStatus.online);
              return n;
            }),
          ],
          child: const MaterialApp(
            locale: Locale('ar'),
            localizationsDelegates: AppLocalizations.localizationsDelegates,
            supportedLocales: AppLocalizations.supportedLocales,
            home: RemarksScreen(initialClassId: 'c1'),
          ),
        ),
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 100));
      expect(find.textContaining('تم نشر هذا الفصل الدراسي قبل أن يتمكن جهازك من المزامنة'), findsOneWidget);
      expect(find.text('مرفوض (مغلق)'), findsOneWidget);

      // 3. ScoresheetScreen (Arabic)
      await tester.pumpWidget(
        ProviderScope(
          key: UniqueKey(),
          overrides: [
            scoresRepositoryProvider.overrideWithValue(fakeScoresRepo),
            authRepositoryProvider.overrideWithValue(FakeAuthRepository()),
            connectivityInstanceProvider.overrideWithValue(_StubConnectivity()),
            connectivityProvider.overrideWith((ref) {
              final n = ConnectivityNotifier(connectivity: _StubConnectivity());
              n.setStatus(NetworkStatus.online);
              return n;
            }),
          ],
          child: const MaterialApp(
            locale: Locale('ar'),
            localizationsDelegates: AppLocalizations.localizationsDelegates,
            supportedLocales: AppLocalizations.supportedLocales,
            home: ScoresheetScreen(initialAssignmentId: 'sub1'),
          ),
        ),
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 100));
      expect(find.textContaining('تم نشر هذا الفصل الدراسي قبل أن يتمكن جهازك من المزامنة'), findsOneWidget);
      expect(find.text('مرفوض (مغلق)'), findsOneWidget);
    });
  });
}
