import 'package:hive/hive.dart';

part 'term_remark_record.g.dart';

class RemarkSyncStatus {
  static const String pending = 'pending';
  static const String synced = 'synced';
  static const String failed = 'failed';
  static const String rejectedLocked = 'rejected_locked';
}

@HiveType(typeId: 7)
class TermRemarkRecord extends HiveObject {
  @HiveField(0)
  final String id; // composite key: "$studentId-$termId"

  @HiveField(1)
  final String studentId;

  @HiveField(2)
  final String classId;

  @HiveField(3)
  final String termId;

  @HiveField(4)
  final String remark;

  @HiveField(5)
  final String syncStatus; // 'pending' | 'synced' | 'failed' | 'rejected_locked'

  @HiveField(6)
  final DateTime updatedAt;

  @HiveField(7)
  final String? syncError;

  @HiveField(8)
  final int retryCount;

  @HiveField(9)
  final DateTime? lastAttemptAt;

  TermRemarkRecord({
    required this.id,
    required this.studentId,
    required this.classId,
    required this.termId,
    required this.remark,
    required this.syncStatus,
    required this.updatedAt,
    this.syncError,
    this.retryCount = 0,
    this.lastAttemptAt,
  });

  bool get isPending => syncStatus == RemarkSyncStatus.pending;
  bool get isSynced => syncStatus == RemarkSyncStatus.synced;
  bool get isFailed => syncStatus == RemarkSyncStatus.failed;
  bool get isRejected => syncStatus == RemarkSyncStatus.rejectedLocked;

  TermRemarkRecord copyWith({
    String? id,
    String? studentId,
    String? classId,
    String? termId,
    String? remark,
    String? syncStatus,
    DateTime? updatedAt,
    String? syncError,
    int? retryCount,
    DateTime? lastAttemptAt,
  }) {
    return TermRemarkRecord(
      id: id ?? this.id,
      studentId: studentId ?? this.studentId,
      classId: classId ?? this.classId,
      termId: termId ?? this.termId,
      remark: remark ?? this.remark,
      syncStatus: syncStatus ?? this.syncStatus,
      updatedAt: updatedAt ?? this.updatedAt,
      syncError: syncError ?? this.syncError,
      retryCount: retryCount ?? this.retryCount,
      lastAttemptAt: lastAttemptAt ?? this.lastAttemptAt,
    );
  }

  Map<String, dynamic> toSupabaseMap() {
    return {
      'student_id': studentId,
      'class_id': classId,
      'term_id': termId,
      'form_teacher_remark': remark,
    };
  }

  factory TermRemarkRecord.fromSupabase(Map<String, dynamic> map) {
    final studentId = map['student_id'] as String;
    final termId = map['term_id'] as String;

    return TermRemarkRecord(
      id: '$studentId-$termId',
      studentId: studentId,
      classId: map['class_id'] as String,
      termId: termId,
      remark: (map['form_teacher_remark'] as String?) ?? '',
      syncStatus: RemarkSyncStatus.synced,
      updatedAt: DateTime.now(),
      syncError: null,
    );
  }
}

