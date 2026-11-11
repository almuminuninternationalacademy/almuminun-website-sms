import 'package:hive/hive.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../../../core/database/hive_boxes.dart';
import '../../academic/models/academic_context.dart';
import '../../academic/models/assigned_class.dart';
import '../../academic/models/roster_student.dart';
import '../../academic/models/teacher_subject_assignment.dart';
import '../../enrollment/models/student_enrollment_record.dart';
import '../../remarks/models/term_remark_record.dart';
import '../../scores/models/subject_score_record.dart';
import '../models/sync_metadata.dart';
import '../models/sync_result.dart';

abstract class SyncRepository {
  Future<SyncResult> syncTeacherData({required String teacherId});
}

class SupabaseSyncRepository implements SyncRepository {
  final SupabaseClient? supabaseClient;
  final Box<ActiveAcademicContext>? academicContextBox;
  final Box<AssignedClass>? assignedClassesBox;
  final Box<RosterStudent>? rosterStudentsBox;
  final Box<TeacherSubjectAssignment>? subjectAssignmentsBox;
  final Box<SyncMetadata>? syncMetadataBox;
  final Box<StudentEnrollmentRecord>? studentEnrollmentsBox;
  final Box<TermRemarkRecord>? termRemarksBox;
  final Box<SubjectScoreRecord>? subjectScoresBox;

  SupabaseSyncRepository({
    this.supabaseClient,
    this.academicContextBox,
    this.assignedClassesBox,
    this.rosterStudentsBox,
    this.subjectAssignmentsBox,
    this.syncMetadataBox,
    this.studentEnrollmentsBox,
    this.termRemarksBox,
    this.subjectScoresBox,
  });

  Box<ActiveAcademicContext> get _contextBox =>
      academicContextBox ?? Hive.box<ActiveAcademicContext>(HiveBoxes.academicContext);

  Box<AssignedClass> get _classesBox =>
      assignedClassesBox ?? Hive.box<AssignedClass>(HiveBoxes.assignedClasses);

  Box<RosterStudent> get _studentsBox =>
      rosterStudentsBox ?? Hive.box<RosterStudent>(HiveBoxes.rosterStudents);

  Box<TeacherSubjectAssignment> get _assignmentsBox =>
      subjectAssignmentsBox ??
      Hive.box<TeacherSubjectAssignment>(HiveBoxes.subjectAssignments);

  Box<SyncMetadata> get _metaBox =>
      syncMetadataBox ?? Hive.box<SyncMetadata>(HiveBoxes.syncMetadata);

  Box<StudentEnrollmentRecord> get _enrollmentsBox =>
      studentEnrollmentsBox ?? Hive.box<StudentEnrollmentRecord>(HiveBoxes.studentEnrollments);

  Box<TermRemarkRecord> get _remarksBox =>
      termRemarksBox ?? Hive.box<TermRemarkRecord>(HiveBoxes.termRemarks);

  Box<SubjectScoreRecord> get _scoresBox =>
      subjectScoresBox ?? Hive.box<SubjectScoreRecord>(HiveBoxes.subjectScores);

