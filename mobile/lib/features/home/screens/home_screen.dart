import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import '../../../core/l10n/l10n_ext.dart';
import '../../../core/providers/connectivity_provider.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/language_toggle_pill.dart';
import '../../academic/models/assigned_class.dart';
import '../../academic/models/teacher_subject_assignment.dart';
import '../../auth/providers/auth_notifier.dart';
import '../../auth/providers/auth_state.dart';
import '../../sync/models/queue_sync_status.dart';
import '../../sync/providers/global_sync_provider.dart';
import '../../sync/providers/sync_provider.dart';

/// Authenticated home screen driven by local Hive data & sync engine.
class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  Future<void> _confirmLogout(BuildContext context, WidgetRef ref) async {
    final l10n = context.l10n;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(
          l10n.signOutConfirmTitle,
          style: context.appTextStyle(fontWeight: FontWeight.bold),
        ),
        content: Text(
          l10n.signOutConfirmBody,
          style: context.appTextStyle(fontSize: 13),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: Text(l10n.cancel),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: AppTheme.errorRed,
              foregroundColor: Colors.white,
            ),
            onPressed: () => Navigator.of(ctx).pop(true),
            child: Text(l10n.signOut),
          ),
        ],
      ),
    );

    if (confirmed == true) {
      await ref.read(authNotifierProvider.notifier).signOut();
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final authState = ref.watch(authNotifierProvider);
    final isOnline = ref.watch(connectivityProvider).isOnline;
    final syncState = ref.watch(syncNotifierProvider);
    final l10n = context.l10n;

    // Watch local Hive data
    final academicContext = ref.watch(activeAcademicContextProvider);
    final assignedClasses = ref.watch(assignedClassesListProvider);
    final rosterStudents = ref.watch(rosterStudentsListProvider);
    final subjectAssignments = ref.watch(subjectAssignmentsListProvider);
    final syncMetadata = ref.watch(syncMetadataProvider);

    if (authState is! Authenticated) {
      return const Scaffold(
        body: Center(
          child: CircularProgressIndicator(),
        ),
      );
    }

    final profile = authState.profile;
    final isSyncing = syncState is SyncInProgress;
    final hasNoCachedData = syncMetadata?.lastSyncedAt == null &&
        assignedClasses.isEmpty &&
        subjectAssignments.isEmpty;

    return Scaffold(
      backgroundColor: AppTheme.canvasNeutral,
      appBar: AppBar(
        title: Text(l10n.teacherWorkspace),
        actions: [
          const LanguageTogglePill(onDarkBackground: true),
          const SizedBox(width: 8),

          // Live Network Status Badge
          Container(
            margin: const EdgeInsets.symmetric(vertical: 12),
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
            decoration: BoxDecoration(
              color: isOnline
                  ? AppTheme.successGreen.withValues(alpha: 0.15)
                  : AppTheme.errorRed.withValues(alpha: 0.2),
              borderRadius: BorderRadius.circular(20),
              border: Border.all(
                color: isOnline ? AppTheme.successGreen : AppTheme.errorRed,
                width: 1,
              ),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  isOnline ? LucideIcons.wifi : LucideIcons.wifiOff,
                  size: 13,
                  color: Colors.white,
                ),
                const SizedBox(width: 5),
                Text(
                  isOnline ? l10n.online : l10n.offline,
                  style: context.appTextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.bold,
                    color: Colors.white,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 4),

          // Logout Action
          IconButton(
            tooltip: l10n.signOut,
            icon: const Icon(LucideIcons.logOut, size: 20),
            onPressed: () => _confirmLogout(context, ref),
          ),
          const SizedBox(width: 4),
        ],
      ),
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: () async {
            if (!isOnline) {
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(
                  content: Text(l10n.cannotRefreshOffline),
                  backgroundColor: AppTheme.errorRed,
                ),
              );
              return;
            }
            await ref.read(syncNotifierProvider.notifier).performSync();
          },
          child: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              // Teacher & Active Academic Term Header Card
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  gradient: const LinearGradient(
                    colors: [
                      AppTheme.navyDeep,
                      AppTheme.brandRoyalBlue,
                    ],
                    begin: AlignmentDirectional.topStart,
                    end: AlignmentDirectional.bottomEnd,
                  ),
                  borderRadius: BorderRadius.circular(16),
                  boxShadow: [
                    BoxShadow(
                      color: Colors.black.withValues(alpha: 0.08),
                      blurRadius: 10,
                      offset: const Offset(0, 4),
                    ),
                  ],
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        CircleAvatar(
                          radius: 22,
                          backgroundColor: Colors.white.withValues(alpha: 0.2),
                          child: const Icon(
                            LucideIcons.user,
                            color: Colors.white,
                            size: 22,
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                profile.fullName,
                                style: context.appTextStyle(
                                  fontSize: 16,
                                  fontWeight: FontWeight.bold,
                                  color: Colors.white,
                                ),
                              ),
                              Text(
                                profile.jobTitle ?? l10n.defaultTeacherRole,
                                style: context.appTextStyle(
                                  fontSize: 12,
                                  color: Colors.white70,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 14),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                      decoration: BoxDecoration(
                        color: Colors.white.withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(
                            LucideIcons.calendarCheck,
                            size: 14,
                            color: AppTheme.crestGold,
                          ),
                          const SizedBox(width: 6),
                          Flexible(
                            child: Text(
                              academicContext != null
                                  ? l10n.sessionTermBanner(
                                      academicContext.sessionLabel,
                                      academicContext.termName.toUpperCase(),
                                    )
                                  : l10n.sessionNotSynced,
                              style: context.appTextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w600,
                                color: Colors.white,
                              ),
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 16),

              // Deliberate Offline-with-no-cached-data warning card
              if (!isOnline && hasNoCachedData) ...[
                Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: AppTheme.goldSurface,
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(
                      color: AppTheme.crestGold.withValues(alpha: 0.45),
                    ),
                  ),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Icon(
                        LucideIcons.wifiOff,
                        size: 20,
                        color: AppTheme.crestGold,
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              l10n.offlineNoCacheTitle,
                              style: context.appTextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.bold,
                                color: AppTheme.navyDeep,
                              ),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              l10n.offlineNoCacheBody,
                              style: context.appTextStyle(
                                fontSize: 12,
                                color: AppTheme.navyDeep.withValues(alpha: 0.8),
                                height: 1.35,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 16),
              ],

              // Sync Control & Status Card
              _buildSyncCard(context, ref, isOnline, isSyncing, syncMetadata, syncState),
              const SizedBox(height: 16),

              // Offline Write Queues & Global Sync
              _buildCrossQueueSyncCard(context, ref, isOnline),
              const SizedBox(height: 16),

              // Summary Metrics Grid (Local Hive Data)
              Row(
                children: [
                  Expanded(
                    child: _buildMetricCard(
                      context: context,
                      icon: LucideIcons.school,
                      title: l10n.metricClasses,
                      value: assignedClasses.length.toString(),
                      color: AppTheme.brandRoyalBlue,
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _buildMetricCard(
                      context: context,
                      icon: LucideIcons.users,
                      title: l10n.metricStudents,
                      value: rosterStudents.length.toString(),
                      color: AppTheme.skyUniform,
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _buildMetricCard(
                      context: context,
                      icon: LucideIcons.bookOpen,
                      title: l10n.metricSubjects,
                      value: subjectAssignments.length.toString(),
                      color: AppTheme.crestGold,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 20),

              // Assigned Classes Section
              _buildClassesSection(context, assignedClasses, rosterStudents, isOnline),
              const SizedBox(height: 20),

              // Subject Assignments Section
              _buildSubjectAssignmentsSection(context, subjectAssignments),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildSyncCard(
    BuildContext context,
    WidgetRef ref,
    bool isOnline,
    bool isSyncing,
    dynamic syncMetadata,
    SyncState syncState,
  ) {
    final l10n = context.l10n;
    final lastSyncedAt = syncMetadata?.lastSyncedAt as DateTime?;
    final localeCode = Localizations.localeOf(context).languageCode;
    final lastSyncedText = lastSyncedAt != null
        ? DateFormat.yMd(localeCode).add_jm().format(lastSyncedAt.toLocal())
        : l10n.neverSynced;

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppTheme.cardSurface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppTheme.borderNeutral),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Row(
                  children: [
                    const Icon(
                      LucideIcons.hardDriveDownload,
                      size: 18,
                      color: AppTheme.brandRoyalBlue,
                    ),
                    const SizedBox(width: 8),
                    Flexible(
                      child: Text(
                        l10n.localHiveData,
                        style: context.appTextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.bold,
                          color: AppTheme.navyDeep,
                        ),
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(
                  color: lastSyncedAt != null
                      ? AppTheme.successGreen.withValues(alpha: 0.1)
                      : AppTheme.goldSurface,
                  borderRadius: BorderRadius.circular(6),
                ),
                child: Text(
                  lastSyncedAt != null ? l10n.statusCached : l10n.statusEmpty,
                  style: context.appTextStyle(
                    fontSize: 10,
                    fontWeight: FontWeight.bold,
                    color: lastSyncedAt != null
                        ? AppTheme.successGreen
                        : AppTheme.crestGold,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            l10n.lastSynced(lastSyncedText),
            style: context.appTextStyle(
              fontSize: 12,
              color: AppTheme.textMuted,
            ),
          ),
          if (syncState is SyncFailure) ...[
            const SizedBox(height: 10),
            Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: AppTheme.errorRed.withValues(alpha: 0.08),
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: AppTheme.errorRed.withValues(alpha: 0.3)),
              ),
              child: Row(
                children: [
                  const Icon(LucideIcons.alertTriangle, size: 14, color: AppTheme.errorRed),
                  const SizedBox(width: 6),
                  Expanded(
                    child: Text(
                      syncState.error,
                      style: context.appTextStyle(
                        fontSize: 11,
                        color: AppTheme.errorRed,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
          const SizedBox(height: 14),

          // Sync Action Button
          SizedBox(
            width: double.infinity,
            height: 42,
            child: ElevatedButton.icon(
              style: ElevatedButton.styleFrom(
                backgroundColor: AppTheme.brandRoyalBlue,
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(10),
                ),
                disabledBackgroundColor: Colors.grey.shade300,
                disabledForegroundColor: Colors.grey.shade600,
              ),
              onPressed: (!isOnline || isSyncing)
                  ? null
                  : () async {
                      final result =
                          await ref.read(syncNotifierProvider.notifier).performSync();
                      if (context.mounted && result.isSuccess) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(
                            content: Text(l10n.syncSuccessMessage),
                            backgroundColor: AppTheme.successGreen,
                          ),
                        );
                      }
                    },
              icon: isSyncing
                  ? const SizedBox(
                      width: 16,
                      height: 16,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                      ),
                    )
                  : const Icon(LucideIcons.refreshCw, size: 16),
              label: Text(
                isSyncing
                    ? l10n.syncingFromServer
                    : !isOnline
                        ? l10n.offlineConnectToSync
                        : l10n.syncNow,
                style: context.appTextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildCrossQueueSyncCard(
    BuildContext context,
    WidgetRef ref,
    bool isOnline,
  ) {
    final l10n = context.l10n;
    final crossQueue = ref.watch(crossQueueSyncStatusProvider);
    final globalSyncState = ref.watch(globalSyncNotifierProvider);
    final isSyncing = globalSyncState.isLoading;

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppTheme.cardSurface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: crossQueue.hasRejections
              ? AppTheme.errorRed.withValues(alpha: 0.5)
              : AppTheme.borderNeutral,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Row(
                  children: [
                    const Icon(
                      LucideIcons.refreshCw,
                      size: 18,
                      color: AppTheme.brandRoyalBlue,
                    ),
                    const SizedBox(width: 8),
                    Flexible(
                      child: Text(
                        l10n.offlineWriteQueues,
                        style: context.appTextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.bold,
                          color: AppTheme.navyDeep,
                        ),
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(
                  color: crossQueue.hasOutstanding
                      ? (crossQueue.hasRejections
                          ? AppTheme.errorRed.withValues(alpha: 0.1)
                          : AppTheme.goldSurface)
                      : AppTheme.successGreen.withValues(alpha: 0.1),
                  borderRadius: BorderRadius.circular(6),
                ),
                child: Text(
                  crossQueue.hasOutstanding
                      ? l10n.outstandingCount(crossQueue.totalOutstanding)
                      : l10n.allSynced,
                  style: context.appTextStyle(
                    fontSize: 10,
                    fontWeight: FontWeight.bold,
                    color: crossQueue.hasOutstanding
                        ? (crossQueue.hasRejections
                            ? AppTheme.errorRed
                            : AppTheme.crestGold)
                        : AppTheme.successGreen,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),

          // Queue Breakdown Rows
          _buildQueueSummaryRow(context, l10n.queueAttendance, crossQueue.attendance),
          const SizedBox(height: 6),
          _buildQueueSummaryRow(context, l10n.queueTermRemarks, crossQueue.remarks),
          const SizedBox(height: 6),
          _buildQueueSummaryRow(context, l10n.queueSubjectScores, crossQueue.scores),

          if (globalSyncState is AsyncError) ...[
            const SizedBox(height: 10),
            Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: AppTheme.errorRed.withValues(alpha: 0.08),
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: AppTheme.errorRed.withValues(alpha: 0.3)),
              ),
              child: Row(
                children: [
                  const Icon(LucideIcons.alertTriangle, size: 14, color: AppTheme.errorRed),
                  const SizedBox(width: 6),
                  Expanded(
                    child: Text(
                      globalSyncState.error.toString(),
                      style: context.appTextStyle(
                        fontSize: 11,
                        color: AppTheme.errorRed,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],

          if (crossQueue.hasRejections) ...[
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: AppTheme.errorRed.withValues(alpha: 0.08),
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: AppTheme.errorRed.withValues(alpha: 0.3)),
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Icon(LucideIcons.ban, size: 16, color: AppTheme.errorRed),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      l10n.terminalSyncRejectionBanner,
                      style: context.appTextStyle(
                        fontSize: 11,
                        color: AppTheme.errorRed,
                        fontWeight: FontWeight.w600,
                        height: 1.35,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],

          const SizedBox(height: 14),

          // "Sync Everything" Action Button
          SizedBox(
            width: double.infinity,
            height: 42,
            child: OutlinedButton.icon(
              style: OutlinedButton.styleFrom(
                foregroundColor: AppTheme.brandRoyalBlue,
                side: const BorderSide(color: AppTheme.brandRoyalBlue),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(10),
                ),
                disabledForegroundColor: Colors.grey.shade400,
              ),
              onPressed: (!isOnline || isSyncing)
                  ? null
                  : () async {
                      final result = await ref
                          .read(globalSyncNotifierProvider.notifier)
                          .syncEverything();
                      if (context.mounted) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(
                            content: Text(
                              l10n.globalSyncResult(
                                result.syncedCount,
                                result.failedCount,
                                result.rejectedCount,
                              ),
                            ),
                            backgroundColor: result.isSuccess
                                ? AppTheme.successGreen
                                : (result.rejectedCount > 0
                                    ? AppTheme.errorRed
                                    : AppTheme.crestGold),
                          ),
                        );
                      }
                    },
              icon: isSyncing
                  ? const SizedBox(
                      width: 16,
                      height: 16,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        valueColor: AlwaysStoppedAnimation<Color>(AppTheme.brandRoyalBlue),
                      ),
                    )
                  : const Icon(LucideIcons.uploadCloud, size: 16),
              label: Text(
                isSyncing
                    ? l10n.syncingAllQueues
                    : !isOnline
                        ? l10n.offlineReconnectToFlush
                        : l10n.syncEverything,
                style: context.appTextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildQueueSummaryRow(
    BuildContext context,
    String name,
    QueueItemCount queue,
  ) {
    final l10n = context.l10n;
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(
          name,
          style: context.appTextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w600,
            color: AppTheme.navyDeep,
          ),
        ),
        Row(
          children: [
            if (queue.pending > 0)
              _buildSmallBadge(
                context,
                l10n.pendingCountBadge(queue.pending),
                AppTheme.goldSurface,
                AppTheme.crestGold,
              ),
            if (queue.failed > 0) ...[
              const SizedBox(width: 4),
              _buildSmallBadge(
                context,
                l10n.failedCountBadge(queue.failed),
                AppTheme.errorRed.withValues(alpha: 0.1),
                AppTheme.errorRed,
              ),
            ],
            if (queue.rejected > 0) ...[
              const SizedBox(width: 4),
              _buildSmallBadge(
                context,
                l10n.rejectedCountBadge(queue.rejected),
                AppTheme.errorRed.withValues(alpha: 0.2),
                AppTheme.errorRed,
              ),
            ],
            if (queue.totalOutstanding == 0)
              _buildSmallBadge(
                context,
                l10n.syncedLabel,
                AppTheme.successGreen.withValues(alpha: 0.1),
                AppTheme.successGreen,
              ),
          ],
        ),
      ],
    );
  }

  Widget _buildSmallBadge(BuildContext context, String text, Color bg, Color fg) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(4),
      ),
      child: Text(
        text,
        style: context.appTextStyle(
          fontSize: 10,
          fontWeight: FontWeight.bold,
          color: fg,
        ),
      ),
    );
  }

  Widget _buildMetricCard({
    required BuildContext context,
    required IconData icon,
    required String title,
    required String value,
    required Color color,
  }) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 10),
      decoration: BoxDecoration(
        color: AppTheme.cardSurface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppTheme.borderNeutral),
      ),
      child: Column(
        children: [
          Icon(icon, size: 20, color: color),
          const SizedBox(height: 6),
          Text(
            value,
            style: context.appTextStyle(
              fontSize: 18,
              fontWeight: FontWeight.bold,
              color: AppTheme.navyDeep,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            title,
            style: context.appTextStyle(
              fontSize: 11,
              color: AppTheme.textMuted,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildClassesSection(
    BuildContext context,
    List<AssignedClass> classes,
    List<dynamic> rosterStudents,
    bool isOnline,
  ) {
    final l10n = context.l10n;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const Icon(LucideIcons.school, size: 16, color: AppTheme.navyDeep),
            const SizedBox(width: 8),
            Text(
              l10n.assignedClasses,
              style: context.appTextStyle(
                fontSize: 15,
                fontWeight: FontWeight.bold,
                color: AppTheme.navyDeep,
              ),
            ),
          ],
        ),
        const SizedBox(height: 10),
        if (classes.isEmpty)
          Container(
            padding: const EdgeInsets.all(16),
            width: double.infinity,
            decoration: BoxDecoration(
              color: AppTheme.cardSurface,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: AppTheme.borderNeutral),
            ),
            child: Text(
              isOnline ? l10n.noClassesCached : l10n.noClassesCachedOffline,
              style: context.appTextStyle(
                fontSize: 12,
                color: AppTheme.textMuted,
              ),
            ),
          )
        else
          ...classes.map((c) {
            final classStudentsCount =
                rosterStudents.where((s) => s.classId == c.id).length;
            return Container(
              margin: const EdgeInsets.only(bottom: 8),
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: AppTheme.cardSurface,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: AppTheme.borderNeutral),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Container(
                        width: 36,
                        height: 36,
                        decoration: BoxDecoration(
                          color: c.isFormMaster
                              ? AppTheme.goldSurface
                              : AppTheme.skySubtle,
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Icon(
                          c.isFormMaster ? LucideIcons.award : LucideIcons.school,
                          size: 18,
                          color: c.isFormMaster
                              ? AppTheme.crestGold
                              : AppTheme.skyUniform,
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              c.name,
                              style: context.appTextStyle(
                                fontSize: 14,
                                fontWeight: FontWeight.bold,
                                color: AppTheme.navyDeep,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              l10n.studentsEnrolledCount(classStudentsCount),
                              style: context.appTextStyle(
                                fontSize: 12,
                                color: AppTheme.textMuted,
                              ),
                            ),
                          ],
                        ),
                      ),
                      if (c.isFormMaster)
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                          decoration: BoxDecoration(
                            color: AppTheme.goldSurface,
                            borderRadius: BorderRadius.circular(6),
                          ),
                          child: Text(
                            l10n.formMasterBadge,
                            style: context.appTextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.bold,
                              color: AppTheme.crestGold,
                            ),
                          ),
                        ),
                    ],
                  ),
                  if (c.isFormMaster) ...[
                    const SizedBox(height: 10),
                    const Divider(height: 1),
                    const SizedBox(height: 10),
                    Wrap(
                      spacing: 8,
                      runSpacing: 6,
                      children: [
                        ElevatedButton.icon(
                          style: ElevatedButton.styleFrom(
                            backgroundColor: AppTheme.brandRoyalBlue,
                            foregroundColor: Colors.white,
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                            minimumSize: Size.zero,
                            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(8),
                            ),
                          ),
                          onPressed: () => context.push('/attendance?classId=${c.id}'),
                          icon: const Icon(LucideIcons.clipboardCheck, size: 13),
                          label: Text(
                            l10n.ctaRegister,
                            style: context.appTextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                        ),
                        OutlinedButton.icon(
                          style: OutlinedButton.styleFrom(
                            foregroundColor: AppTheme.navyDeep,
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                            minimumSize: Size.zero,
                            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                            side: const BorderSide(color: AppTheme.borderNeutral),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(8),
                            ),
                          ),
                          onPressed: () => context.push('/remarks?classId=${c.id}'),
                          icon: const Icon(LucideIcons.messageSquareQuote, size: 13),
                          label: Text(
                            l10n.ctaRemarks,
                            style: context.appTextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                        ),
                        OutlinedButton.icon(
                          style: OutlinedButton.styleFrom(
                            foregroundColor: AppTheme.navyDeep,
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                            minimumSize: Size.zero,
                            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                            side: const BorderSide(color: AppTheme.borderNeutral),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(8),
                            ),
                          ),
                          onPressed: () => context.push('/enrollments?classId=${c.id}'),
                          icon: const Icon(LucideIcons.bookOpen, size: 13),
                          label: Text(
                            l10n.ctaEnrollments,
                            style: context.appTextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ],
                ],
              ),
            );
          }),
      ],
    );
  }

  Widget _buildSubjectAssignmentsSection(
    BuildContext context,
    List<TeacherSubjectAssignment> assignments,
  ) {
    final l10n = context.l10n;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const Icon(LucideIcons.bookOpen, size: 16, color: AppTheme.navyDeep),
            const SizedBox(width: 8),
            Text(
              l10n.subjectAssignments,
              style: context.appTextStyle(
                fontSize: 15,
                fontWeight: FontWeight.bold,
                color: AppTheme.navyDeep,
              ),
            ),
          ],
        ),
        const SizedBox(height: 10),
        if (assignments.isEmpty)
          Container(
            padding: const EdgeInsets.all(16),
            width: double.infinity,
            decoration: BoxDecoration(
              color: AppTheme.cardSurface,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: AppTheme.borderNeutral),
            ),
            child: Text(
              l10n.noSubjectAssignmentsCached,
              style: context.appTextStyle(
                fontSize: 12,
                color: AppTheme.textMuted,
              ),
            ),
          )
        else
          ...assignments.map((a) {
            return Container(
              margin: const EdgeInsets.only(bottom: 8),
              decoration: BoxDecoration(
                color: AppTheme.cardSurface,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: AppTheme.borderNeutral),
              ),
              child: Material(
                color: Colors.transparent,
                borderRadius: BorderRadius.circular(12),
                child: InkWell(
                  borderRadius: BorderRadius.circular(12),
                  onTap: () => context.push('/scores?assignmentId=${a.id}'),
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Row(
                      children: [
                        Container(
                          width: 36,
                          height: 36,
                          decoration: BoxDecoration(
                            color: AppTheme.skySubtle,
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: const Icon(
                            LucideIcons.penTool,
                            size: 18,
                            color: AppTheme.brandRoyalBlue,
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                '${a.subjectCode} — ${a.subjectName}',
                                style: context.appTextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.bold,
                                  color: AppTheme.navyDeep,
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                a.className,
                                style: context.appTextStyle(
                                  fontSize: 12,
                                  color: AppTheme.textMuted,
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 8),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                          decoration: BoxDecoration(
                            color: a.isSubmitted
                                ? AppTheme.successGreen.withValues(alpha: 0.1)
                                : AppTheme.goldSurface,
                            borderRadius: BorderRadius.circular(6),
                          ),
                          child: Text(
                            a.isSubmitted ? l10n.statusSubmitted : l10n.statusInProgress,
                            style: context.appTextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.bold,
                              color: a.isSubmitted
                                  ? AppTheme.successGreen
                                  : AppTheme.crestGold,
                            ),
                          ),
                        ),
                        const SizedBox(width: 6),
                        const Icon(LucideIcons.chevronRight, size: 14, color: AppTheme.textMuted),
                      ],
                    ),
                  ),
                ),
              ),
            );
          }),
      ],
    );
  }
}
