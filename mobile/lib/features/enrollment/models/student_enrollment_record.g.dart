// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'student_enrollment_record.dart';

// **************************************************************************
// TypeAdapterGenerator
// **************************************************************************

class StudentEnrollmentRecordAdapter
    extends TypeAdapter<StudentEnrollmentRecord> {
  @override
  final int typeId = 6;

  @override
  StudentEnrollmentRecord read(BinaryReader reader) {
    final numOfFields = reader.readByte();
    final fields = <int, dynamic>{
      for (int i = 0; i < numOfFields; i++) reader.readByte(): reader.read(),
    };
    return StudentEnrollmentRecord(
      id: fields[0] as String,
      studentId: fields[1] as String,
      sectionSubjectId: fields[2] as String,
      classId: fields[3] as String,
      termId: fields[4] as String,
      subjectCode: fields[5] as String,
      subjectName: fields[6] as String,
      isActive: fields[7] as bool,
    );
  }

  @override
  void write(BinaryWriter writer, StudentEnrollmentRecord obj) {
    writer
      ..writeByte(8)
      ..writeByte(0)
      ..write(obj.id)
      ..writeByte(1)
      ..write(obj.studentId)
      ..writeByte(2)
      ..write(obj.sectionSubjectId)
      ..writeByte(3)
      ..write(obj.classId)
      ..writeByte(4)
      ..write(obj.termId)
      ..writeByte(5)
      ..write(obj.subjectCode)
      ..writeByte(6)
      ..write(obj.subjectName)
      ..writeByte(7)
      ..write(obj.isActive);
  }

  @override
  int get hashCode => typeId.hashCode;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is StudentEnrollmentRecordAdapter &&
          runtimeType == other.runtimeType &&
          typeId == other.typeId;
}
