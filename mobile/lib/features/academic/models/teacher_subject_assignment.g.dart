// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'teacher_subject_assignment.dart';

// **************************************************************************
// TypeAdapterGenerator
// **************************************************************************

class TeacherSubjectAssignmentAdapter
    extends TypeAdapter<TeacherSubjectAssignment> {
  @override
  final int typeId = 3;

  @override
  TeacherSubjectAssignment read(BinaryReader reader) {
    final numOfFields = reader.readByte();
    final fields = <int, dynamic>{
      for (int i = 0; i < numOfFields; i++) reader.readByte(): reader.read(),
    };
    return TeacherSubjectAssignment(
      id: fields[0] as String,
      classId: fields[1] as String,
      className: fields[2] as String,
      sectionSubjectId: fields[3] as String,
      subjectCode: fields[4] as String,
      subjectName: fields[5] as String,
      isSubmitted: fields[6] as bool,
      submittedAt: fields[7] as String?,
    );
  }

  @override
  void write(BinaryWriter writer, TeacherSubjectAssignment obj) {
    writer
      ..writeByte(8)
      ..writeByte(0)
      ..write(obj.id)
      ..writeByte(1)
      ..write(obj.classId)
      ..writeByte(2)
      ..write(obj.className)
      ..writeByte(3)
      ..write(obj.sectionSubjectId)
      ..writeByte(4)
      ..write(obj.subjectCode)
      ..writeByte(5)
      ..write(obj.subjectName)
      ..writeByte(6)
      ..write(obj.isSubmitted)
      ..writeByte(7)
      ..write(obj.submittedAt);
  }

  @override
  int get hashCode => typeId.hashCode;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is TeacherSubjectAssignmentAdapter &&
          runtimeType == other.runtimeType &&
          typeId == other.typeId;
}
