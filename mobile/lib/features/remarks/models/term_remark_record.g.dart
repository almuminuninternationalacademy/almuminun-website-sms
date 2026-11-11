// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'term_remark_record.dart';

// **************************************************************************
// TypeAdapterGenerator
// **************************************************************************

class TermRemarkRecordAdapter extends TypeAdapter<TermRemarkRecord> {
  @override
  final int typeId = 7;

  @override
  TermRemarkRecord read(BinaryReader reader) {
    final numOfFields = reader.readByte();
    final fields = <int, dynamic>{
      for (int i = 0; i < numOfFields; i++) reader.readByte(): reader.read(),
    };
    return TermRemarkRecord(
      id: fields[0] as String,
      studentId: fields[1] as String,
      classId: fields[2] as String,
      termId: fields[3] as String,
      remark: fields[4] as String,
      syncStatus: fields[5] as String,
      updatedAt: fields[6] as DateTime,
      syncError: fields[7] as String?,
      retryCount: fields[8] as int,
      lastAttemptAt: fields[9] as DateTime?,
    );
  }

  @override
  void write(BinaryWriter writer, TermRemarkRecord obj) {
    writer
      ..writeByte(10)
      ..writeByte(0)
      ..write(obj.id)
      ..writeByte(1)
      ..write(obj.studentId)
      ..writeByte(2)
      ..write(obj.classId)
      ..writeByte(3)
      ..write(obj.termId)
      ..writeByte(4)
      ..write(obj.remark)
      ..writeByte(5)
      ..write(obj.syncStatus)
      ..writeByte(6)
      ..write(obj.updatedAt)
      ..writeByte(7)
      ..write(obj.syncError)
      ..writeByte(8)
      ..write(obj.retryCount)
      ..writeByte(9)
      ..write(obj.lastAttemptAt);
  }

  @override
  int get hashCode => typeId.hashCode;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is TermRemarkRecordAdapter &&
          runtimeType == other.runtimeType &&
          typeId == other.typeId;
}
