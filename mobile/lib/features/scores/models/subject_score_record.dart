import 'package:hive/hive.dart';
import '../utils/score_grade_evaluator.dart';

part 'subject_score_record.g.dart';

class ScoreSyncStatus {
  static const String pending = 'pending';
  static const String synced = 'synced';
  static const String failed = 'failed';
  static const String rejectedLocked = 'rejected_locked';
}

@HiveType(typeId: 8)
class SubjectScoreRecord extends HiveObject {
  @HiveField(0)
  final String id; // Composite key: "$studentId-$sectionSubjectId-$termId"

  @HiveField(1)
  final String studentId;

  @HiveField(2)
  final String sectionSubjectId;

  @HiveField(3)
  final String termId;

  @HiveField(4)
  final String classId;

  @HiveField(5)
  final String assignmentId;

  @HiveField(6)
  final double? ca1; // 0–20

  @HiveField(7)
  final double? ca2; // 0–20

  @HiveField(8)
  final double? exam; // 0–60

  @HiveField(9)
  final String syncStatus;

  @HiveField(10)
  final DateTime updatedAt;

  @HiveField(11)
  final String? syncError;

  @HiveField(12)
  final String? remark;

  @HiveField(13)
  final int retryCount;

  @HiveField(14)
  final DateTime? lastAttemptAt;

  SubjectScoreRecord({
    required this.id,
    required this.studentId,
    required this.sectionSubjectId,
    required this.termId,
    required this.classId,
    required this.assignmentId,
    this.ca1,
    this.ca2,
    this.exam,
    this.syncStatus = ScoreSyncStatus.pending,
    required this.updatedAt,
    this.syncError,
    this.remark,
    this.retryCount = 0,
    this.lastAttemptAt,
  });

  /// Factory creating record with composite key "$studentId-$sectionSubjectId-$termId"
  factory SubjectScoreRecord.create({
    required String studentId,
    required String sectionSubjectId,
    required String termId,
    required String classId,
    required String assignmentId,
    double? ca1,
    double? ca2,
    double? exam,
    String syncStatus = ScoreSyncStatus.pending,
    DateTime? updatedAt,
    String? syncError,
    String? remark,
    int retryCount = 0,
    DateTime? lastAttemptAt,
  }) {
    return SubjectScoreRecord(
      id: '$studentId-$sectionSubjectId-$termId',
      studentId: studentId,
      sectionSubjectId: sectionSubjectId,
      termId: termId,
      classId: classId,
      assignmentId: assignmentId,
      ca1: ScoreGradeEvaluator.clampCa(ca1),
      ca2: ScoreGradeEvaluator.clampCa(ca2),
      exam: ScoreGradeEvaluator.clampExam(exam),
      syncStatus: syncStatus,
      updatedAt: updatedAt ?? DateTime.now(),
      syncError: syncError,
      remark: remark,
      retryCount: retryCount,
      lastAttemptAt: lastAttemptAt,
    );
  }

  /// Live computed total score (0–100) or null if all fields are empty
  double? get total => ScoreGradeEvaluator.computeTotal(ca1, ca2, exam);

  /// Letter grade per locked Nigerian standard scale (A, B, C, D, E, F)
  String get grade => ScoreGradeEvaluator.evaluateGrade(total)?.grade ?? '-';

  /// Full grade and remark evaluation
  GradeResult? get gradeResult => ScoreGradeEvaluator.evaluateGrade(total);

  /// True if CA1, CA2, and Exam are all non-null
  bool get isComplete => ScoreGradeEvaluator.isComplete(ca1, ca2, exam);

  bool get isPending => syncStatus == ScoreSyncStatus.pending;
  bool get isSynced => syncStatus == ScoreSyncStatus.synced;
  bool get isFailed => syncStatus == ScoreSyncStatus.failed;
  bool get isRejected => syncStatus == ScoreSyncStatus.rejectedLocked;

  SubjectScoreRecord copyWith({
    String? id,
    String? studentId,
    String? sectionSubjectId,
    String? termId,
    String? classId,
    String? assignmentId,
    double? ca1,
    double? ca2,
    double? exam,
    String? syncStatus,
    DateTime? updatedAt,
    String? syncError,
    String? remark,
    int? retryCount,
    DateTime? lastAttemptAt,
  }) {
    return SubjectScoreRecord(
      id: id ?? this.id,
      studentId: studentId ?? this.studentId,
      sectionSubjectId: sectionSubjectId ?? this.sectionSubjectId,
      termId: termId ?? this.termId,
      classId: classId ?? this.classId,
      assignmentId: assignmentId ?? this.assignmentId,
      ca1: ca1 ?? this.ca1,
      ca2: ca2 ?? this.ca2,
      exam: exam ?? this.exam,
      syncStatus: syncStatus ?? this.syncStatus,
      updatedAt: updatedAt ?? this.updatedAt,
      syncError: syncError,
      remark: remark ?? this.remark,
      retryCount: retryCount ?? this.retryCount,
      lastAttemptAt: lastAttemptAt ?? this.lastAttemptAt,
    );
  }

  /// Serializes to Supabase PostgreSQL `subject_scores` table payload
  Map<String, dynamic> toSupabaseMap(String teacherId) => {
    'student_id': studentId,
    'section_subject_id': sectionSubjectId,
    'term_id': termId,
    'ca1': ca1,
    'ca2': ca2,
    'exam': exam,
    'remark': remark,
    'recorded_by': teacherId,
    'updated_at': updatedAt.toIso8601String(),
  };

  factory SubjectScoreRecord.fromSupabase(
    Map<String, dynamic> map, {
    required String classId,
    required String assignmentId,
  }) {
    final sId = map['student_id'] as String;
    final ssId = map['section_subject_id'] as String;
    final tId = map['term_id'] as String;

    return SubjectScoreRecord(
      id: '$sId-$ssId-$tId',
      studentId: sId,
      sectionSubjectId: ssId,
      termId: tId,
      classId: classId,
      assignmentId: assignmentId,
      ca1: map['ca1'] != null ? (map['ca1'] as num).toDouble() : null,
      ca2: map['ca2'] != null ? (map['ca2'] as num).toDouble() : null,
      exam: map['exam'] != null ? (map['exam'] as num).toDouble() : null,
      syncStatus: ScoreSyncStatus.synced,
      updatedAt: map['updated_at'] != null
          ? DateTime.tryParse(map['updated_at'] as String) ?? DateTime.now()
          : DateTime.now(),
      remark: map['remark'] as String?,
    );
  }
}

