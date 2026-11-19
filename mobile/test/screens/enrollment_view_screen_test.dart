import 'dart:io';
import 'package:almuminun_mobile/l10n/app_localizations.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:hive/hive.dart';
import 'package:almuminun_mobile/core/database/hive_boxes.dart';
import 'package:almuminun_mobile/core/database/hive_service.dart';
import 'package:almuminun_mobile/features/academic/models/academic_context.dart';
import 'package:almuminun_mobile/features/academic/models/assigned_class.dart';
import 'package:almuminun_mobile/features/academic/models/roster_student.dart';
import 'package:almuminun_mobile/features/enrollment/models/student_enrollment_record.dart';
import 'package:almuminun_mobile/features/enrollment/screens/enrollment_view_screen.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late Directory tempDir;

  setUpAll(() {
    GoogleFonts.config.allowRuntimeFetching = false;
    tempDir = Directory.systemTemp.createTempSync('enrollment_screen_test_');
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
  });

  Widget createEnrollmentScreen({String? initialClassId}) {
    return ProviderScope(
      child: MaterialApp(
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: EnrollmentViewScreen(initialClassId: initialClassId),
      ),
    );
  }

  group('EnrollmentViewScreen Widget Tests', () {
    testWidgets('renders empty state when teacher has NO Form Master classes', (tester) async {
      await tester.pumpWidget(createEnrollmentScreen());
      await tester.pumpAndSettle();

      expect(find.text('Subject Enrollments'), findsOneWidget);
      expect(find.text('Form Master Access Required'), findsOneWidget);
      expect(find.text('Return to Home'), findsOneWidget);
    });

    testWidgets('renders roster with All Enrolled (Default) badge for default enrollments', (tester) async {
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

        final enrollmentsBox = Hive.box<StudentEnrollmentRecord>(HiveBoxes.studentEnrollments);
        await enrollmentsBox.put(
          'enr-1',
          StudentEnrollmentRecord(
            id: 'enr-1',
            studentId: 's1',
            sectionSubjectId: 'sec-1',
            classId: 'c1',
            termId: 'term-1',
            subjectCode: 'ARB',
            subjectName: 'Arabic Language',
            isActive: true,
          ),
        );
      });

      await tester.pumpWidget(createEnrollmentScreen(initialClassId: 'c1'));
      await tester.pumpAndSettle();

      expect(find.text('Amina Bello'), findsOneWidget);
      expect(find.textContaining('ALM/2026/001'), findsOneWidget);
      expect(find.text('All Enrolled (Default)'), findsOneWidget);
      expect(find.text('Enrolled: '), findsOneWidget);
      expect(find.text('Exceptions: '), findsOneWidget);
    });

    testWidgets('renders Dropped Exception badge and details for dropped subject', (tester) async {
      await tester.runAsync(() async {
        final classesBox = Hive.box<AssignedClass>(HiveBoxes.assignedClasses);
        await classesBox.put(
          'c1',
          AssignedClass(
            id: 'c1',
            name: 'JSS 2A',
            academicSection: 'jss',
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
          's2',
          RosterStudent(
            id: 's2',
            admissionNumber: 'ALM/2026/002',
            fullName: 'Ibrahim Musa',
            classId: 'c1',
          ),
        );

        final enrollmentsBox = Hive.box<StudentEnrollmentRecord>(HiveBoxes.studentEnrollments);
        await enrollmentsBox.put(
          'enr-1',
          StudentEnrollmentRecord(
            id: 'enr-1',
            studentId: 's2',
            sectionSubjectId: 'sec-1',
            classId: 'c1',
            termId: 'term-1',
            subjectCode: 'ARB',
            subjectName: 'Arabic Language',
            isActive: true,
          ),
        );
        await enrollmentsBox.put(
          'enr-2',
          StudentEnrollmentRecord(
            id: 'enr-2',
            studentId: 's2',
            sectionSubjectId: 'sec-2',
            classId: 'c1',
            termId: 'term-1',
            subjectCode: 'FRE',
            subjectName: 'French Language',
            isActive: false, // Exception!
          ),
        );
      });

      await tester.pumpWidget(createEnrollmentScreen(initialClassId: 'c1'));
      await tester.pumpAndSettle();

      expect(find.text('Ibrahim Musa'), findsOneWidget);
      expect(find.text('1 Dropped Exception'), findsOneWidget);

      // Tap student tile to expand details
      await tester.tap(find.text('Ibrahim Musa'));
      await tester.pumpAndSettle();

      expect(find.textContaining('French Language'), findsOneWidget);
      expect(find.text('DROPPED SUBJECT EXCEPTIONS:'), findsOneWidget);
      expect(find.text('ARB'), findsOneWidget);
    });

    testWidgets('Exceptions Only filter chip filters roster to exception students only', (tester) async {
      await tester.runAsync(() async {
        final classesBox = Hive.box<AssignedClass>(HiveBoxes.assignedClasses);
        await classesBox.put(
          'c1',
          AssignedClass(
            id: 'c1',
            name: 'JSS 3B',
            academicSection: 'jss',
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
            fullName: 'Amina Normal',
            classId: 'c1',
          ),
        );
        await studentsBox.put(
          's2',
          RosterStudent(
            id: 's2',
            admissionNumber: 'ALM/2026/002',
            fullName: 'Ibrahim Dropped',
            classId: 'c1',
          ),
        );

        final enrollmentsBox = Hive.box<StudentEnrollmentRecord>(HiveBoxes.studentEnrollments);
        await enrollmentsBox.put(
          'enr-1',
          StudentEnrollmentRecord(
            id: 'enr-1',
            studentId: 's1',
            sectionSubjectId: 'sec-1',
            classId: 'c1',
            termId: 'term-1',
            subjectCode: 'ARB',
            subjectName: 'Arabic Language',
            isActive: true,
          ),
        );
        await enrollmentsBox.put(
          'enr-2',
          StudentEnrollmentRecord(
            id: 'enr-2',
            studentId: 's2',
            sectionSubjectId: 'sec-2',
            classId: 'c1',
            termId: 'term-1',
            subjectCode: 'FRE',
            subjectName: 'French',
            isActive: false,
          ),
        );
      });

      await tester.pumpWidget(createEnrollmentScreen(initialClassId: 'c1'));
      await tester.pumpAndSettle();

      expect(find.text('Amina Normal'), findsOneWidget);
      expect(find.text('Ibrahim Dropped'), findsOneWidget);

      // Tap "Exceptions Only" filter chip
      await tester.tap(find.text('Exceptions Only'));
      await tester.pumpAndSettle();

      expect(find.text('Amina Normal'), findsNothing);
      expect(find.text('Ibrahim Dropped'), findsOneWidget);
    });
  });
}
