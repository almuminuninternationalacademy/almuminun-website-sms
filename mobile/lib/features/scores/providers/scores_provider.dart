import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../../../core/providers/connectivity_provider.dart';
import '../../auth/providers/auth_notifier.dart';
import '../../auth/providers/auth_state.dart';
import '../models/score_flush_result.dart';
import '../models/subject_score_record.dart';
import '../repositories/scores_repository.dart';

class AssignmentScoresParams {
  final String sectionSubjectId;
  final String termId;

  const AssignmentScoresParams({
    required this.sectionSubjectId,
    required this.termId,
  });

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is AssignmentScoresParams &&
          runtimeType == other.runtimeType &&
          sectionSubjectId == other.sectionSubjectId &&
          termId == other.termId;

  @override
  int get hashCode => sectionSubjectId.hashCode ^ termId.hashCode;
}

class StudentScoreParams {
  final String studentId;
  final String sectionSubjectId;
  final String termId;

  const StudentScoreParams({
    required this.studentId,
    required this.sectionSubjectId,
    required this.termId,
  });

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is StudentScoreParams &&
          runtimeType == other.runtimeType &&
          studentId == other.studentId &&
          sectionSubjectId == other.sectionSubjectId &&
          termId == other.termId;

  @override
  int get hashCode =>
      studentId.hashCode ^ sectionSubjectId.hashCode ^ termId.hashCode;
}

class ScoresState {
  final bool isFlushing;
  final bool isSubmitting;
  final ScoreFlushResult? lastFlushResult;
  final ScoreSubmissionResult? lastSubmissionResult;
  final int changeToken;

  const ScoresState({
    this.isFlushing = false,
    this.isSubmitting = false,
    this.lastFlushResult,
    this.lastSubmissionResult,
    this.changeToken = 0,
  });

  ScoresState copyWith({
    bool? isFlushing,
    bool? isSubmitting,
    ScoreFlushResult? lastFlushResult,
    ScoreSubmissionResult? lastSubmissionResult,
    int? changeToken,
  }) {
    return ScoresState(
      isFlushing: isFlushing ?? this.isFlushing,
      isSubmitting: isSubmitting ?? this.isSubmitting,
      lastFlushResult: lastFlushResult ?? this.lastFlushResult,
      lastSubmissionResult: lastSubmissionResult ?? this.lastSubmissionResult,
      changeToken: changeToken ?? this.changeToken,
    );
  }
}

class ScoresNotifier extends StateNotifier<ScoresState> {
  final ScoresRepository _repository;
  final Ref _ref;

  ScoresNotifier({
    required ScoresRepository repository,
    required Ref ref,
  })  : _repository = repository,
        _ref = ref,
        super(const ScoresState()) {
    // Auto-flush trigger: listen to connectivity transitions from offline -> online
    _ref.listen<NetworkStatus>(connectivityProvider, (previous, current) {
      if (previous != null && !previous.isOnline && current.isOnline) {
        flushPendingQueue();
      }
    });
  }

  /// Saves or updates a student's score locally into Hive with syncStatus: 'pending'.
  Future<void> saveDraftScore({
    required String studentId,
    required String sectionSubjectId,
    required String termId,
    required String classId,
    required String assignmentId,
    double? ca1,
    double? ca2,
    double? exam,
    String? remark,
  }) async {
    await _repository.saveDraftScore(
      studentId: studentId,
      sectionSubjectId: sectionSubjectId,
      termId: termId,
      classId: classId,
      assignmentId: assignmentId,
      ca1: ca1,
      ca2: ca2,
      exam: exam,
      remark: remark,
    );

    state = state.copyWith(changeToken: state.changeToken + 1);
  }

  /// Submits scores for the entire assignment after verifying completeness.
  Future<ScoreSubmissionResult> submitScores({
    required String assignmentId,
  }) async {
    final authState = _ref.read(authNotifierProvider);
    if (authState is! Authenticated) {
      return ScoreSubmissionResult.failure('Teacher is not authenticated.');
    }

    final network = _ref.read(connectivityProvider);
    state = state.copyWith(isSubmitting: true);

    try {
      final result = await _repository.submitAssignmentScores(
        assignmentId: assignmentId,
        teacherId: authState.user.id,
        isOnline: network.isOnline,
      );

      state = state.copyWith(
        isSubmitting: false,
        lastSubmissionResult: result,
        changeToken: state.changeToken + 1,
      );
      return result;
    } catch (e) {
      final failure = ScoreSubmissionResult.failure(e.toString());
      state = state.copyWith(
        isSubmitting: false,
        lastSubmissionResult: failure,
      );
      return failure;
    }
  }

