// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'roster_student.dart';

// **************************************************************************
// TypeAdapterGenerator
// **************************************************************************

class RosterStudentAdapter extends TypeAdapter<RosterStudent> {
  @override
  final int typeId = 2;

  @override
  RosterStudent read(BinaryReader reader) {
    final numOfFields = reader.readByte();
    final fields = <int, dynamic>{
      for (int i = 0; i < numOfFields; i++) reader.readByte(): reader.read(),
    };
    return RosterStudent(
      id: fields[0] as String,
      admissionNumber: fields[1] as String,
      fullName: fields[2] as String,
      classId: fields[3] as String,
    );
  }

  @override
  void write(BinaryWriter writer, RosterStudent obj) {
    writer
      ..writeByte(4)
      ..writeByte(0)
      ..write(obj.id)
      ..writeByte(1)
      ..write(obj.admissionNumber)
      ..writeByte(2)
      ..write(obj.fullName)
      ..writeByte(3)
      ..write(obj.classId);
  }

  @override
  int get hashCode => typeId.hashCode;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is RosterStudentAdapter &&
          runtimeType == other.runtimeType &&
          typeId == other.typeId;
}
