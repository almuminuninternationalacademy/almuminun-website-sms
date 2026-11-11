import 'package:hive/hive.dart';

part 'roster_student.g.dart';

@HiveType(typeId: 2)
class RosterStudent extends HiveObject {
  @HiveField(0)
  final String id;

  @HiveField(1)
  final String admissionNumber;

  @HiveField(2)
  final String fullName;

  @HiveField(3)
  final String classId;

  RosterStudent({
    required this.id,
    required this.admissionNumber,
    required this.fullName,
    required this.classId,
  });

  Map<String, dynamic> toJson() => {
    'id': id,
    'admission_number': admissionNumber,
    'full_name': fullName,
    'class_id': classId,
  };

  factory RosterStudent.fromJson(Map<String, dynamic> json) {
    return RosterStudent(
      id: json['id'] as String,
      admissionNumber: json['admission_number'] as String,
      fullName: json['full_name'] as String,
      classId: json['class_id'] as String,
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is RosterStudent &&
          runtimeType == other.runtimeType &&
          id == other.id &&
          admissionNumber == other.admissionNumber &&
          fullName == other.fullName &&
          classId == other.classId;

  @override
  int get hashCode =>
      id.hashCode ^
      admissionNumber.hashCode ^
      fullName.hashCode ^
      classId.hashCode;
}

