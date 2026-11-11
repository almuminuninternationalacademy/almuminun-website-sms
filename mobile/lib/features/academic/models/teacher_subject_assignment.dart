import 'package:hive/hive.dart';

part 'teacher_subject_assignment.g.dart';

@HiveType(typeId: 3)
class TeacherSubjectAssignment extends HiveObject {
  @HiveField(0)
  final String id;

  @HiveField(1)
  final String classId;

  @HiveField(2)
  final String className;

  @HiveField(3)
  final String sectionSubjectId;

  @HiveField(4)
  final String subjectCode;

  @HiveField(5)
  final String subjectName;

  @HiveField(6)
  final bool isSubmitted;

  @HiveField(7)
  final String? submittedAt;

  TeacherSubjectAssignment({
    required this.id,
    required this.classId,
    required this.className,
    required this.sectionSubjectId,
    required this.subjectCode,
    required this.subjectName,
    required this.isSubmitted,
    this.submittedAt,
  });

  TeacherSubjectAssignment copyWith({
    String? id,
    String? classId,
    String? className,
    String? sectionSubjectId,
    String? subjectCode,
    String? subjectName,
    bool? isSubmitted,
    String? submittedAt,
  }) {
    return TeacherSubjectAssignment(
      id: id ?? this.id,
      classId: classId ?? this.classId,
      className: className ?? this.className,
      sectionSubjectId: sectionSubjectId ?? this.sectionSubjectId,
      subjectCode: subjectCode ?? this.subjectCode,
      subjectName: subjectName ?? this.subjectName,
      isSubmitted: isSubmitted ?? this.isSubmitted,
      submittedAt: submittedAt ?? this.submittedAt,
    );
  }

  Map<String, dynamic> toJson() => {
    'id': id,
    'class_id': classId,
    'class_name': className,
    'section_subject_id': sectionSubjectId,
    'subject_code': subjectCode,
    'subject_name': subjectName,
    'is_submitted': isSubmitted,
    'submitted_at': submittedAt,
  };

  factory TeacherSubjectAssignment.fromJson(Map<String, dynamic> json) {
    return TeacherSubjectAssignment(
      id: json['id'] as String,
      classId: json['class_id'] as String,
      className: json['class_name'] as String,
      sectionSubjectId: json['section_subject_id'] as String,
      subjectCode: json['subject_code'] as String,
      subjectName: json['subject_name'] as String,
      isSubmitted: json['is_submitted'] as bool? ?? false,
      submittedAt: json['submitted_at'] as String?,
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is TeacherSubjectAssignment &&
          runtimeType == other.runtimeType &&
          id == other.id &&
          classId == other.classId &&
          sectionSubjectId == other.sectionSubjectId &&
          subjectCode == other.subjectCode &&
          isSubmitted == other.isSubmitted;

  @override
  int get hashCode =>
      id.hashCode ^
      classId.hashCode ^
      sectionSubjectId.hashCode ^
      subjectCode.hashCode ^
      isSubmitted.hashCode;
}

