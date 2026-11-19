import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import '../../../core/l10n/l10n_ext.dart';
import '../../../core/providers/connectivity_provider.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/terminal_rejected_banner.dart';
import '../../academic/models/assigned_class.dart';
import '../../academic/models/roster_student.dart';
import '../../sync/providers/sync_provider.dart';
import '../models/attendance_record.dart';
import '../providers/attendance_provider.dart';

class AttendanceScreen extends ConsumerStatefulWidget {
  final String? initialClassId;

  const AttendanceScreen({
    super.key,
    this.initialClassId,
  });

  @override
  ConsumerState<AttendanceScreen> createState() => _AttendanceScreenState();
}

class _AttendanceScreenState extends ConsumerState<AttendanceScreen> {
  String? _selectedClassId;
  late final String _todayDate;

  @override
  void initState() {
    super.initState();
    _todayDate = DateFormat('yyyy-MM-dd').format(DateTime.now());
    _selectedClassId = widget.initialClassId;
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final localeCode = Localizations.localeOf(context).languageCode;
    final formattedDate = DateFormat.yMMMMEEEEd(localeCode).format(DateTime.now());

    final connectivity = ref.watch(connectivityProvider);
    final assignedClasses = ref.watch(assignedClassesListProvider);
    final allRosterStudents = ref.watch(rosterStudentsListProvider);
    final academicContext = ref.watch(activeAcademicContextProvider);
    final attendanceState = ref.watch(attendanceNotifierProvider);
    final totalPendingCount = ref.watch(pendingAttendanceCountProvider);

    final formMasterClasses = assignedClasses.where((c) => c.isFormMaster).toList();

    if (_selectedClassId == null || !formMasterClasses.any((c) => c.id == _selectedClassId)) {
      if (formMasterClasses.isNotEmpty) {
        _selectedClassId = formMasterClasses.first.id;
      }
    }

    final isOnline = connectivity.isOnline;

    return Scaffold(
      backgroundColor: AppTheme.canvasNeutral,
      appBar: AppBar(
        backgroundColor: AppTheme.brandRoyalBlue,
        elevation: 0,
        foregroundColor: Colors.white,
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              l10n.morningRegister,
              style: context.appTextStyle(
                fontSize: 16,
                fontWeight: FontWeight.bold,
                color: Colors.white,
              ),
            ),
            Text(
              formattedDate,
              style: context.appTextStyle(
                fontSize: 11,
                color: Colors.white.withValues(alpha: 0.8),
              ),
            ),
          ],
        ),
        actions: [
          Container(
            margin: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
            decoration: BoxDecoration(
              color: isOnline
                  ? AppTheme.successGreen.withValues(alpha: 0.2)
                  : Colors.amber.shade900.withValues(alpha: 0.25),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: isOnline ? AppTheme.successGreen : Colors.amber.shade400,
                width: 1,
              ),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  isOnline ? LucideIcons.wifi : LucideIcons.wifiOff,
                  size: 13,
                  color: isOnline ? Colors.white : Colors.amber.shade300,
                ),
                const SizedBox(width: 4),
                Text(
                  isOnline ? l10n.online : l10n.offline,
                  style: context.appTextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w600,
                    color: isOnline ? Colors.white : Colors.amber.shade300,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
      body: formMasterClasses.isEmpty
          ? _buildNotFormMasterEmptyState(context)
          : _buildRegisterContent(
              context: context,
              formMasterClasses: formMasterClasses,
              allStudents: allRosterStudents,
              academicContext: academicContext,
              attendanceState: attendanceState,
              totalPendingCount: totalPendingCount,
              isOnline: isOnline,
            ),
    );
  }

