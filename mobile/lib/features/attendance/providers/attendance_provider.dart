import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../../../core/providers/connectivity_provider.dart';
import '../../auth/providers/auth_notifier.dart';
import '../../auth/providers/auth_state.dart';
import '../models/attendance_flush_result.dart';
import '../models/attendance_record.dart';
import '../repositories/attendance_repository.dart';

class AttendanceState {
  final bool isFlushing;
  final AttendanceFlushResult? lastFlushResult;
  final int changeToken;

  const AttendanceState({
    this.isFlushing = false,
    this.lastFlushResult,
    this.changeToken = 0,
  });

  AttendanceState copyWith({
    bool? isFlushing,
    AttendanceFlushResult? lastFlushResult,
    int? changeToken,
  }) {
    return AttendanceState(
      isFlushing: isFlushing ?? this.isFlushing,
      lastFlushResult: lastFlushResult ?? this.lastFlushResult,
      changeToken: changeToken ?? this.changeToken,
    );
  }
}

class AttendanceNotifier extends StateNotifier<AttendanceState> {
  final AttendanceRepository _repository;
  final Ref _ref;

  AttendanceNotifier({
    required AttendanceRepository repository,
    required Ref ref,
  })  : _repository = repository,
        _ref = ref,
        super(const AttendanceState()) {
    // Auto-flush trigger: listen to connectivity changes
    _ref.listen<NetworkStatus>(connectivityProvider, (previous, current) {
      if (previous != null && !previous.isOnline && current.isOnline) {
        flushPendingQueue();
      }
    });
  }

  /// Toggles an individual student's attendance between present and absent locally.
  Future<void> toggleAttendance({
    required String studentId,
    required String classId,
    required String termId,
    required String date,
    required String currentStatus,
  }) async {
    final newStatus = currentStatus == AttendanceStatus.present
        ? AttendanceStatus.absent
        : AttendanceStatus.present;

    await _repository.saveAttendanceMark(
      studentId: studentId,
      classId: classId,
      termId: termId,
      date: date,
      status: newStatus,
    );

    state = state.copyWith(changeToken: state.changeToken + 1);
  }

  /// Sets attendance for all provided student IDs to present locally.
  Future<void> markAllPresent({
    required List<String> studentIds,
    required String classId,
    required String termId,
    required String date,
  }) async {
    await _repository.markAllPresent(
      studentIds: studentIds,
      classId: classId,
      termId: termId,
      date: date,
    );

    state = state.copyWith(changeToken: state.changeToken + 1);
  }

  /// Flushes pending and failed records from the local queue to Supabase.
  Future<AttendanceFlushResult> flushPendingQueue() async {
    final network = _ref.read(connectivityProvider);
    if (!network.isOnline) {
      return const AttendanceFlushResult(
        totalAttempted: 0,
        syncedCount: 0,
        failedCount: 0,
        errorMessage: 'Device is offline. Connect to sync pending attendance.',
      );
    }

    final authState = _ref.read(authNotifierProvider);
    if (authState is! Authenticated) {
      return const AttendanceFlushResult(
        totalAttempted: 0,
        syncedCount: 0,
        failedCount: 0,
        errorMessage: 'Teacher is not authenticated',
      );
    }

    state = state.copyWith(isFlushing: true);
    try {
      final result = await _repository.flushPendingRecords(
        teacherId: authState.user.id,
      );
      state = state.copyWith(
        isFlushing: false,
        lastFlushResult: result,
        changeToken: state.changeToken + 1,
      );
      return result;
    } catch (e) {
      final failure = AttendanceFlushResult(
        totalAttempted: 0,
        syncedCount: 0,
        failedCount: 0,
        errorMessage: e.toString(),
      );
      state = state.copyWith(
        isFlushing: false,
        lastFlushResult: failure,
        changeToken: state.changeToken + 1,
      );
      return failure;
    }
  }
}

final attendanceRepositoryProvider = Provider<AttendanceRepository>((ref) {
  SupabaseClient? client;
  try {
    client = Supabase.instance.client;
  } catch (_) {
    client = null;
  }
  return HiveAttendanceRepository(supabase: client);
});

final attendanceNotifierProvider =
    StateNotifierProvider<AttendanceNotifier, AttendanceState>((ref) {
  final repository = ref.watch(attendanceRepositoryProvider);
  return AttendanceNotifier(repository: repository, ref: ref);
});

class ClassDateParams {
  final String classId;
  final String date;

  const ClassDateParams({required this.classId, required this.date});

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ClassDateParams &&
          runtimeType == other.runtimeType &&
          classId == other.classId &&
          date == other.date;

  @override
  int get hashCode => classId.hashCode ^ date.hashCode;
}

final attendanceRecordsForClassDateProvider =
    Provider.family<List<AttendanceRecord>, ClassDateParams>((ref, params) {
  ref.watch(attendanceNotifierProvider.select((s) => s.changeToken));
  final repo = ref.watch(attendanceRepositoryProvider);
  return repo.getAttendanceForClassAndDate(params.classId, params.date);
});

final pendingAttendanceRecordsProvider =
    Provider<List<AttendanceRecord>>((ref) {
  ref.watch(attendanceNotifierProvider.select((s) => s.changeToken));
  final repo = ref.watch(attendanceRepositoryProvider);
  return repo.getPendingOrFailedRecords();
});

final pendingAttendanceCountProvider = Provider<int>((ref) {
  final records = ref.watch(pendingAttendanceRecordsProvider);
  return records.length;
});