  @override
  Future<SyncResult> syncTeacherData({required String teacherId}) async {
    if (supabaseClient == null) {
      return SyncResult.failure('Supabase client not provided.');
    }

    try {
      // 1. Fetch active term & session from Supabase
      final dynamic termData = await supabaseClient!
          .from('terms')
          .select('id, name, starts_on, ends_on, sessions(id, label)')
          .eq('is_current', true)
          .maybeSingle();

      if (termData == null) {
        final meta = SyncMetadata(
          lastSyncedAt: _metaBox.get('metadata')?.lastSyncedAt,
          isSuccess: false,
          errorMessage: 'No active academic term configured in the system.',
        );
        await _metaBox.put('metadata', meta);
        return SyncResult.failure('No active academic term configured in the system.');
      }

      final termId = (termData as Map)['id'] as String;

      // 2. Fetch Form Master assignments for this teacher in the active term
      final dynamic fmData = await supabaseClient!
          .from('class_teachers')
          .select('id, class_id, term_id, classes(id, name, academic_section)')
          .eq('teacher_id', teacherId)
          .eq('term_id', termId);

      // 3. Fetch Subject Teacher assignments for this teacher in the active term
      final dynamic subData = await supabaseClient!
          .from('teacher_subject_assignments')
          .select('''
            id,
            class_id,
            section_subject_id,
            is_submitted,
            submitted_at,
            classes(id, name, academic_section),
            section_subjects(id, code, subjects(name))
          ''')
          .eq('teacher_id', teacherId)
          .eq('term_id', termId);

      // Collect relevant class IDs for student roster query
      final classIds = <String>{};
      if (fmData is List) {
        for (final item in fmData) {
          final row = item as Map;
          if (row['classes'] != null) {
            final cid = (row['classes'] as Map)['id'] as String?;
            if (cid != null) classIds.add(cid);
          }
        }
      }
      final sectionSubjectIds = <String>{};
      if (subData is List) {
        for (final item in subData) {
          final cid = (item as Map)['class_id'] as String?;
          if (cid != null) classIds.add(cid);
          final ssid = item['section_subject_id'] as String?;
          if (ssid != null) sectionSubjectIds.add(ssid);
        }
      }

      dynamic stuData;
      dynamic enrollmentsData;
      dynamic remarksData;
      dynamic scoresData;
      if (classIds.isNotEmpty) {
        stuData = await supabaseClient!
            .from('students')
            .select('id, admission_number, full_name, class_id')
            .inFilter('class_id', classIds.toList())
            .order('full_name', ascending: true);

        enrollmentsData = await supabaseClient!
            .from('student_subject_enrollments')
            .select('''
              id,
              student_id,
              section_subject_id,
              class_id,
              term_id,
              is_active,
              section_subjects(id, code, subjects(name))
            ''')
            .inFilter('class_id', classIds.toList())
            .eq('term_id', termId);

        remarksData = await supabaseClient!
            .from('class_term_remarks')
            .select('id, student_id, class_id, term_id, form_teacher_remark')
            .inFilter('class_id', classIds.toList())
            .eq('term_id', termId);

        if (sectionSubjectIds.isNotEmpty) {
          scoresData = await supabaseClient!
              .from('subject_scores')
              .select('id, student_id, section_subject_id, term_id, ca1, ca2, exam, remark, updated_at')
              .inFilter('section_subject_id', sectionSubjectIds.toList())
              .eq('term_id', termId);
        }
      }

      return await populateFromData(
        termData: termData,
        formMasterData: fmData,
        subjectAssignmentData: subData,
        studentsData: stuData,
        enrollmentsData: enrollmentsData,
        remarksData: remarksData,
        scoresData: scoresData,
      );
    } catch (e) {
      final prevMeta = _metaBox.get('metadata');
      final errorMeta = SyncMetadata(
        lastSyncedAt: prevMeta?.lastSyncedAt,
        isSuccess: false,
        errorMessage: e.toString(),
      );
      await _metaBox.put('metadata', errorMeta);
      return SyncResult.failure(e.toString());
    }
  }

