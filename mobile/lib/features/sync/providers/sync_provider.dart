import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:hive/hive.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../../../core/database/hive_boxes.dart';
import '../../../core/providers/connectivity_provider.dart';
import '../../academic/models/academic_context.dart';
import '../../academic/models/assigned_class.dart';
import '../../academic/models/roster_student.dart';
import '../../academic/models/teacher_subject_assignment.dart';
import '../../auth/providers/auth_notifier.dart';
import '../../auth/providers/auth_state.dart';
import '../models/sync_metadata.dart';
import '../models/sync_result.dart';
import '../repositories/sync_repository.dart';

// --- Sync State Definition ---

sealed class SyncState {
  final SyncMetadata? metadata;
  const SyncState([this.metadata]);
}

class SyncInitial extends SyncState {
  const SyncInitial([super.metadata]);
}

class SyncInProgress extends SyncState {
  const SyncInProgress([super.metadata]);
}

class SyncSuccess extends SyncState {
  final int classesCount;
  final int studentsCount;
  final int assignmentsCount;

  const SyncSuccess({
    required SyncMetadata metadata,
    required this.classesCount,
    required this.studentsCount,
    required this.assignmentsCount,
  }) : super(metadata);
}

class SyncFailure extends SyncState {
  final String error;

  const SyncFailure(this.error, [super.metadata]);
}

// --- Sync Notifier ---

class SyncNotifier extends StateNotifier<SyncState> {
  final SyncRepository _repository;
  final Ref _ref;

  SyncNotifier(this._repository, this._ref) : super(const SyncInitial()) {
    _loadInitialState();
  }

  void _loadInitialState() {
    if (Hive.isBoxOpen(HiveBoxes.syncMetadata)) {
      final meta = Hive.box<SyncMetadata>(HiveBoxes.syncMetadata).get('metadata');
      if (meta != null) {
        state = SyncInitial(meta);
      }
    }
  }

  /// Triggers scoped sync of teacher's assignments, classes, and roster
  Future<SyncResult> performSync() async {
    final metaBox = Hive.isBoxOpen(HiveBoxes.syncMetadata)
        ? Hive.box<SyncMetadata>(HiveBoxes.syncMetadata)
        : null;
    final currentMeta = metaBox?.get('metadata');

    // 1. Guard against syncing while offline
    final isOnline = _ref.read(connectivityProvider).isOnline;
    if (!isOnline) {
      final offlineResult = SyncResult.offline();
      state = SyncFailure(
        offlineResult.errorMessage ?? 'Offline',
        currentMeta,
      );
      return offlineResult;
    }

    // 2. Guard against unauthenticated state
    final authState = _ref.read(authNotifierProvider);
    if (authState is! Authenticated) {
      const errorMsg = 'User is not authenticated. Please log in.';
      state = SyncFailure(errorMsg, currentMeta);
      return SyncResult.failure(errorMsg);
    }

    state = SyncInProgress(currentMeta);

    try {
      final result = await _repository.syncTeacherData(
        teacherId: authState.profile.id,
      );

      if (result.isSuccess) {
        final updatedMeta = metaBox?.get('metadata') ??
            SyncMetadata(lastSyncedAt: result.syncedAt, isSuccess: true);

        state = SyncSuccess(
          metadata: updatedMeta,
          classesCount: result.classesCount,
          studentsCount: result.studentsCount,
          assignmentsCount: result.assignmentsCount,
        );

        // Invalidate local Hive providers so UI updates reactively
        _ref.invalidate(assignedClassesListProvider);
        _ref.invalidate(rosterStudentsListProvider);
        _ref.invalidate(activeAcademicContextProvider);
        _ref.invalidate(subjectAssignmentsListProvider);
        _ref.invalidate(syncMetadataProvider);
      } else {
        final updatedMeta = metaBox?.get('metadata') ?? currentMeta;
        state = SyncFailure(result.errorMessage ?? 'Sync failed', updatedMeta);
      }

      return result;
    } catch (e) {
      final updatedMeta = metaBox?.get('metadata') ?? currentMeta;
      state = SyncFailure(e.toString(), updatedMeta);
      return SyncResult.failure(e.toString());
    }
  }
}

// --- Providers ---

class _FallbackSyncRepository implements SyncRepository {
  @override
  Future<SyncResult> syncTeacherData({required String teacherId}) async {
    return SyncResult.failure('Backend client not initialized.');
  }
}

final syncRepositoryProvider = Provider<SyncRepository>((ref) {
  try {
    return SupabaseSyncRepository(
      supabaseClient: Supabase.instance.client,
    );
  } catch (_) {
    return _FallbackSyncRepository();
  }
});

final syncNotifierProvider =
    StateNotifierProvider<SyncNotifier, SyncState>((ref) {
  final repository = ref.watch(syncRepositoryProvider);
  return SyncNotifier(repository, ref);
});

// --- Reactive Local Hive Data Providers ---

final activeAcademicContextProvider = Provider<ActiveAcademicContext?>((ref) {
  if (!Hive.isBoxOpen(HiveBoxes.academicContext)) return null;
  return Hive.box<ActiveAcademicContext>(HiveBoxes.academicContext).get('current');
});

final assignedClassesListProvider = Provider<List<AssignedClass>>((ref) {
  if (!Hive.isBoxOpen(HiveBoxes.assignedClasses)) return [];
  return Hive.box<AssignedClass>(HiveBoxes.assignedClasses).values.toList();
});

final rosterStudentsListProvider = Provider<List<RosterStudent>>((ref) {
  if (!Hive.isBoxOpen(HiveBoxes.rosterStudents)) return [];
  return Hive.box<RosterStudent>(HiveBoxes.rosterStudents).values.toList();
});

final subjectAssignmentsListProvider =
    Provider<List<TeacherSubjectAssignment>>((ref) {
  if (!Hive.isBoxOpen(HiveBoxes.subjectAssignments)) return [];
  return Hive.box<TeacherSubjectAssignment>(HiveBoxes.subjectAssignments)
      .values
      .toList();
});

final syncMetadataProvider = Provider<SyncMetadata?>((ref) {
  if (!Hive.isBoxOpen(HiveBoxes.syncMetadata)) return null;
  return Hive.box<SyncMetadata>(HiveBoxes.syncMetadata).get('metadata');
});