  /// Flushes pending score drafts and queued offline submissions to Supabase.
  Future<ScoreFlushResult> flushPendingQueue() async {
    final network = _ref.read(connectivityProvider);
    if (!network.isOnline) {
      return const ScoreFlushResult(
        totalAttempted: 0,
        syncedCount: 0,
        failedCount: 0,
        errorMessage: 'Device is offline. Connect to sync pending scores.',
      );
    }

    final authState = _ref.read(authNotifierProvider);
    if (authState is! Authenticated) {
      return const ScoreFlushResult(
        totalAttempted: 0,
        syncedCount: 0,
        failedCount: 0,
        errorMessage: 'Teacher is not authenticated.',
      );
    }

    state = state.copyWith(isFlushing: true);
    try {
      final result = await _repository.flushPendingScores(
        teacherId: authState.user.id,
      );
      state = state.copyWith(
        isFlushing: false,
        lastFlushResult: result,
        changeToken: state.changeToken + 1,
      );
      return result;
    } catch (e) {
      final failure = ScoreFlushResult(
        totalAttempted: 0,
        syncedCount: 0,
        failedCount: 0,
        errorMessage: e.toString(),
      );
      state = state.copyWith(
        isFlushing: false,
        lastFlushResult: failure,
      );
      return failure;
    }
  }
}

// --- Providers ---

final scoresRepositoryProvider = Provider<ScoresRepository>((ref) {
  SupabaseClient? client;
  try {
    client = Supabase.instance.client;
  } catch (_) {
    client = null;
  }
  return HiveScoresRepository(supabase: client);
});

final scoresNotifierProvider =
    StateNotifierProvider<ScoresNotifier, ScoresState>((ref) {
  final repository = ref.watch(scoresRepositoryProvider);
  return ScoresNotifier(repository: repository, ref: ref);
});

final assignmentScoresProvider =
    Provider.family<List<SubjectScoreRecord>, AssignmentScoresParams>(
        (ref, params) {
  ref.watch(scoresNotifierProvider.select((s) => s.changeToken));
  final repo = ref.watch(scoresRepositoryProvider);
  return repo.getScoresForAssignment(params.sectionSubjectId, params.termId);
});

final studentScoreProvider =
    Provider.family<SubjectScoreRecord?, StudentScoreParams>((ref, params) {
  ref.watch(scoresNotifierProvider.select((s) => s.changeToken));
  final repo = ref.watch(scoresRepositoryProvider);
  return repo.getScoreForStudent(
    params.studentId,
    params.sectionSubjectId,
    params.termId,
  );
});

final pendingScoresRecordsProvider = Provider<List<SubjectScoreRecord>>((ref) {
  ref.watch(scoresNotifierProvider.select((s) => s.changeToken));
  final repo = ref.watch(scoresRepositoryProvider);
  return repo.getPendingOrFailedScores();
});

final pendingScoresCountProvider = Provider<int>((ref) {
  final scores = ref.watch(pendingScoresRecordsProvider);
  ref.watch(scoresNotifierProvider.select((s) => s.changeToken));
  final repo = ref.watch(scoresRepositoryProvider);
  final pendingSubmissions = repo.getPendingSubmissionAssignmentIds();
  return scores.length + pendingSubmissions.length;
});

final isAssignmentPendingSubmissionProvider =
    Provider.family<bool, String>((ref, assignmentId) {
  ref.watch(scoresNotifierProvider.select((s) => s.changeToken));
  final repo = ref.watch(scoresRepositoryProvider);
  return repo.isAssignmentPendingSubmission(assignmentId);
});

final isAssignmentSubmittedProvider =
    Provider.family<bool, String>((ref, assignmentId) {
  ref.watch(scoresNotifierProvider.select((s) => s.changeToken));
  final repo = ref.watch(scoresRepositoryProvider);
  return repo.isAssignmentSubmitted(assignmentId);
});
