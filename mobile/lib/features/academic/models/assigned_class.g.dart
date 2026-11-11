// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'assigned_class.dart';

// **************************************************************************
// TypeAdapterGenerator
// **************************************************************************

class AssignedClassAdapter extends TypeAdapter<AssignedClass> {
  @override
  final int typeId = 1;

  @override
  AssignedClass read(BinaryReader reader) {
    final numOfFields = reader.readByte();
    final fields = <int, dynamic>{
      for (int i = 0; i < numOfFields; i++) reader.readByte(): reader.read(),
    };
    return AssignedClass(
      id: fields[0] as String,
      name: fields[1] as String,
      academicSection: fields[2] as String,
      isFormMaster: fields[3] as bool,
    );
  }

  @override
  void write(BinaryWriter writer, AssignedClass obj) {
    writer
      ..writeByte(4)
      ..writeByte(0)
      ..write(obj.id)
      ..writeByte(1)
      ..write(obj.name)
      ..writeByte(2)
      ..write(obj.academicSection)
      ..writeByte(3)
      ..write(obj.isFormMaster);
  }

  @override
  int get hashCode => typeId.hashCode;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is AssignedClassAdapter &&
          runtimeType == other.runtimeType &&
          typeId == other.typeId;
}