  /// Populates all Hive boxes from raw decoded data, replacing stale data.
  Future<SyncResult> populateFromData({
    required dynamic termData,
    required dynamic formMasterData,
    required dynamic subjectAssignmentData,
    required dynamic studentsData,
    dynamic enrollmentsData,
    dynamic remarksData,
    dynamic scoresData,
  }) async {
    if (termData == null) {
      final meta = SyncMetadata(
        lastSyncedAt: _metaBox.get('metadata')?.lastSyncedAt,
        isSuccess: false,
        errorMessage: 'No active academic term configured in the system.',
      );
      await _metaBox.put('metadata', meta);
      return SyncResult.failure('No active academic term configured in the system.');
    }

    final termMap = Map<String, dynamic>.from(termData as Map);
    final sessionMap = termMap['sessions'] != null
        ? Map<String, dynamic>.from(termMap['sessions'] as Map)
        : null;

    final sessionId = sessionMap?['id'] as String? ?? '';
    final sessionLabel = sessionMap?['label'] as String? ?? 'Active Session';
    final termId = termMap['id'] as String;
    final termName = termMap['name'] as String;
    final startsOn = termMap['starts_on'] as String?;
    final endsOn = termMap['ends_on'] as String?;

    final academicContext = ActiveAcademicContext(
      sessionId: sessionId,
      sessionLabel: sessionLabel,
      termId: termId,
      termName: termName,
      startsOn: startsOn,
      endsOn: endsOn,
    );

    final classesMap = <String, AssignedClass>{};

    // 1. Process Form Master classes
    if (formMasterData != null && formMasterData is List) {
      for (final item in formMasterData) {
        final row = Map<String, dynamic>.from(item as Map);
        if (row['classes'] != null) {
          final classMap = Map<String, dynamic>.from(row['classes'] as Map);
          final classId = classMap['id'] as String;
          classesMap[classId] = AssignedClass(
            id: classId,
            name: classMap['name'] as String,
            academicSection: classMap['academic_section'] as String,
            isFormMaster: true,
          );
        }
      }
    }

    // 2. Process Subject assignments
    final subjectAssignments = <TeacherSubjectAssignment>[];

    if (subjectAssignmentData != null && subjectAssignmentData is List) {
      for (final item in subjectAssignmentData) {
        final row = Map<String, dynamic>.from(item as Map);
        final classMap = row['classes'] != null
            ? Map<String, dynamic>.from(row['classes'] as Map)
            : null;
        final secSubMap = row['section_subjects'] != null
            ? Map<String, dynamic>.from(row['section_subjects'] as Map)
            : null;
        final subMap = secSubMap?['subjects'] != null
            ? Map<String, dynamic>.from(secSubMap!['subjects'] as Map)
            : null;

        final classId = row['class_id'] as String;
        final className = classMap?['name'] as String? ?? 'Class';
        final academicSection = classMap?['academic_section'] as String? ?? 'primary';

        if (!classesMap.containsKey(classId)) {
          classesMap[classId] = AssignedClass(
            id: classId,
            name: className,
            academicSection: academicSection,
            isFormMaster: false,
          );
        }

        subjectAssignments.add(
          TeacherSubjectAssignment(
            id: row['id'] as String,
            classId: classId,
            className: className,
            sectionSubjectId: row['section_subject_id'] as String,
            subjectCode: secSubMap?['code'] as String? ?? '',
            subjectName: subMap?['name'] as String? ?? '',
            isSubmitted: row['is_submitted'] as bool? ?? false,
            submittedAt: row['submitted_at'] as String?,
          ),
        );
      }
    }

    // 3. Process students
    final rosterStudents = <RosterStudent>[];

    if (studentsData != null && studentsData is List) {
      for (final item in studentsData) {
        final row = Map<String, dynamic>.from(item as Map);
        rosterStudents.add(
          RosterStudent(
            id: row['id'] as String,
            admissionNumber: row['admission_number'] as String,
            fullName: row['full_name'] as String,
            classId: row['class_id'] as String,
          ),
        );
      }
    }

    // 4. Overwrite local Hive boxes
    await _contextBox.put('current', academicContext);

    await _classesBox.clear();
    await _classesBox.putAll({
      for (final c in classesMap.values) c.id: c,
    });

    await _studentsBox.clear();
    await _studentsBox.putAll({
      for (final s in rosterStudents) s.id: s,
    });

    await _assignmentsBox.clear();
    await _assignmentsBox.putAll({
      for (final a in subjectAssignments) a.id: a,
    });

    if (enrollmentsData != null && enrollmentsData is List) {
      final enrollments = <StudentEnrollmentRecord>[];
      for (final item in enrollmentsData) {
        final row = Map<String, dynamic>.from(item as Map);
        enrollments.add(StudentEnrollmentRecord.fromSupabase(row));
      }
      await _enrollmentsBox.clear();
      await _enrollmentsBox.putAll({
        for (final e in enrollments) e.id: e,
      });
    }

    if (remarksData != null && remarksData is List) {
      final Map<String, TermRemarkRecord> remarksEntries = {};
      for (final item in remarksData) {
        final row = Map<String, dynamic>.from(item as Map);
        final record = TermRemarkRecord.fromSupabase(row);
        final local = _remarksBox.get(record.id);
        if (local == null || local.isSynced) {
          remarksEntries[record.id] = record;
        }
      }
      if (remarksEntries.isNotEmpty) {
        await _remarksBox.putAll(remarksEntries);
      }
    }

    if (scoresData != null && scoresData is List) {
      final Map<String, SubjectScoreRecord> scoresEntries = {};
      for (final item in scoresData) {
        final row = Map<String, dynamic>.from(item as Map);
        final ssId = row['section_subject_id'] as String? ?? '';
        final matchingAssignment =
            subjectAssignments.where((a) => a.sectionSubjectId == ssId).firstOrNull;
        final record = SubjectScoreRecord.fromSupabase(
          row,
          classId: matchingAssignment?.classId ?? '',
          assignmentId: matchingAssignment?.id ?? '',
        );
        final local = _scoresBox.get(record.id);
        if (local == null || local.isSynced) {
          scoresEntries[record.id] = record;
        }
      }
      if (scoresEntries.isNotEmpty) {
        await _scoresBox.putAll(scoresEntries);
      }
    }

    final now = DateTime.now();
    final metadata = SyncMetadata(
      lastSyncedAt: now,
      isSuccess: true,
      errorMessage: null,
    );
    await _metaBox.put('metadata', metadata);

    return SyncResult.success(
      academicContext: academicContext,
      classesCount: classesMap.length,
      studentsCount: rosterStudents.length,
      assignmentsCount: subjectAssignments.length,
      syncedAt: now,
    );
  }
}
