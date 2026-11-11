import 'package:hive/hive.dart';

part 'attendance_record.g.dart';

class AttendanceStatus {
  static const String present = 'present';
  static const String absent = 'absent';
}

class AttendanceSyncStatus {
  static const String pending = 'pending';
  static const String synced = 'synced';
  static const String failed = 'failed';
  static const String rejectedLocked = 'rejected_locked';
}

@HiveType(typeId: 5)
class AttendanceRecord extends HiveObject {
  @HiveField(0)
  final String id; // composite key: "$studentId-$date"

  @HiveField(1)
  final String studentId;

  @HiveField(2)
  final String classId;

  @HiveField(3)
  final String termId;

  @HiveField(4)
  final String date; // YYYY-MM-DD

  @HiveField(5)
  final String status; // 'present' | 'absent'

  @HiveField(6)
  final String syncStatus; // 'pending' | 'synced' | 'failed' | 'rejected_locked'

  @HiveField(7)
  final DateTime updatedAt;

  @HiveField(8)
  final String? syncError;

  @HiveField(9)
  final int retryCount;

  @HiveField(10)
  final DateTime? lastAttemptAt;

  AttendanceRecord({
    required this.id,
    required this.studentId,
    required this.classId,
    required this.termId,
    required this.date,
    required this.status,
    required this.syncStatus,
    required this.updatedAt,
    this.syncError,
    this.retryCount = 0,
    this.lastAttemptAt,
  });

  bool get isPresent => status == AttendanceStatus.present;
  bool get isAbsent => status == AttendanceStatus.absent;

  bool get isPending => syncStatus == AttendanceSyncStatus.pending;
  bool get isSynced => syncStatus == AttendanceSyncStatus.synced;
  bool get isFailed => syncStatus == AttendanceSyncStatus.failed;
  bool get isRejected => syncStatus == AttendanceSyncStatus.rejectedLocked;

  AttendanceRecord copyWith({
    String? id,
    String? studentId,
    String? classId,
    String? termId,
    String? date,
    String? status,
    String? syncStatus,
    DateTime? updatedAt,
    String? syncError,
    int? retryCount,
    DateTime? lastAttemptAt,
  }) {
    return AttendanceRecord(
      id: id ?? this.id,
      studentId: studentId ?? this.studentId,
      classId: classId ?? this.classId,
      termId: termId ?? this.termId,
      date: date ?? this.date,
      status: status ?? this.status,
      syncStatus: syncStatus ?? this.syncStatus,
      updatedAt: updatedAt ?? this.updatedAt,
      syncError: syncError ?? this.syncError,
      retryCount: retryCount ?? this.retryCount,
      lastAttemptAt: lastAttemptAt ?? this.lastAttemptAt,
    );
  }

  Map<String, dynamic> toSupabaseMap(String recordedBy) {
    return {
      'student_id': studentId,
      'class_id': classId,
      'term_id': termId,
      'date': date,
      'status': status,
      'recorded_by': recordedBy,
    };
  }
}

