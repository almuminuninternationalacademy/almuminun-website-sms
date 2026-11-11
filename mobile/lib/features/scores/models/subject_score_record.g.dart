// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'subject_score_record.dart';

// **************************************************************************
// TypeAdapterGenerator
// **************************************************************************

class SubjectScoreRecordAdapter extends TypeAdapter<SubjectScoreRecord> {
  @override
  final int typeId = 8;

  @override
  SubjectScoreRecord read(BinaryReader reader) {
    final numOfFields = reader.readByte();
    final fields = <int, dynamic>{
      for (int i = 0; i < numOfFields; i++) reader.readByte(): reader.read(),
    };
    return SubjectScoreRecord(
      id: fields[0] as String,
      studentId: fields[1] as String,
      sectionSubjectId: fields[2] as String,
      termId: fields[3] as String,
      classId: fields[4] as String,
      assignmentId: fields[5] as String,
      ca1: fields[6] as double?,
      ca2: fields[7] as double?,
      exam: fields[8] as double?,
      syncStatus: fields[9] as String,
      updatedAt: fields[10] as DateTime,
      syncError: fields[11] as String?,
      remark: fields[12] as String?,
      retryCount: fields[13] as int,
      lastAttemptAt: fields[14] as DateTime?,
    );
  }

  @override
  void write(BinaryWriter writer, SubjectScoreRecord obj) {
    writer
      ..writeByte(15)
      ..writeByte(0)
      ..write(obj.id)
      ..writeByte(1)
      ..write(obj.studentId)
      ..writeByte(2)
      ..write(obj.sectionSubjectId)
      ..writeByte(3)
      ..write(obj.termId)
      ..writeByte(4)
      ..write(obj.classId)
      ..writeByte(5)
      ..write(obj.assignmentId)
      ..writeByte(6)
      ..write(obj.ca1)
      ..writeByte(7)
      ..write(obj.ca2)
      ..writeByte(8)
      ..write(obj.exam)
      ..writeByte(9)
      ..write(obj.syncStatus)
      ..writeByte(10)
      ..write(obj.updatedAt)
      ..writeByte(11)
      ..write(obj.syncError)
      ..writeByte(12)
      ..write(obj.remark)
      ..writeByte(13)
      ..write(obj.retryCount)
      ..writeByte(14)
      ..write(obj.lastAttemptAt);
  }

  @override
  int get hashCode => typeId.hashCode;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is SubjectScoreRecordAdapter &&
          runtimeType == other.runtimeType &&
          typeId == other.typeId;
}
