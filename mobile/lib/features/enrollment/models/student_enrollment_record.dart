import 'package:hive/hive.dart';

part 'student_enrollment_record.g.dart';

@HiveType(typeId: 6)
class StudentEnrollmentRecord extends HiveObject {
  @HiveField(0)
  final String id; // uuid or "$studentId-$sectionSubjectId"

  @HiveField(1)
  final String studentId;

  @HiveField(2)
  final String sectionSubjectId;

  @HiveField(3)
  final String classId;

  @HiveField(4)
  final String termId;

  @HiveField(5)
  final String subjectCode;

  @HiveField(6)
  final String subjectName;

  @HiveField(7)
  final bool isActive; // true = enrolled (default), false = dropped exception

  StudentEnrollmentRecord({
    required this.id,
    required this.studentId,
    required this.sectionSubjectId,
    required this.classId,
    required this.termId,
    required this.subjectCode,
    required this.subjectName,
    required this.isActive,
  });

  bool get isEnrolled => isActive;
  bool get isDropped => !isActive;

  factory StudentEnrollmentRecord.fromSupabase(Map<String, dynamic> map) {
    final sectionSubject = map['section_subjects'] as Map<String, dynamic>?;
    final subject = sectionSubject?['subjects'] as Map<String, dynamic>?;

    return StudentEnrollmentRecord(
      id: map['id'] as String,
      studentId: map['student_id'] as String,
      sectionSubjectId: map['section_subject_id'] as String,
      classId: map['class_id'] as String,
      termId: map['term_id'] as String,
      subjectCode: (sectionSubject?['code'] ?? '') as String,
      subjectName: (subject?['name'] ?? '') as String,
      isActive: (map['is_active'] as bool?) ?? true,
    );
  }

  Map<String, dynamic> toJson() => {
    'id': id,
    'student_id': studentId,
    'section_subject_id': sectionSubjectId,
    'class_id': classId,
    'term_id': termId,
    'subject_code': subjectCode,
    'subject_name': subjectName,
    'is_active': isActive,
  };
}

