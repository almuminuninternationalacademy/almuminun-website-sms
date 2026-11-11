import 'package:hive/hive.dart';

part 'assigned_class.g.dart';

@HiveType(typeId: 1)
class AssignedClass extends HiveObject {
  @HiveField(0)
  final String id;

  @HiveField(1)
  final String name;

  @HiveField(2)
  final String academicSection; // 'primary' | 'jss' | 'sss'

  @HiveField(3)
  final bool isFormMaster;

  AssignedClass({
    required this.id,
    required this.name,
    required this.academicSection,
    required this.isFormMaster,
  });

  Map<String, dynamic> toJson() => {
    'id': id,
    'name': name,
    'academic_section': academicSection,
    'is_form_master': isFormMaster,
  };

  factory AssignedClass.fromJson(Map<String, dynamic> json) {
    return AssignedClass(
      id: json['id'] as String,
      name: json['name'] as String,
      academicSection: json['academic_section'] as String,
      isFormMaster: json['is_form_master'] as bool? ?? false,
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is AssignedClass &&
          runtimeType == other.runtimeType &&
          id == other.id &&
          name == other.name &&
          academicSection == other.academicSection &&
          isFormMaster == other.isFormMaster;

  @override
  int get hashCode =>
      id.hashCode ^
      name.hashCode ^
      academicSection.hashCode ^
      isFormMaster.hashCode;
}

