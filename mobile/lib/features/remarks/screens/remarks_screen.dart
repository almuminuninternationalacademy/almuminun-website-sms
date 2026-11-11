import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import '../../../core/providers/connectivity_provider.dart';
import '../../../core/theme/app_theme.dart';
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

  static const List<String> _quickSuggestions = [
    'Excellent academic performance and good conduct.',
    'Very good effort, keep aiming higher.',
    'Satisfactory progress, encourage more focus.',
    'Needs improvement in core subjects.',
  ];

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
              'Term Remarks',
              style: GoogleFonts.plusJakartaSans(
                fontSize: 16,
                fontWeight: FontWeight.bold,
                color: Colors.white,
              ),
            ),
            Text(
              academicContext != null
                  ? '${academicContext.sessionLabel} • ${academicContext.termName.toUpperCase()} TERM'
                  : 'Form Master Comments',
              style: GoogleFonts.plusJakartaSans(
                fontSize: 11,
                color: Colors.white.withValues(alpha: 0.8),
              ),
            ),
          ],
        ),
        actions: [
          // Live Connection Status Pill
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
                  isOnline ? 'Online' : 'Offline',
                  style: GoogleFonts.plusJakartaSans(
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
          ? _buildNotFormMasterEmptyState()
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

  Widget _buildNotFormMasterEmptyState() {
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
              child: Icon(
                LucideIcons.messageSquareQuote,
                size: 32,
                color: AppTheme.brandRoyalBlue,
              ),
            ),
            const SizedBox(height: 16),
            Text(
              'Form Master Access Required',
              style: GoogleFonts.plusJakartaSans(
                fontSize: 17,
                fontWeight: FontWeight.bold,
                color: AppTheme.navyDeep,
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 8),
            Text(
              'Term remarks are exclusively authored by designated Form Masters for their homeroom classes.',
              style: GoogleFonts.plusJakartaSans(
                fontSize: 13,
                color: AppTheme.textMuted,
                height: 1.4,
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 24),
            OutlinedButton.icon(
              onPressed: () => Navigator.of(context).pop(),
              icon: Icon(LucideIcons.arrowLeft, size: 16),
              label: const Text('Return to Home'),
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

    return Column(
      children: [
        // Class Selector & Academic Context
        Container(
          width: double.infinity,
          color: AppTheme.brandRoyalBlue,
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (formMasterClasses.length > 1) ...[
                Text(
                  'SELECT FORM CLASS',
                  style: GoogleFonts.plusJakartaSans(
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
                        padding: const EdgeInsets.only(right: 8.0),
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
                          labelStyle: GoogleFonts.plusJakartaSans(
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
                      style: GoogleFonts.plusJakartaSans(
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
                          ? '${academicContext.sessionLabel} • ${academicContext.termName.toUpperCase()} TERM'
                          : 'Term context active',
                      style: GoogleFonts.plusJakartaSans(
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
          decoration: BoxDecoration(
            color: AppTheme.cardSurface,
            border: Border(bottom: BorderSide(color: AppTheme.borderNeutral)),
          ),
          child: Column(
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  // Session UI Status Indicator
                  Flexible(
                    child: _buildSessionStatusBadge(classRemarks, classStudents.length),
                  ),
                  const SizedBox(width: 8),
                  Text(
                    '$savedRemarksCount / ${classStudents.length} Remarks Saved',
                    style: GoogleFonts.plusJakartaSans(
                      fontSize: 11,
                      fontWeight: FontWeight.w600,
                      color: AppTheme.textMuted,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),

              // Queue Flush Action Button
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
                                      content: Text(
                                          '${result.syncedCount} remark(s) synced to Supabase.'),
                                      backgroundColor: AppTheme.successGreen,
                                    ),
                                  );
                                } else {
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    SnackBar(
                                      content: Text(result.errorMessage ??
                                          'Failed to sync remarks queue.'),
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
                            ? 'Syncing Remarks...'
                            : !isOnline
                                ? 'Offline ($totalPendingCount pending)'
                                : totalPendingCount > 0
                                    ? 'Sync Pending Remarks ($totalPendingCount)'
                                    : 'All Remarks Synced',
                        style: GoogleFonts.plusJakartaSans(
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

        // Students Remarks Register List
        Expanded(
          child: classStudents.isEmpty
              ? Center(
                  child: Text(
                    'No students enrolled in ${selectedClass.name}.',
                    style: GoogleFonts.plusJakartaSans(
                      fontSize: 13,
                      color: AppTheme.textMuted,
                    ),
                  ),
                )
              : ListView.separated(
                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                  itemCount: classStudents.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 12),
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

  Widget _buildSessionStatusBadge(List<TermRemarkRecord> records, int totalStudents) {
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
            Icon(LucideIcons.circle, size: 12, color: AppTheme.textMuted),
            const SizedBox(width: 4),
            Text(
              'Not Recorded',
              style: GoogleFonts.plusJakartaSans(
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
              'Rejected (Term Locked) ($rejectedCount)',
              style: GoogleFonts.plusJakartaSans(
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
            Icon(LucideIcons.triangleAlert, size: 12, color: AppTheme.errorRed),
            const SizedBox(width: 4),
            Text(
              'Sync Failed ($failedCount)',
              style: GoogleFonts.plusJakartaSans(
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
            Icon(LucideIcons.clock, size: 12, color: AppTheme.crestGold),
            const SizedBox(width: 4),
            Text(
              'Pending Sync ($pendingCount)',
              style: GoogleFonts.plusJakartaSans(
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
          Icon(LucideIcons.circleCheck, size: 12, color: AppTheme.successGreen),
          const SizedBox(width: 4),
          Text(
            'Synced to Cloud',
            style: GoogleFonts.plusJakartaSans(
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
    final controller = _getController(student.id, record?.remark ?? '');

    // Keep controller in sync with persisted Hive record if not actively editing
    if (record != null && controller.text.isEmpty && record.remark.isNotEmpty) {
      controller.text = record.remark;
    }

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
          // Student Header & Badge
          Row(
            children: [
              CircleAvatar(
                radius: 18,
                backgroundColor: AppTheme.skySubtle,
                child: Text(
                  student.fullName.isNotEmpty ? student.fullName[0].toUpperCase() : 'S',
                  style: GoogleFonts.plusJakartaSans(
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
                      style: GoogleFonts.plusJakartaSans(
                        fontSize: 13,
                        fontWeight: FontWeight.bold,
                        color: AppTheme.navyDeep,
                      ),
                    ),
                    Text(
                      student.admissionNumber,
                      style: GoogleFonts.plusJakartaSans(
                        fontSize: 11,
                        color: AppTheme.textMuted,
                      ),
                    ),
                  ],
                ),
              ),
              _buildRemarkBadge(record),
            ],
          ),
          const SizedBox(height: 12),

          // Remark Input TextField
          TextField(
            controller: controller,
            maxLines: 2,
            style: GoogleFonts.plusJakartaSans(fontSize: 13),
            decoration: InputDecoration(
              hintText: 'Enter term remark for ${student.fullName.split(' ').first}...',
              hintStyle: GoogleFonts.plusJakartaSans(fontSize: 12, color: AppTheme.textMuted),
              filled: true,
              fillColor: AppTheme.canvasNeutral,
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(8),
                borderSide: BorderSide(color: AppTheme.borderNeutral),
              ),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(8),
                borderSide: BorderSide(color: AppTheme.borderNeutral),
              ),
              focusedBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(8),
                borderSide: BorderSide(color: AppTheme.royalInteractive, width: 1.5),
              ),
              contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            ),
          ),
          const SizedBox(height: 8),

          // Quick Chip Suggestions
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: _quickSuggestions.map((suggestion) {
                return Padding(
                  padding: const EdgeInsets.only(right: 6),
                  child: ActionChip(
                    label: Text(
                      suggestion,
                      style: GoogleFonts.plusJakartaSans(
                        fontSize: 10,
                        color: AppTheme.navyDeep,
                      ),
                    ),
                    backgroundColor: AppTheme.canvasNeutral,
                    side: BorderSide(color: AppTheme.borderNeutral),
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

          // Save Remark Action Button
          Align(
            alignment: Alignment.centerRight,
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
                            content: Text('Remark saved locally for ${student.fullName}.'),
                            backgroundColor: AppTheme.brandRoyalBlue,
                            duration: const Duration(seconds: 2),
                          ),
                        );
                      }
                    },
              icon: Icon(LucideIcons.save, size: 13),
              label: Text(
                'Save Remark',
                style: GoogleFonts.plusJakartaSans(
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

  Widget _buildRemarkBadge(TermRemarkRecord? record) {
    if (record == null || record.remark.trim().isEmpty) {
      return Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
        decoration: BoxDecoration(
          color: AppTheme.canvasNeutral,
          borderRadius: BorderRadius.circular(6),
          border: Border.all(color: AppTheme.borderNeutral),
        ),
        child: Text(
          'No Remark',
          style: GoogleFonts.plusJakartaSans(
            fontSize: 10,
            fontWeight: FontWeight.w600,
            color: AppTheme.textMuted,
          ),
        ),
      );
    }

    if (record.isRejected) {
      return Tooltip(
        message: record.syncError ?? 'Rejected: Term is locked/published on server',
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
                'Rejected (Locked)',
                style: GoogleFonts.plusJakartaSans(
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
      return Tooltip(
        message: record.syncError ?? 'Sync failed — tap Sync to retry',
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
              Icon(LucideIcons.circleAlert, size: 11, color: AppTheme.errorRed),
              const SizedBox(width: 4),
              Text(
                'Sync Failed',
                style: GoogleFonts.plusJakartaSans(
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
        message: 'Saved locally — pending sync to server',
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
              Icon(LucideIcons.clock, size: 11, color: AppTheme.crestGold),
              const SizedBox(width: 4),
              Text(
                'Pending Sync',
                style: GoogleFonts.plusJakartaSans(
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
          Icon(LucideIcons.check, size: 11, color: AppTheme.successGreen),
          const SizedBox(width: 4),
          Text(
            'Synced',
            style: GoogleFonts.plusJakartaSans(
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