  Widget _buildNotFormMasterEmptyState(BuildContext context) {
    final l10n = context.l10n;
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24.0),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              width: 64,
              height: 64,
              decoration: BoxDecoration(
                color: AppTheme.skySubtle,
                borderRadius: BorderRadius.circular(16),
              ),
              child: const Icon(
                LucideIcons.userCheck,
                size: 32,
                color: AppTheme.brandRoyalBlue,
              ),
            ),
            const SizedBox(height: 16),
            Text(
              l10n.formMasterAccessRequired,
              style: context.appTextStyle(
                fontSize: 17,
                fontWeight: FontWeight.bold,
                color: AppTheme.navyDeep,
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 8),
            Text(
              l10n.attendanceEmptyBody,
              style: context.appTextStyle(
                fontSize: 13,
                color: AppTheme.textMuted,
                height: 1.4,
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 24),
            OutlinedButton.icon(
              onPressed: () => Navigator.of(context).pop(),
              icon: const Icon(LucideIcons.arrowLeft, size: 16),
              label: Text(l10n.returnToHome),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildRegisterContent({
    required BuildContext context,
    required List<AssignedClass> formMasterClasses,
    required List<RosterStudent> allStudents,
    required dynamic academicContext,
    required AttendanceState attendanceState,
    required int totalPendingCount,
    required bool isOnline,
  }) {
    final l10n = context.l10n;
    final selectedClass = formMasterClasses.firstWhere(
      (c) => c.id == _selectedClassId,
      orElse: () => formMasterClasses.first,
    );

    final classStudents = allStudents
        .where((s) => s.classId == selectedClass.id)
        .toList()
      ..sort((a, b) => a.fullName.compareTo(b.fullName));

    final classAttendanceRecords = ref.watch(
      attendanceRecordsForClassDateProvider(
        ClassDateParams(classId: selectedClass.id, date: _todayDate),
      ),
    );

    final recordMap = {
      for (final r in classAttendanceRecords) r.studentId: r,
    };

    final presentCount = classStudents
        .where((s) => recordMap[s.id]?.status == AttendanceStatus.present)
        .length;
    final absentCount = classStudents
        .where((s) => recordMap[s.id]?.status == AttendanceStatus.absent)
        .length;
    final unmarkedCount = classStudents.length - (presentCount + absentCount);
    final rejectedCount = classAttendanceRecords.where((r) => r.isRejected).length;

    return Column(
      children: [
        // Top Header: Class selector & Academic context banner
        Container(
          width: double.infinity,
          color: AppTheme.brandRoyalBlue,
          padding: const EdgeInsetsDirectional.fromSTEB(16, 0, 16, 14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (formMasterClasses.length > 1) ...[
                Text(
                  l10n.selectFormClass,
                  style: context.appTextStyle(
                    fontSize: 10,
                    fontWeight: FontWeight.bold,
                    color: Colors.white.withValues(alpha: 0.7),
                    letterSpacing: 0.5,
                  ),
                ),
                const SizedBox(height: 6),
                SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Row(
                    children: formMasterClasses.map((c) {
                      final isSelected = c.id == selectedClass.id;
                      return Padding(
                        padding: const EdgeInsetsDirectional.only(end: 8.0),
                        child: ChoiceChip(
                          label: Text(c.name),
                          selected: isSelected,
                          onSelected: (selected) {
                            if (selected) {
                              setState(() => _selectedClassId = c.id);
                            }
                          },
                          selectedColor: AppTheme.crestGold,
                          backgroundColor: Colors.white.withValues(alpha: 0.15),
                          labelStyle: context.appTextStyle(
                            color: Colors.white,
                            fontSize: 12,
                            fontWeight: isSelected ? FontWeight.bold : FontWeight.normal,
                          ),
                        ),
                      );
                    }).toList(),
                  ),
                ),
                const SizedBox(height: 10),
              ],
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                    decoration: BoxDecoration(
                      color: AppTheme.crestGold,
                      borderRadius: BorderRadius.circular(6),
                    ),
                    child: Text(
                      selectedClass.name,
                      style: context.appTextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.bold,
                        color: Colors.white,
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      academicContext != null
                          ? l10n.sessionTermBanner(
                              academicContext.sessionLabel,
                              academicContext.termName.toUpperCase(),
                            )
                          : l10n.termContextActive,
                      style: context.appTextStyle(
                        fontSize: 11,
                        color: Colors.white.withValues(alpha: 0.9),
                      ),
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),

        // Controls Banner: Session status badge, Mark all present, Flush button
        Container(
          padding: const EdgeInsets.all(12),
          decoration: const BoxDecoration(
            color: AppTheme.cardSurface,
            border: Border(bottom: BorderSide(color: AppTheme.borderNeutral)),
          ),
          child: Column(
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  _buildSessionStatusBadge(context, classAttendanceRecords),

                  ElevatedButton.icon(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppTheme.royalInteractive,
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                      minimumSize: Size.zero,
                      tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(8),
                      ),
                    ),
                    onPressed: classStudents.isEmpty || academicContext == null
                        ? null
                        : () async {
                            final studentIds = classStudents.map((s) => s.id).toList();
                            await ref.read(attendanceNotifierProvider.notifier).markAllPresent(
                                  studentIds: studentIds,
                                  classId: selectedClass.id,
                                  termId: academicContext.termId,
                                  date: _todayDate,
                                );
                            if (context.mounted) {
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(
                                  content: Text(l10n.allStudentsMarkedPresent),
                                  backgroundColor: AppTheme.brandRoyalBlue,
                                  duration: const Duration(seconds: 2),
                                ),
                              );
                            }
                          },
                    icon: const Icon(LucideIcons.checkCheck, size: 14),
                    label: Text(
                      l10n.markAllPresent,
                      style: context.appTextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),

              Row(
                children: [
                  Expanded(
                    child: OutlinedButton.icon(
                      style: OutlinedButton.styleFrom(
                        padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 10),
                        side: BorderSide(
                          color: totalPendingCount > 0
                              ? AppTheme.crestGold
                              : AppTheme.borderNeutral,
                        ),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(8),
                        ),
                      ),
                      onPressed: (!isOnline || attendanceState.isFlushing || totalPendingCount == 0)
                          ? null
                          : () async {
                              final result = await ref
                                  .read(attendanceNotifierProvider.notifier)
                                  .flushPendingQueue();
                              if (context.mounted) {
                                if (result.isSuccess) {
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    SnackBar(
                                      content: Text(l10n.attendanceFlushSuccess(result.syncedCount)),
                                      backgroundColor: AppTheme.successGreen,
                                    ),
                                  );
                                } else {
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    SnackBar(
                                      content: Text(
                                        result.errorMessage ?? l10n.attendanceFlushFailed,
                                      ),
                                      backgroundColor: AppTheme.errorRed,
                                    ),
                                  );
                                }
                              }
                            },
                      icon: attendanceState.isFlushing
                          ? const SizedBox(
                              width: 14,
                              height: 14,
                              child: CircularProgressIndicator(strokeWidth: 2),
                            )
                          : Icon(
                              LucideIcons.cloudUpload,
                              size: 14,
                              color: totalPendingCount > 0
                                  ? AppTheme.crestGold
                                  : AppTheme.textMuted,
                            ),
                      label: Text(
                        attendanceState.isFlushing
                            ? l10n.syncingQueueDots
                            : !isOnline
                                ? l10n.offlinePendingCount(totalPendingCount)
                                : totalPendingCount > 0
                                    ? l10n.syncPendingAttendance(totalPendingCount)
                                    : l10n.allRecordsSynced,
                        style: context.appTextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                          color: totalPendingCount > 0
                              ? AppTheme.crestGold
                              : AppTheme.textMuted,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),

              Row(
                mainAxisAlignment: MainAxisAlignment.spaceAround,
                children: [
                  _buildStatPill(context, l10n.totalLabel, classStudents.length.toString(), AppTheme.navyDeep),
                  _buildStatPill(context, l10n.presentLabel, presentCount.toString(), AppTheme.successGreen),
                  _buildStatPill(context, l10n.absentLabel, absentCount.toString(), AppTheme.errorRed),
                  _buildStatPill(context, l10n.unmarkedLabel, unmarkedCount.toString(), AppTheme.textMuted),
                ],
              ),
            ],
          ),
        ),

        if (rejectedCount > 0)
          TerminalRejectedBanner(
            itemLabel: l10n.termLockedItemAttendance,
            rejectedCount: rejectedCount,
          ),

        // Student Roster Register List
        Expanded(
          child: classStudents.isEmpty
              ? Center(
                  child: Padding(
                    padding: const EdgeInsets.all(24.0),
                    child: Text(
                      l10n.noStudentsEnrolledInClass(selectedClass.name),
                      style: context.appTextStyle(
                        fontSize: 13,
                        color: AppTheme.textMuted,
                      ),
                      textAlign: TextAlign.center,
                    ),
                  ),
                )
              : ListView.separated(
                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                  itemCount: classStudents.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 8),
                  itemBuilder: (context, index) {
                    final student = classStudents[index];
                    final record = recordMap[student.id];

                    return _buildStudentAttendanceTile(
                      context: context,
                      student: student,
                      record: record,
                      selectedClassId: selectedClass.id,
                      academicContext: academicContext,
                    );
                  },
                ),
        ),
      ],
    );
  }

  Widget _buildSessionStatusBadge(BuildContext context, List<AttendanceRecord> records) {
    final l10n = context.l10n;
    if (records.isEmpty) {
      return Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
        decoration: BoxDecoration(
          color: AppTheme.canvasNeutral,
          borderRadius: BorderRadius.circular(6),
          border: Border.all(color: AppTheme.borderNeutral),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(LucideIcons.circle, size: 12, color: AppTheme.textMuted),
            const SizedBox(width: 4),
            Text(
              l10n.notRecorded,
              style: context.appTextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w600,
                color: AppTheme.textMuted,
              ),
            ),
          ],
        ),
      );
    }

    final hasRejected = records.any((r) => r.isRejected);
    final hasFailed = records.any((r) => r.isFailed);
    final hasPending = records.any((r) => r.isPending);

    if (hasRejected) {
      final rejectedCount = records.where((r) => r.isRejected).length;
      return Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
        decoration: BoxDecoration(
          color: AppTheme.errorRed.withValues(alpha: 0.15),
          borderRadius: BorderRadius.circular(6),
          border: Border.all(color: AppTheme.errorRed),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(LucideIcons.ban, size: 12, color: AppTheme.errorRed),
            const SizedBox(width: 4),
            Text(
              l10n.rejectedTermLockedCount(rejectedCount),
              style: context.appTextStyle(
                fontSize: 11,
                fontWeight: FontWeight.bold,
                color: AppTheme.errorRed,
              ),
            ),
          ],
        ),
      );
    }

    if (hasFailed) {
      final failedCount = records.where((r) => r.isFailed).length;
      return Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
        decoration: BoxDecoration(
          color: AppTheme.errorRed.withValues(alpha: 0.1),
          borderRadius: BorderRadius.circular(6),
          border: Border.all(color: AppTheme.errorRed.withValues(alpha: 0.4)),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(LucideIcons.triangleAlert, size: 12, color: AppTheme.errorRed),
            const SizedBox(width: 4),
            Text(
              l10n.syncFailedCount(failedCount),
              style: context.appTextStyle(
                fontSize: 11,
                fontWeight: FontWeight.bold,
                color: AppTheme.errorRed,
              ),
            ),
          ],
        ),
      );
    }

    if (hasPending) {
      final pendingCount = records.where((r) => r.isPending).length;
      return Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
        decoration: BoxDecoration(
          color: AppTheme.goldSurface,
          borderRadius: BorderRadius.circular(6),
          border: Border.all(color: AppTheme.crestGold.withValues(alpha: 0.4)),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(LucideIcons.clock, size: 12, color: AppTheme.crestGold),
            const SizedBox(width: 4),
            Text(
              l10n.pendingSyncCount(pendingCount),
              style: context.appTextStyle(
                fontSize: 11,
                fontWeight: FontWeight.bold,
                color: AppTheme.crestGold,
              ),
            ),
          ],
        ),
      );
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: AppTheme.successGreen.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(6),
        border: Border.all(color: AppTheme.successGreen.withValues(alpha: 0.4)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(LucideIcons.circleCheck, size: 12, color: AppTheme.successGreen),
          const SizedBox(width: 4),
          Text(
            l10n.syncedToCloud,
            style: context.appTextStyle(
              fontSize: 11,
              fontWeight: FontWeight.bold,
              color: AppTheme.successGreen,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildStatPill(BuildContext context, String label, String value, Color color) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(
          '$label: ',
          style: context.appTextStyle(
            fontSize: 11,
            color: AppTheme.textMuted,
          ),
        ),
        Text(
          value,
          style: context.appTextStyle(
            fontSize: 12,
            fontWeight: FontWeight.bold,
            color: color,
          ),
        ),
      ],
    );
  }

  Widget _buildStudentAttendanceTile({
    required BuildContext context,
    required RosterStudent student,
    required AttendanceRecord? record,
    required String selectedClassId,
    required dynamic academicContext,
  }) {
    final l10n = context.l10n;
    final status = record?.status;
    final isPresent = status == AttendanceStatus.present;
    final isAbsent = status == AttendanceStatus.absent;

    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: AppTheme.cardSurface,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(
          color: isAbsent
              ? AppTheme.errorRed.withValues(alpha: 0.3)
              : isPresent
                  ? AppTheme.successGreen.withValues(alpha: 0.3)
                  : AppTheme.borderNeutral,
          width: 1,
        ),
      ),
      child: Row(
        children: [
          CircleAvatar(
            radius: 18,
            backgroundColor: isPresent
                ? AppTheme.successGreen.withValues(alpha: 0.15)
                : isAbsent
                    ? AppTheme.errorRed.withValues(alpha: 0.15)
                    : AppTheme.skySubtle,
            child: Text(
              student.fullName.isNotEmpty ? student.fullName[0].toUpperCase() : 'S',
              style: context.appTextStyle(
                fontWeight: FontWeight.bold,
                fontSize: 13,
                color: isPresent
                    ? AppTheme.successGreen
                    : isAbsent
                        ? AppTheme.errorRed
                        : AppTheme.brandRoyalBlue,
              ),
            ),
          ),
          const SizedBox(width: 12),

          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Flexible(
                      child: Text(
                        student.fullName,
                        style: context.appTextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.bold,
                          color: AppTheme.navyDeep,
                        ),
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    const SizedBox(width: 6),
                    if (record != null) _buildRecordSyncIcon(context, record),
                  ],
                ),
                const SizedBox(height: 2),
                Text(
                  student.admissionNumber,
                  style: context.appTextStyle(
                    fontSize: 11,
                    color: AppTheme.textMuted,
                  ),
                ),
              ],
            ),
          ),

          InkWell(
            borderRadius: BorderRadius.circular(20),
            onTap: academicContext == null
                ? null
                : () {
                    ref.read(attendanceNotifierProvider.notifier).toggleAttendance(
                          studentId: student.id,
                          classId: selectedClassId,
                          termId: academicContext.termId,
                          date: _todayDate,
                          currentStatus: status ?? AttendanceStatus.absent,
                        );
                  },
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 180),
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
              decoration: BoxDecoration(
                color: isPresent
                    ? AppTheme.successGreen
                    : isAbsent
                        ? AppTheme.errorRed
                        : AppTheme.canvasNeutral,
                borderRadius: BorderRadius.circular(20),
                border: Border.all(
                  color: isPresent
                      ? AppTheme.successGreen
                      : isAbsent
                          ? AppTheme.errorRed
                          : AppTheme.borderNeutral,
                ),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(
                    isPresent
                        ? LucideIcons.check
                        : isAbsent
                            ? LucideIcons.x
                            : LucideIcons.circle,
                    size: 13,
                    color: isPresent || isAbsent ? Colors.white : AppTheme.textMuted,
                  ),
                  const SizedBox(width: 4),
                  Text(
                    isPresent
                        ? l10n.statusPresent
                        : isAbsent
                            ? l10n.statusAbsent
                            : l10n.markAction,
                    style: context.appTextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.bold,
                      color: isPresent || isAbsent ? Colors.white : AppTheme.navyDeep,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildRecordSyncIcon(BuildContext context, AttendanceRecord record) {
    final l10n = context.l10n;
    if (record.isRejected) {
      return Tooltip(
        message: l10n.termLockedBannerMessage(l10n.termLockedItemAttendance),
        child: const Icon(LucideIcons.ban, size: 13, color: AppTheme.errorRed),
      );
    }
    if (record.isFailed) {
      final retryHint = record.retryCount > 0
          ? '\n${l10n.backoffRetryScheduled(record.retryCount)}'
          : '';
      return Tooltip(
        message: '${record.syncError ?? l10n.syncFailedRetryTooltip}$retryHint',
        child: const Icon(LucideIcons.circleAlert, size: 13, color: AppTheme.errorRed),
      );
    }
    if (record.isPending) {
      return Tooltip(
        message: l10n.savedLocallyPendingTooltip,
        child: const Icon(LucideIcons.clock, size: 13, color: AppTheme.crestGold),
      );
    }
    return Tooltip(
      message: l10n.syncedWithServerTooltip,
      child: const Icon(LucideIcons.check, size: 13, color: AppTheme.successGreen),
    );
  }
}
