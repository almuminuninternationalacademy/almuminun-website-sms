// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'academic_context.dart';

// **************************************************************************
// TypeAdapterGenerator
// **************************************************************************

class ActiveAcademicContextAdapter extends TypeAdapter<ActiveAcademicContext> {
  @override
  final int typeId = 0;

  @override
  ActiveAcademicContext read(BinaryReader reader) {
    final numOfFields = reader.readByte();
    final fields = <int, dynamic>{
      for (int i = 0; i < numOfFields; i++) reader.readByte(): reader.read(),
    };
    return ActiveAcademicContext(
      sessionId: fields[0] as String,
      sessionLabel: fields[1] as String,
      termId: fields[2] as String,
      termName: fields[3] as String,
      startsOn: fields[4] as String?,
      endsOn: fields[5] as String?,
    );
  }

  @override
  void write(BinaryWriter writer, ActiveAcademicContext obj) {
    writer
      ..writeByte(6)
      ..writeByte(0)
      ..write(obj.sessionId)
      ..writeByte(1)
      ..write(obj.sessionLabel)
      ..writeByte(2)
      ..write(obj.termId)
      ..writeByte(3)
      ..write(obj.termName)
      ..writeByte(4)
      ..write(obj.startsOn)
      ..writeByte(5)
      ..write(obj.endsOn);
  }

  @override
  int get hashCode => typeId.hashCode;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ActiveAcademicContextAdapter &&
          runtimeType == other.runtimeType &&
          typeId == other.typeId;
}
