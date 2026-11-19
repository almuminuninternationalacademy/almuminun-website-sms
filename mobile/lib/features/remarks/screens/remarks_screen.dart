import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import '../../../core/l10n/l10n_ext.dart';
import '../../../core/providers/connectivity_provider.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/terminal_rejected_banner.dart';
import '../../academic/models/assigned_class.dart';
import '../../academic/models/roster_student.dart';
import '../../enrollment/providers/enrollment_provider.dart';
import '../../sync/providers/sync_provider.dart';
import '../models/term_remark_record.dart';
import '../providers/remarks_provider.dart';

class RemarksScreen extends ConsumerStatefulWidget {
  final String? initialClassId;

  const RemarksScreen({
    super.key,
    this.initialClassId,
  });

  @override
  ConsumerState<RemarksScreen> createState() => _RemarksScreenState();
}

class _RemarksScreenState extends ConsumerState<RemarksScreen> {
  String? _selectedClassId;
  final Map<String, TextEditingController> _controllers = {};

  @override
  void initState() {
    super.initState();
    _selectedClassId = widget.initialClassId;
  }

  @override
  void dispose() {
    for (final c in _controllers.values) {
      c.dispose();
    }
    super.dispose();
  }

  TextEditingController _getController(String studentId, String initialText) {
    if (!_controllers.containsKey(studentId)) {
      _controllers[studentId] = TextEditingController(text: initialText);
    }
    return _controllers[studentId]!;
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final connectivity = ref.watch(connectivityProvider);
    final assignedClasses = ref.watch(assignedClassesListProvider);
    final allRosterStudents = ref.watch(rosterStudentsListProvider);
    final academicContext = ref.watch(activeAcademicContextProvider);
    final remarksState = ref.watch(remarksNotifierProvider);
    final totalPendingCount = ref.watch(pendingRemarksCountProvider);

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
              l10n.termRemarks,
              style: context.appTextStyle(
                fontSize: 16,
                fontWeight: FontWeight.bold,
                color: Colors.white,
              ),
            ),
            Text(
              academicContext != null
                  ? l10n.sessionTermBanner(
                      academicContext.sessionLabel,
                      academicContext.termName.toUpperCase(),
                    )
                  : l10n.formMasterComments,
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
          : _buildRemarksContent(
              context: context,
              formMasterClasses: formMasterClasses,
              allStudents: allRosterStudents,
              academicContext: academicContext,
              remarksState: remarksState,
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
                LucideIcons.messageSquareQuote,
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
              l10n.remarksEmptyBody,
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

  Widget _buildRemarksContent({
    required BuildContext context,
    required List<AssignedClass> formMasterClasses,
    required List<RosterStudent> allStudents,
    required dynamic academicContext,
    required RemarksState remarksState,
    required int totalPendingCount,
    required bool isOnline,
  }) {
    final l10n = context.l10n;
    final selectedClass = formMasterClasses.firstWhere(
      (c) => c.id == _selectedClassId,
      orElse: () => formMasterClasses.first,
    );

    final termId = academicContext?.termId ?? '';

    final classStudents = allStudents
        .where((s) => s.classId == selectedClass.id)
        .toList()
      ..sort((a, b) => a.fullName.compareTo(b.fullName));

    final classRemarks = ref.watch(
      classRemarksProvider(ClassTermParams(classId: selectedClass.id, termId: termId)),
    );

    final remarkMap = {
      for (final r in classRemarks) r.studentId: r,
    };

    final savedRemarksCount = remarkMap.values.where((r) => r.remark.trim().isNotEmpty).length;
    final rejectedCount = classRemarks.where((r) => r.isRejected).length;

    return Column(
      children: [
        // Class Selector & Academic Context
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

        // Session Status & Queue Flush Controls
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
                  Flexible(
                    child: _buildSessionStatusBadge(context, classRemarks),
                  ),
                  const SizedBox(width: 8),
                  Text(
                    l10n.remarksSavedCount(savedRemarksCount, classStudents.length),
                    style: context.appTextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w600,
                      color: AppTheme.textMuted,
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
                      onPressed: (!isOnline || remarksState.isFlushing || totalPendingCount == 0)
                          ? null
                          : () async {
                              final result = await ref
                                  .read(remarksNotifierProvider.notifier)
                                  .flushPendingQueue();
                              if (context.mounted) {
                                if (result.isSuccess) {
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    SnackBar(
                                      content: Text(l10n.remarksFlushSuccess(result.syncedCount)),
                                      backgroundColor: AppTheme.successGreen,
                                    ),
                                  );
                                } else {
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    SnackBar(
                                      content: Text(
                                        result.errorMessage ?? l10n.remarksFlushFailed,
                                      ),
                                      backgroundColor: AppTheme.errorRed,
                                    ),
                                  );
                                }
                              }
                            },
                      icon: remarksState.isFlushing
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
                        remarksState.isFlushing
                            ? l10n.syncingRemarksDots
                            : !isOnline
                                ? l10n.offlinePendingCount(totalPendingCount)
                                : totalPendingCount > 0
                                    ? l10n.syncPendingRemarks(totalPendingCount)
                                    : l10n.allRemarksSynced,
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
            ],
          ),
        ),

        if (rejectedCount > 0)
          TerminalRejectedBanner(
            itemLabel: l10n.termLockedItemRemark,
            rejectedCount: rejectedCount,
          ),

        // Students Remarks Register List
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
                  separatorBuilder: (_, _) => const SizedBox(height: 12),
                  itemBuilder: (context, index) {
                    final student = classStudents[index];
                    final record = remarkMap[student.id];

                    return _buildStudentRemarkTile(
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

  Widget _buildSessionStatusBadge(BuildContext context, List<TermRemarkRecord> records) {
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

  Widget _buildStudentRemarkTile({
    required BuildContext context,
    required RosterStudent student,
    required TermRemarkRecord? record,
    required String selectedClassId,
    required dynamic academicContext,
  }) {
    final l10n = context.l10n;
    final controller = _getController(student.id, record?.remark ?? '');

    if (record != null && controller.text.isEmpty && record.remark.isNotEmpty) {
      controller.text = record.remark;
    }

    final quickSuggestions = [
      l10n.quickSuggestion1,
      l10n.quickSuggestion2,
      l10n.quickSuggestion3,
      l10n.quickSuggestion4,
    ];

    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppTheme.cardSurface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: record?.isRejected == true
              ? AppTheme.errorRed
              : record?.isFailed == true
                  ? AppTheme.errorRed.withValues(alpha: 0.4)
                  : record?.isPending == true
                      ? AppTheme.crestGold.withValues(alpha: 0.4)
                      : AppTheme.borderNeutral,
          width: 1,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              CircleAvatar(
                radius: 18,
                backgroundColor: AppTheme.skySubtle,
                child: Text(
                  student.fullName.isNotEmpty ? student.fullName[0].toUpperCase() : 'S',
                  style: context.appTextStyle(
                    fontWeight: FontWeight.bold,
                    fontSize: 13,
                    color: AppTheme.brandRoyalBlue,
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      student.fullName,
                      style: context.appTextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.bold,
                        color: AppTheme.navyDeep,
                      ),
                    ),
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
              _buildRemarkBadge(context, record),
            ],
          ),
          const SizedBox(height: 12),

          TextField(
            controller: controller,
            maxLines: 2,
            style: context.appTextStyle(fontSize: 13),
            decoration: InputDecoration(
              hintText: l10n.remarkTextHint,
              hintStyle: context.appTextStyle(fontSize: 12, color: AppTheme.textMuted),
              filled: true,
              fillColor: AppTheme.canvasNeutral,
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(8),
                borderSide: const BorderSide(color: AppTheme.borderNeutral),
              ),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(8),
                borderSide: const BorderSide(color: AppTheme.borderNeutral),
              ),
              focusedBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(8),
                borderSide: const BorderSide(color: AppTheme.royalInteractive, width: 1.5),
              ),
              contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            ),
          ),
          const SizedBox(height: 8),

          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: quickSuggestions.map((suggestion) {
                return Padding(
                  padding: const EdgeInsetsDirectional.only(end: 6),
                  child: ActionChip(
                    label: Text(
                      suggestion,
                      style: context.appTextStyle(
                        fontSize: 10,
                        color: AppTheme.navyDeep,
                      ),
                    ),
                    backgroundColor: AppTheme.canvasNeutral,
                    side: const BorderSide(color: AppTheme.borderNeutral),
                    padding: const EdgeInsets.symmetric(horizontal: 4),
                    materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
                    onPressed: () {
                      controller.text = suggestion;
                      setState(() {});
                    },
                  ),
                );
              }).toList(),
            ),
          ),
          const SizedBox(height: 10),

          Align(
            alignment: AlignmentDirectional.centerEnd,
            child: ElevatedButton.icon(
              style: ElevatedButton.styleFrom(
                backgroundColor: AppTheme.brandRoyalBlue,
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                minimumSize: Size.zero,
                tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
              ),
              onPressed: academicContext == null
                  ? null
                  : () async {
                      final text = controller.text.trim();
                      await ref.read(remarksNotifierProvider.notifier).saveRemark(
                            studentId: student.id,
                            classId: selectedClassId,
                            termId: academicContext.termId,
                            remark: text,
                          );
                      if (context.mounted) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(
                            content: Text(l10n.remarkSavedLocally(student.fullName)),
                            backgroundColor: AppTheme.brandRoyalBlue,
                            duration: const Duration(seconds: 2),
                          ),
                        );
                      }
                    },
              icon: const Icon(LucideIcons.save, size: 13),
              label: Text(
                l10n.saveRemark,
                style: context.appTextStyle(
                  fontSize: 11,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildRemarkBadge(BuildContext context, TermRemarkRecord? record) {
    final l10n = context.l10n;
    if (record == null || record.remark.trim().isEmpty) {
      return Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
        decoration: BoxDecoration(
          color: AppTheme.canvasNeutral,
          borderRadius: BorderRadius.circular(6),
          border: Border.all(color: AppTheme.borderNeutral),
        ),
        child: Text(
          l10n.statusNoRemark,
          style: context.appTextStyle(
            fontSize: 10,
            fontWeight: FontWeight.w600,
            color: AppTheme.textMuted,
          ),
        ),
      );
    }

    if (record.isRejected) {
      return Tooltip(
        message: l10n.termLockedBannerMessage(l10n.termLockedItemRemark),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
          decoration: BoxDecoration(
            color: AppTheme.errorRed.withValues(alpha: 0.15),
            borderRadius: BorderRadius.circular(6),
            border: Border.all(color: AppTheme.errorRed),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(LucideIcons.ban, size: 11, color: AppTheme.errorRed),
              const SizedBox(width: 4),
              Text(
                l10n.statusRejectedLocked,
                style: context.appTextStyle(
                  fontSize: 10,
                  fontWeight: FontWeight.bold,
                  color: AppTheme.errorRed,
                ),
              ),
            ],
          ),
        ),
      );
    }

    if (record.isFailed) {
      final retryHint = record.retryCount > 0
          ? '\n${l10n.backoffRetryScheduled(record.retryCount)}'
          : '';
      return Tooltip(
        message: '${record.syncError ?? l10n.syncFailedRetryTooltip}$retryHint',
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
          decoration: BoxDecoration(
            color: AppTheme.errorRed.withValues(alpha: 0.1),
            borderRadius: BorderRadius.circular(6),
            border: Border.all(color: AppTheme.errorRed.withValues(alpha: 0.3)),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(LucideIcons.circleAlert, size: 11, color: AppTheme.errorRed),
              const SizedBox(width: 4),
              Text(
                l10n.statusSyncFailed,
                style: context.appTextStyle(
                  fontSize: 10,
                  fontWeight: FontWeight.bold,
                  color: AppTheme.errorRed,
                ),
              ),
            ],
          ),
        ),
      );
    }

    if (record.isPending) {
      return Tooltip(
        message: l10n.savedLocallyPendingTooltip,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
          decoration: BoxDecoration(
            color: AppTheme.goldSurface,
            borderRadius: BorderRadius.circular(6),
            border: Border.all(color: AppTheme.crestGold.withValues(alpha: 0.4)),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(LucideIcons.clock, size: 11, color: AppTheme.crestGold),
              const SizedBox(width: 4),
              Text(
                l10n.statusPendingSync,
                style: context.appTextStyle(
                  fontSize: 10,
                  fontWeight: FontWeight.bold,
                  color: AppTheme.crestGold,
                ),
              ),
            ],
          ),
        ),
      );
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: AppTheme.successGreen.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(6),
        border: Border.all(color: AppTheme.successGreen.withValues(alpha: 0.3)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(LucideIcons.check, size: 11, color: AppTheme.successGreen),
          const SizedBox(width: 4),
          Text(
            l10n.statusSynced,
            style: context.appTextStyle(
              fontSize: 10,
              fontWeight: FontWeight.bold,
              color: AppTheme.successGreen,
            ),
          ),
        ],
      ),
    );
  }
}
