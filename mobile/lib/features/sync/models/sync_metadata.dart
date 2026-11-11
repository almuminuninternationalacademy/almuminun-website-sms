import 'package:hive/hive.dart';

part 'sync_metadata.g.dart';

@HiveType(typeId: 4)
class SyncMetadata extends HiveObject {
  @HiveField(0)
  final DateTime? lastSyncedAt;

  @HiveField(1)
  final bool isSuccess;

  @HiveField(2)
  final String? errorMessage;

  SyncMetadata({
    this.lastSyncedAt,
    this.isSuccess = true,
    this.errorMessage,
  });

  Map<String, dynamic> toJson() => {
    'last_synced_at': lastSyncedAt?.toIso8601String(),
    'is_success': isSuccess,
    'error_message': errorMessage,
  };

  factory SyncMetadata.fromJson(Map<String, dynamic> json) {
    return SyncMetadata(
      lastSyncedAt: json['last_synced_at'] != null
          ? DateTime.tryParse(json['last_synced_at'] as String)
          : null,
      isSuccess: json['is_success'] as bool? ?? true,
      errorMessage: json['error_message'] as String?,
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is SyncMetadata &&
          runtimeType == other.runtimeType &&
          lastSyncedAt == other.lastSyncedAt &&
          isSuccess == other.isSuccess &&
          errorMessage == other.errorMessage;

  @override
  int get hashCode =>
      lastSyncedAt.hashCode ^ isSuccess.hashCode ^ errorMessage.hashCode;
}

