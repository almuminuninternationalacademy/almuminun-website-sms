import 'package:hive_flutter/hive_flutter.dart';
import '../../features/academic/models/academic_context.dart';
import '../../features/academic/models/assigned_class.dart';
import '../../features/academic/models/roster_student.dart';
import '../../features/academic/models/teacher_subject_assignment.dart';
import '../../features/attendance/models/attendance_record.dart';
import '../../features/enrollment/models/student_enrollment_record.dart';
import '../../features/remarks/models/term_remark_record.dart';
import '../../features/scores/models/subject_score_record.dart';
import '../../features/sync/models/sync_metadata.dart';
import '../providers/locale_provider.dart';
import 'hive_boxes.dart';

class HiveService {
  static bool _adaptersRegistered = false;

  /// Registers all typed Hive adapters. Safe to call multiple times.
  static void registerAdapters() {
    if (_adaptersRegistered) return;

    if (!Hive.isAdapterRegistered(0)) {
      Hive.registerAdapter(ActiveAcademicContextAdapter());
    }
    if (!Hive.isAdapterRegistered(1)) {
      Hive.registerAdapter(AssignedClassAdapter());
    }
    if (!Hive.isAdapterRegistered(2)) {
      Hive.registerAdapter(RosterStudentAdapter());
    }
    if (!Hive.isAdapterRegistered(3)) {
      Hive.registerAdapter(TeacherSubjectAssignmentAdapter());
    }
    if (!Hive.isAdapterRegistered(4)) {
      Hive.registerAdapter(SyncMetadataAdapter());
    }
    if (!Hive.isAdapterRegistered(5)) {
      Hive.registerAdapter(AttendanceRecordAdapter());
    }
    if (!Hive.isAdapterRegistered(6)) {
      Hive.registerAdapter(StudentEnrollmentRecordAdapter());
    }
    if (!Hive.isAdapterRegistered(7)) {
      Hive.registerAdapter(TermRemarkRecordAdapter());
    }
    if (!Hive.isAdapterRegistered(8)) {
      Hive.registerAdapter(SubjectScoreRecordAdapter());
    }

    _adaptersRegistered = true;
  }

  /// Initializes Hive for Flutter and opens all typed boxes.
  static Future<void> init() async {
    await Hive.initFlutter();
    registerAdapters();
    await openBoxes();
  }

  /// Opens the five core boxes needed for teacher data & sync.
  static Future<void> openBoxes() async {
    await Future.wait([
      Hive.openBox<ActiveAcademicContext>(HiveBoxes.academicContext),
      Hive.openBox<AssignedClass>(HiveBoxes.assignedClasses),
      Hive.openBox<RosterStudent>(HiveBoxes.rosterStudents),
      Hive.openBox<TeacherSubjectAssignment>(HiveBoxes.subjectAssignments),
      Hive.openBox<SyncMetadata>(HiveBoxes.syncMetadata),
      Hive.openBox<AttendanceRecord>(HiveBoxes.attendanceRecords),
      Hive.openBox<StudentEnrollmentRecord>(HiveBoxes.studentEnrollments),
      Hive.openBox<TermRemarkRecord>(HiveBoxes.termRemarks),
      Hive.openBox<SubjectScoreRecord>(HiveBoxes.subjectScores),
      Hive.openBox<String>(HiveBoxes.pendingSubmissions),
      Hive.openBox<dynamic>(appSettingsBoxName),
    ]);
  }

  /// Clears all teacher boxes on logout or fresh sync
  static Future<void> clearAllBoxes() async {
    if (Hive.isBoxOpen(HiveBoxes.academicContext)) {
      await Hive.box<ActiveAcademicContext>(HiveBoxes.academicContext).clear();
    }
    if (Hive.isBoxOpen(HiveBoxes.assignedClasses)) {
      await Hive.box<AssignedClass>(HiveBoxes.assignedClasses).clear();
    }
    if (Hive.isBoxOpen(HiveBoxes.rosterStudents)) {
      await Hive.box<RosterStudent>(HiveBoxes.rosterStudents).clear();
    }
    if (Hive.isBoxOpen(HiveBoxes.subjectAssignments)) {
      await Hive.box<TeacherSubjectAssignment>(HiveBoxes.subjectAssignments).clear();
    }
    if (Hive.isBoxOpen(HiveBoxes.syncMetadata)) {
      await Hive.box<SyncMetadata>(HiveBoxes.syncMetadata).clear();
    }
    if (Hive.isBoxOpen(HiveBoxes.attendanceRecords)) {
      await Hive.box<AttendanceRecord>(HiveBoxes.attendanceRecords).clear();
    }
    if (Hive.isBoxOpen(HiveBoxes.studentEnrollments)) {
      await Hive.box<StudentEnrollmentRecord>(HiveBoxes.studentEnrollments).clear();
    }
    if (Hive.isBoxOpen(HiveBoxes.termRemarks)) {
      await Hive.box<TermRemarkRecord>(HiveBoxes.termRemarks).clear();
    }
    if (Hive.isBoxOpen(HiveBoxes.subjectScores)) {
      await Hive.box<SubjectScoreRecord>(HiveBoxes.subjectScores).clear();
    }
    if (Hive.isBoxOpen(HiveBoxes.pendingSubmissions)) {
      await Hive.box<String>(HiveBoxes.pendingSubmissions).clear();
    }
  }
}

