import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../../../core/providers/connectivity_provider.dart';
import '../../auth/providers/auth_notifier.dart';
import '../../auth/providers/auth_state.dart';
import '../../enrollment/providers/enrollment_provider.dart';
import '../models/remark_flush_result.dart';
import '../models/term_remark_record.dart';
import '../repositories/remarks_repository.dart';

class RemarksState {
  final bool isFlushing;
  final RemarkFlushResult? lastFlushResult;
  final int changeToken;

  const RemarksState({
    this.isFlushing = false,
    this.lastFlushResult,
    this.changeToken = 0,
  });

  RemarksState copyWith({
    bool? isFlushing,
    RemarkFlushResult? lastFlushResult,
    int? changeToken,
  }) {
    return RemarksState(
      isFlushing: isFlushing ?? this.isFlushing,
      lastFlushResult: lastFlushResult ?? this.lastFlushResult,
      changeToken: changeToken ?? this.changeToken,
    );
  }
}

class RemarksNotifier extends StateNotifier<RemarksState> {
  final RemarksRepository _repository;
  final Ref _ref;

  RemarksNotifier({
    required RemarksRepository repository,
    required Ref ref,
  })  : _repository = repository,
        _ref = ref,
        super(const RemarksState()) {
    // Auto-flush trigger: listen to connectivity transitions from offline -> online
    _ref.listen<NetworkStatus>(connectivityProvider, (previous, current) {
      if (previous != null && !previous.isOnline && current.isOnline) {
        flushPendingQueue();
      }
    });
  }

  /// Saves a term remark locally into Hive with syncStatus: 'pending'.
  Future<void> saveRemark({
    required String studentId,
    required String classId,
    required String termId,
    required String remark,
  }) async {
    await _repository.saveRemark(
      studentId: studentId,
      classId: classId,
      termId: termId,
      remark: remark,
    );

    state = state.copyWith(changeToken: state.changeToken + 1);
  }

  /// Flushes pending and failed remarks from local Hive storage to Supabase.
  Future<RemarkFlushResult> flushPendingQueue() async {
    final network = _ref.read(connectivityProvider);
    if (!network.isOnline) {
      return const RemarkFlushResult(
        totalAttempted: 0,
        syncedCount: 0,
        failedCount: 0,
        errorMessage: 'Device is offline. Connect to sync pending remarks.',
      );
    }

    final authState = _ref.read(authNotifierProvider);
    if (authState is! Authenticated) {
      return const RemarkFlushResult(
        totalAttempted: 0,
        syncedCount: 0,
        failedCount: 0,
        errorMessage: 'Teacher is not authenticated',
      );
    }

    state = state.copyWith(isFlushing: true);
    try {
      final result = await _repository.flushPendingRemarks(
        teacherId: authState.user.id,
      );
      state = state.copyWith(
        isFlushing: false,
        lastFlushResult: result,
        changeToken: state.changeToken + 1,
      );
      return result;
    } catch (e) {
      final failure = RemarkFlushResult(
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

final remarksRepositoryProvider = Provider<RemarksRepository>((ref) {
  SupabaseClient? client;
  try {
    client = Supabase.instance.client;
  } catch (_) {
    client = null;
  }
  return HiveRemarksRepository(supabase: client);
});

final remarksNotifierProvider =
    StateNotifierProvider<RemarksNotifier, RemarksState>((ref) {
  final repository = ref.watch(remarksRepositoryProvider);
  return RemarksNotifier(repository: repository, ref: ref);
});

final studentRemarkProvider =
    Provider.family<TermRemarkRecord?, StudentTermParams>((ref, params) {
  ref.watch(remarksNotifierProvider.select((s) => s.changeToken));
  final repo = ref.watch(remarksRepositoryProvider);
  return repo.getRemarkForStudent(params.studentId, params.termId);
});

final classRemarksProvider =
    Provider.family<List<TermRemarkRecord>, ClassTermParams>((ref, params) {
  ref.watch(remarksNotifierProvider.select((s) => s.changeToken));
  final repo = ref.watch(remarksRepositoryProvider);
  return repo.getRemarksForClass(params.classId, params.termId);
});

final pendingRemarksRecordsProvider = Provider<List<TermRemarkRecord>>((ref) {
  ref.watch(remarksNotifierProvider.select((s) => s.changeToken));
  final repo = ref.watch(remarksRepositoryProvider);
  return repo.getPendingOrFailedRemarks();
});

final pendingRemarksCountProvider = Provider<int>((ref) {
  final records = ref.watch(pendingRemarksRecordsProvider);
  return records.length;
});

