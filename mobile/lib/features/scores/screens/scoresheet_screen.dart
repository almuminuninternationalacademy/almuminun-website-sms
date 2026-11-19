import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import '../../../core/l10n/l10n_ext.dart';
import '../../../core/providers/connectivity_provider.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/terminal_rejected_banner.dart';
import '../../academic/models/teacher_subject_assignment.dart';
import '../../academic/models/roster_student.dart';
import '../../enrollment/providers/enrollment_provider.dart';
import '../../sync/providers/sync_provider.dart';
import '../models/subject_score_record.dart';
import '../providers/scores_provider.dart';
import '../utils/score_grade_evaluator.dart';

class ScoresheetScreen extends ConsumerStatefulWidget {
  final String? initialAssignmentId;

  const ScoresheetScreen({
    super.key,
    this.initialAssignmentId,
  });

  @override
  ConsumerState<ScoresheetScreen> createState() => _ScoresheetScreenState();
}

class _ScoresheetScreenState extends ConsumerState<ScoresheetScreen> {
  String? _selectedAssignmentId;
  final Map<String, TextEditingController> _ca1Controllers = {};
  final Map<String, TextEditingController> _ca2Controllers = {};
  final Map<String, TextEditingController> _examControllers = {};

  @override
  void initState() {
    super.initState();
    _selectedAssignmentId = widget.initialAssignmentId;
  }

  @override
  void dispose() {
    for (final c in _ca1Controllers.values) {
      c.dispose();
    }
    for (final c in _ca2Controllers.values) {
      c.dispose();
    }
    for (final c in _examControllers.values) {
      c.dispose();
    }
    super.dispose();
  }

  TextEditingController _getCa1Controller(String studentId, double? initialValue) {
    if (!_ca1Controllers.containsKey(studentId)) {
      _ca1Controllers[studentId] = TextEditingController(
        text: initialValue != null ? _formatNum(initialValue) : '',
      );
    }
    return _ca1Controllers[studentId]!;
  }

  TextEditingController _getCa2Controller(String studentId, double? initialValue) {
    if (!_ca2Controllers.containsKey(studentId)) {
      _ca2Controllers[studentId] = TextEditingController(
        text: initialValue != null ? _formatNum(initialValue) : '',
      );
    }
    return _ca2Controllers[studentId]!;
  }

  TextEditingController _getExamController(String studentId, double? initialValue) {
    if (!_examControllers.containsKey(studentId)) {
      _examControllers[studentId] = TextEditingController(
        text: initialValue != null ? _formatNum(initialValue) : '',
      );
    }
    return _examControllers[studentId]!;
  }

  String _formatNum(double val) {
    if (val == val.roundToDouble()) {
      return val.toInt().toString();
    }
    return val.toString();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final connectivity = ref.watch(connectivityProvider);
    final assignments = ref.watch(subjectAssignmentsListProvider);
    final allRosterStudents = ref.watch(rosterStudentsListProvider);
    final academicContext = ref.watch(activeAcademicContextProvider);
    final scoresState = ref.watch(scoresNotifierProvider);
    final totalPendingCount = ref.watch(pendingScoresCountProvider);

    if (_selectedAssignmentId == null ||
        !assignments.any((a) => a.id == _selectedAssignmentId)) {
      if (assignments.isNotEmpty) {
        _selectedAssignmentId = assignments.first.id;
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
              l10n.scoresheetTitle,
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
                  : l10n.scoresheetSubtitle,
              style: context.appTextStyle(
                fontSize: 11,
                color: Colors.white.withValues(alpha: 0.8),
              ),
            ),
          ],
        ),
        actions: [
          Container(
            margin: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
            decoration: BoxDecoration(
              color: isOnline
                  ? AppTheme.successGreen.withValues(alpha: 0.2)
                  : Colors.amber.shade700.withValues(alpha: 0.2),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: isOnline
                    ? AppTheme.successGreen.withValues(alpha: 0.6)
                    : Colors.amber.shade300,
                width: 1,
              ),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  isOnline ? LucideIcons.wifi : LucideIcons.wifiOff,
                  size: 11,
                  color: isOnline ? Colors.white : Colors.amber.shade200,
                ),
                const SizedBox(width: 4),
                Text(
                  isOnline ? l10n.online : l10n.offline,
                  style: context.appTextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w600,
                    color: isOnline ? Colors.white : Colors.amber.shade200,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
      body: assignments.isEmpty
          ? _buildNoAssignmentsEmptyState(context)
          : _buildScoresheetContent(
              context: context,
              assignments: assignments,
              allStudents: allRosterStudents,
              academicContext: academicContext,
              scoresState: scoresState,
              totalPendingCount: totalPendingCount,
              isOnline: isOnline,
            ),
    );
  }

  Widget _buildNoAssignmentsEmptyState(BuildContext context) {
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
                LucideIcons.penTool,
                size: 32,
                color: AppTheme.brandRoyalBlue,
              ),
            ),
            const SizedBox(height: 16),
            Text(
              l10n.noSubjectAssignmentsTitle,
              style: context.appTextStyle(
                fontSize: 17,
                fontWeight: FontWeight.bold,
                color: AppTheme.navyDeep,
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 8),
            Text(
              l10n.noSubjectAssignmentsBody,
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

  Widget _buildScoresheetContent({
    required BuildContext context,
    required List<TeacherSubjectAssignment> assignments,
    required List<RosterStudent> allStudents,
    required dynamic academicContext,
    required ScoresState scoresState,
    required int totalPendingCount,
    required bool isOnline,
  }) {
    final l10n = context.l10n;
    final selectedAssignment = assignments.firstWhere(
      (a) => a.id == _selectedAssignmentId,
      orElse: () => assignments.first,
    );

    final termId = academicContext?.termId ?? '';
    final isQueuedOffline = ref.watch(
      isAssignmentPendingSubmissionProvider(selectedAssignment.id),
    );
    final isSubmitted = selectedAssignment.isSubmitted ||
        ref.watch(isAssignmentSubmittedProvider(selectedAssignment.id));
    final isLocked = isSubmitted || isQueuedOffline;

    final classStudents = allStudents
        .where((s) => s.classId == selectedAssignment.classId)
        .toList()
      ..sort((a, b) => a.fullName.compareTo(b.fullName));

    final classEnrollments = ref.watch(
      classEnrollmentsProvider(ClassTermParams(
        classId: selectedAssignment.classId,
        termId: termId,
      )),
    );

    final droppedStudentIds = classEnrollments
        .where((e) =>
            e.sectionSubjectId == selectedAssignment.sectionSubjectId &&
            e.isDropped)
        .map((e) => e.studentId)
        .toSet();

    final enrolledStudents = classStudents
        .where((s) => !droppedStudentIds.contains(s.id))
        .toList();

    final scoresList = ref.watch(
      assignmentScoresProvider(AssignmentScoresParams(
        sectionSubjectId: selectedAssignment.sectionSubjectId,
        termId: termId,
      )),
    );

    final scoreMap = {
      for (final s in scoresList) s.studentId: s,
    };

    final completeCount = enrolledStudents
        .where((s) => scoreMap[s.id]?.isComplete == true)
        .length;
    final rejectedCount = scoresList.where((s) => s.isRejected).length;

    return Column(
      children: [
        // Assignment Switcher Header
        Container(
          width: double.infinity,
          color: AppTheme.brandRoyalBlue,
          padding: const EdgeInsetsDirectional.fromSTEB(16, 0, 16, 14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (assignments.length > 1) ...[
                Text(
                  l10n.selectSubject,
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
                    children: assignments.map((a) {
                      final isSelected = a.id == selectedAssignment.id;
                      return Padding(
                        padding: const EdgeInsetsDirectional.only(end: 8.0),
                        child: ChoiceChip(
                          avatar: a.isSubmitted
                              ? const Icon(LucideIcons.lock, size: 12, color: Colors.white)
                              : null,
                          label: Text('${a.className} • ${a.subjectCode}'),
                          selected: isSelected,
                          onSelected: (selected) {
                            if (selected) {
                              setState(() => _selectedAssignmentId = a.id);
                            }
                          },
                          selectedColor: AppTheme.crestGold,
                          backgroundColor: Colors.white.withValues(alpha: 0.15),
                          labelStyle: context.appTextStyle(
                            color: Colors.white,
                            fontSize: 11,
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
                      selectedAssignment.subjectCode,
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
                      '${selectedAssignment.subjectName} — ${selectedAssignment.className}',
                      style: context.appTextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: Colors.white.withValues(alpha: 0.95),
                      ),
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),

        // Session Status & Queue Controls Banner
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
                    child: _buildAssignmentStatusBadge(
                      context: context,
                      isSubmitted: isSubmitted,
                      isQueuedOffline: isQueuedOffline,
                    ),
                  ),
                  const SizedBox(width: 8),
                  Text(
                    l10n.completeProgress(completeCount, enrolledStudents.length),
                    style: context.appTextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w600,
                      color: completeCount == enrolledStudents.length && enrolledStudents.isNotEmpty
                          ? AppTheme.successGreen
                          : AppTheme.textMuted,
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
                      onPressed: (!isOnline || scoresState.isFlushing || totalPendingCount == 0)
                          ? null
                          : () async {
                              final result = await ref
                                  .read(scoresNotifierProvider.notifier)
                                  .flushPendingQueue();
                              if (context.mounted) {
                                if (result.isSuccess) {
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    SnackBar(
                                      content: Text(l10n.scoresFlushSuccess(result.syncedCount)),
                                      backgroundColor: AppTheme.successGreen,
                                    ),
                                  );
                                } else {
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    SnackBar(
                                      content: Text(
                                        result.errorMessage ?? l10n.scoresFlushFailed,
                                      ),
                                      backgroundColor: AppTheme.errorRed,
                                    ),
                                  );
                                }
                              }
                            },
                      icon: scoresState.isFlushing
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
                        scoresState.isFlushing
                            ? l10n.syncingScoresDots
                            : !isOnline
                                ? l10n.offlinePendingCount(totalPendingCount)
                                : totalPendingCount > 0
                                    ? l10n.syncPendingScores(totalPendingCount)
                                    : l10n.allScoresSynced,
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
            itemLabel: l10n.termLockedItemScore,
            rejectedCount: rejectedCount,
          ),

        // Students Scoresheet List
        Expanded(
          child: enrolledStudents.isEmpty
              ? Center(
                  child: Padding(
                    padding: const EdgeInsets.all(24.0),
                    child: Text(
                      l10n.noEnrolledStudentsForSubject,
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
                  itemCount: enrolledStudents.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 12),
                  itemBuilder: (context, index) {
                    final student = enrolledStudents[index];
                    final record = scoreMap[student.id];

                    return _buildStudentScoreCard(
                      context: context,
                      student: student,
                      record: record,
                      selectedAssignment: selectedAssignment,
                      termId: termId,
                      isLocked: isLocked,
                    );
                  },
                ),
        ),

        // Bottom Submission Bar
        _buildBottomSubmitBar(
          context: context,
          assignment: selectedAssignment,
          enrolledStudents: enrolledStudents,
          scoreMap: scoreMap,
          isLocked: isLocked,
          isSubmitting: scoresState.isSubmitting,
        ),
      ],
    );
  }

  Widget _buildAssignmentStatusBadge({
    required BuildContext context,
    required bool isSubmitted,
    required bool isQueuedOffline,
  }) {
    final l10n = context.l10n;
    if (isSubmitted && !isQueuedOffline) {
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
            const Icon(LucideIcons.lock, size: 12, color: AppTheme.successGreen),
            const SizedBox(width: 4),
            Text(
              l10n.submittedAndLocked,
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

    if (isQueuedOffline) {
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
              l10n.submissionQueuedOffline,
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
        color: AppTheme.skySubtle,
        borderRadius: BorderRadius.circular(6),
        border: Border.all(color: AppTheme.royalInteractive.withValues(alpha: 0.3)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(LucideIcons.penLine, size: 12, color: AppTheme.brandRoyalBlue),
          const SizedBox(width: 4),
          Text(
            l10n.draftModeEditable,
            style: context.appTextStyle(
              fontSize: 11,
              fontWeight: FontWeight.bold,
              color: AppTheme.brandRoyalBlue,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildStudentScoreCard({
    required BuildContext context,
    required RosterStudent student,
    required SubjectScoreRecord? record,
    required TeacherSubjectAssignment selectedAssignment,
    required String termId,
    required bool isLocked,
  }) {
    final l10n = context.l10n;
    final ca1Controller = _getCa1Controller(student.id, record?.ca1);
    final ca2Controller = _getCa2Controller(student.id, record?.ca2);
    final examController = _getExamController(student.id, record?.exam);

    final total = record?.total;
    final gradeResult = ScoreGradeEvaluator.evaluateGrade(total);
    final grade = gradeResult?.grade ?? '-';
    final derivedRemark = gradeResult == null
        ? '—'
        : (context.isArabic ? gradeResult.remarkArabic : gradeResult.remark);
    final isComplete = record?.isComplete == true;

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
                radius: 17,
                backgroundColor: AppTheme.skySubtle,
                child: Text(
                  student.fullName.isNotEmpty ? student.fullName[0].toUpperCase() : 'S',
                  style: context.appTextStyle(
                    fontWeight: FontWeight.bold,
                    fontSize: 12,
                    color: AppTheme.brandRoyalBlue,
                  ),
                ),
              ),
              const SizedBox(width: 10),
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
              _buildStudentSyncBadge(context, record),
            ],
          ),
          const SizedBox(height: 12),

          Row(
            children: [
              Expanded(
                child: _buildScoreInputField(
                  context: context,
                  label: l10n.ca1Short,
                  maxLabel: '/ 20',
                  controller: ca1Controller,
                  isLocked: isLocked,
                  onChanged: (val) {
                    final clamped = ScoreGradeEvaluator.parseAndValidateCa(val);
                    if (val.isNotEmpty && clamped != null && clamped != double.tryParse(val)) {
                      ca1Controller.text = _formatNum(clamped);
                    }
                    _saveScoreDraft(
                      student: student,
                      assignment: selectedAssignment,
                      termId: termId,
                      ca1: clamped,
                      ca2: ScoreGradeEvaluator.parseAndValidateCa(ca2Controller.text),
                      exam: ScoreGradeEvaluator.parseAndValidateExam(examController.text),
                    );
                  },
                ),
              ),
              const SizedBox(width: 8),

              Expanded(
                child: _buildScoreInputField(
                  context: context,
                  label: l10n.ca2Short,
                  maxLabel: '/ 20',
                  controller: ca2Controller,
                  isLocked: isLocked,
                  onChanged: (val) {
                    final clamped = ScoreGradeEvaluator.parseAndValidateCa(val);
                    if (val.isNotEmpty && clamped != null && clamped != double.tryParse(val)) {
                      ca2Controller.text = _formatNum(clamped);
                    }
                    _saveScoreDraft(
                      student: student,
                      assignment: selectedAssignment,
                      termId: termId,
                      ca1: ScoreGradeEvaluator.parseAndValidateCa(ca1Controller.text),
                      ca2: clamped,
                      exam: ScoreGradeEvaluator.parseAndValidateExam(examController.text),
                    );
                  },
                ),
              ),
              const SizedBox(width: 8),

              Expanded(
                child: _buildScoreInputField(
                  context: context,
                  label: l10n.examShort,
                  maxLabel: '/ 60',
                  controller: examController,
                  isLocked: isLocked,
                  onChanged: (val) {
                    final clamped = ScoreGradeEvaluator.parseAndValidateExam(val);
                    if (val.isNotEmpty && clamped != null && clamped != double.tryParse(val)) {
                      examController.text = _formatNum(clamped);
                    }
                    _saveScoreDraft(
                      student: student,
                      assignment: selectedAssignment,
                      termId: termId,
                      ca1: ScoreGradeEvaluator.parseAndValidateCa(ca1Controller.text),
                      ca2: ScoreGradeEvaluator.parseAndValidateCa(ca2Controller.text),
                      exam: clamped,
                    );
                  },
                ),
              ),
              const SizedBox(width: 10),

              Container(
                width: 78,
                padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 4),
                decoration: BoxDecoration(
                  color: isComplete ? AppTheme.skySubtle : AppTheme.canvasNeutral,
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(
                    color: isComplete
                        ? AppTheme.royalInteractive.withValues(alpha: 0.3)
                        : AppTheme.borderNeutral,
                  ),
                ),
                child: Column(
                  children: [
                    Text(
                      total != null ? _formatNum(total) : '--',
                      style: context.appTextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.bold,
                        color: total != null ? AppTheme.navyDeep : AppTheme.textMuted,
                      ),
                    ),
                    const SizedBox(height: 2),
                    _buildGradePill(context, grade, total != null),
                    const SizedBox(height: 3),
                    Text(
                      derivedRemark,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      textAlign: TextAlign.center,
                      style: context.appTextStyle(
                        fontSize: 9,
                        fontWeight: FontWeight.w600,
                        color: gradeResult != null
                            ? AppTheme.navyDeep
                            : AppTheme.textMuted,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildScoreInputField({
    required BuildContext context,
    required String label,
    required String maxLabel,
    required TextEditingController controller,
    required bool isLocked,
    required ValueChanged<String> onChanged,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(
              label,
              style: context.appTextStyle(
                fontSize: 10,
                fontWeight: FontWeight.bold,
                color: AppTheme.navyDeep,
              ),
            ),
            Text(
              maxLabel,
              style: context.appTextStyle(
                fontSize: 9,
                color: AppTheme.textMuted,
              ),
            ),
          ],
        ),
        const SizedBox(height: 4),
        TextField(
          controller: controller,
          enabled: !isLocked,
          keyboardType: const TextInputType.numberWithOptions(decimal: true),
          inputFormatters: [
            FilteringTextInputFormatter.allow(RegExp(r'^\d*\.?\d{0,1}')),
          ],
          textAlign: TextAlign.center,
          style: context.appTextStyle(
            fontSize: 13,
            fontWeight: FontWeight.bold,
            color: isLocked ? AppTheme.textMuted : AppTheme.navyDeep,
          ),
          decoration: InputDecoration(
            isDense: true,
            hintText: '0',
            hintStyle: context.appTextStyle(fontSize: 12, color: AppTheme.textMuted),
            filled: true,
            fillColor: isLocked ? AppTheme.canvasNeutral : Colors.white,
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
            contentPadding: const EdgeInsets.symmetric(horizontal: 6, vertical: 8),
          ),
          onChanged: onChanged,
        ),
      ],
    );
  }

  Widget _buildGradePill(BuildContext context, String grade, bool hasTotal) {
    if (!hasTotal || grade == '-') {
      return Container(
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
        decoration: BoxDecoration(
          color: AppTheme.canvasNeutral,
          borderRadius: BorderRadius.circular(4),
        ),
        child: Text(
          '-',
          style: context.appTextStyle(
            fontSize: 10,
            fontWeight: FontWeight.bold,
            color: AppTheme.textMuted,
          ),
        ),
      );
    }

    Color bgColor;
    Color textColor;
    if (grade == 'A' || grade == 'B') {
      bgColor = AppTheme.successGreen.withValues(alpha: 0.15);
      textColor = AppTheme.successGreen;
    } else if (grade == 'C' || grade == 'D') {
      bgColor = AppTheme.goldSurface;
      textColor = AppTheme.crestGold;
    } else {
      bgColor = AppTheme.errorRed.withValues(alpha: 0.15);
      textColor = AppTheme.errorRed;
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 1),
      decoration: BoxDecoration(
        color: bgColor,
        borderRadius: BorderRadius.circular(4),
      ),
      child: Text(
        grade,
        style: context.appTextStyle(
          fontSize: 11,
          fontWeight: FontWeight.bold,
          color: textColor,
        ),
      ),
    );
  }

  Widget _buildStudentSyncBadge(BuildContext context, SubjectScoreRecord? record) {
    final l10n = context.l10n;
    if (record == null || (record.ca1 == null && record.ca2 == null && record.exam == null)) {
      return Container(
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
        decoration: BoxDecoration(
          color: AppTheme.canvasNeutral,
          borderRadius: BorderRadius.circular(4),
          border: Border.all(color: AppTheme.borderNeutral),
        ),
        child: Text(
          l10n.statusNoScore,
          style: context.appTextStyle(
            fontSize: 9,
            fontWeight: FontWeight.w600,
            color: AppTheme.textMuted,
          ),
        ),
      );
    }

    if (record.isRejected) {
      return Tooltip(
        message: l10n.termLockedBannerMessage(l10n.termLockedItemScore),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
          decoration: BoxDecoration(
            color: AppTheme.errorRed.withValues(alpha: 0.15),
            borderRadius: BorderRadius.circular(4),
            border: Border.all(color: AppTheme.errorRed),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(LucideIcons.ban, size: 10, color: AppTheme.errorRed),
              const SizedBox(width: 3),
              Text(
                l10n.statusRejectedLocked,
                style: context.appTextStyle(
                  fontSize: 9,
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
          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
          decoration: BoxDecoration(
            color: AppTheme.errorRed.withValues(alpha: 0.1),
            borderRadius: BorderRadius.circular(4),
            border: Border.all(color: AppTheme.errorRed.withValues(alpha: 0.3)),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(LucideIcons.circleAlert, size: 10, color: AppTheme.errorRed),
              const SizedBox(width: 3),
              Text(
                l10n.statusSyncFailed,
                style: context.appTextStyle(
                  fontSize: 9,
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
          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
          decoration: BoxDecoration(
            color: AppTheme.goldSurface,
            borderRadius: BorderRadius.circular(4),
            border: Border.all(color: AppTheme.crestGold.withValues(alpha: 0.4)),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(LucideIcons.clock, size: 10, color: AppTheme.crestGold),
              const SizedBox(width: 3),
              Text(
                l10n.statusPendingSync,
                style: context.appTextStyle(
                  fontSize: 9,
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
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
      decoration: BoxDecoration(
        color: AppTheme.successGreen.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(4),
        border: Border.all(color: AppTheme.successGreen.withValues(alpha: 0.3)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(LucideIcons.check, size: 10, color: AppTheme.successGreen),
          const SizedBox(width: 3),
          Text(
            l10n.statusSynced,
            style: context.appTextStyle(
              fontSize: 9,
              fontWeight: FontWeight.bold,
              color: AppTheme.successGreen,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildBottomSubmitBar({
    required BuildContext context,
    required TeacherSubjectAssignment assignment,
    required List<RosterStudent> enrolledStudents,
    required Map<String, SubjectScoreRecord> scoreMap,
    required bool isLocked,
    required bool isSubmitting,
  }) {
    final l10n = context.l10n;
    if (isLocked) {
      return Container(
        width: double.infinity,
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        color: AppTheme.cardSurface,
        child: Row(
          children: [
            const Icon(LucideIcons.lock, size: 16, color: AppTheme.successGreen),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                l10n.scoresLockedBanner,
                style: context.appTextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                  color: AppTheme.navyDeep,
                ),
              ),
            ),
          ],
        ),
      );
    }

    final missingStudents = enrolledStudents
        .where((s) => scoreMap[s.id]?.isComplete != true)
        .map((s) => s.fullName)
        .toList();
    final isComplete = missingStudents.isEmpty && enrolledStudents.isNotEmpty;

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppTheme.cardSurface,
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.05),
            blurRadius: 8,
            offset: const Offset(0, -2),
          ),
        ],
      ),
      child: SafeArea(
        top: false,
        child: ElevatedButton.icon(
          style: ElevatedButton.styleFrom(
            backgroundColor: isComplete ? AppTheme.brandRoyalBlue : Colors.grey.shade400,
            foregroundColor: Colors.white,
            padding: const EdgeInsets.symmetric(vertical: 14),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
          ),
          onPressed: isSubmitting
              ? null
              : () => _handleSubmitScores(
                    assignment: assignment,
                    missingStudents: missingStudents,
                  ),
          icon: isSubmitting
              ? const SizedBox(
                  width: 16,
                  height: 16,
                  child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                )
              : const Icon(LucideIcons.send, size: 16),
          label: Text(
            isSubmitting
                ? l10n.submittingScores
                : isComplete
                    ? l10n.submitScoresAction
                    : l10n.submitScoresCountIncomplete(missingStudents.length),
            style: context.appTextStyle(
              fontSize: 13,
              fontWeight: FontWeight.bold,
            ),
          ),
        ),
      ),
    );
  }

  void _saveScoreDraft({
    required RosterStudent student,
    required TeacherSubjectAssignment assignment,
    required String termId,
    required double? ca1,
    required double? ca2,
    required double? exam,
  }) {
    ref.read(scoresNotifierProvider.notifier).saveDraftScore(
          studentId: student.id,
          sectionSubjectId: assignment.sectionSubjectId,
          termId: termId,
          classId: assignment.classId,
          assignmentId: assignment.id,
          ca1: ca1,
          ca2: ca2,
          exam: exam,
        );
  }

  Future<void> _handleSubmitScores({
    required TeacherSubjectAssignment assignment,
    required List<String> missingStudents,
  }) async {
    final l10n = context.l10n;
    if (missingStudents.isNotEmpty) {
      showDialog(
        context: context,
        builder: (ctx) => AlertDialog(
          title: Text(
            l10n.incompleteScoresTitle,
            style: context.appTextStyle(fontWeight: FontWeight.bold, fontSize: 16),
          ),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                '${l10n.incompleteScoresBody}\n\n${l10n.incompleteStudentsCountHeader(missingStudents.length)}',
                style: context.appTextStyle(fontSize: 12),
              ),
              const SizedBox(height: 8),
              ...missingStudents.take(5).map(
                    (name) => Text(
                      '• $name',
                      style: context.appTextStyle(
                        fontSize: 11,
                        color: AppTheme.errorRed,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
              if (missingStudents.length > 5)
                Text(
                  l10n.andMoreCount(missingStudents.length - 5),
                  style: context.appTextStyle(fontSize: 10, color: AppTheme.textMuted),
                ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: Text(l10n.closeLabel),
            ),
          ],
        ),
      );
      return;
    }

    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(
          l10n.confirmSubmissionTitle,
          style: context.appTextStyle(fontWeight: FontWeight.bold, fontSize: 16),
        ),
        content: Text(
          l10n.confirmSubmissionBody(assignment.subjectName, assignment.className),
          style: context.appTextStyle(fontSize: 12),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: Text(l10n.cancel),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: AppTheme.brandRoyalBlue,
              foregroundColor: Colors.white,
            ),
            onPressed: () => Navigator.of(ctx).pop(true),
            child: Text(l10n.confirmAndSubmit),
          ),
        ],
      ),
    );

    if (confirmed != true || !mounted) return;

    final result = await ref
        .read(scoresNotifierProvider.notifier)
        .submitScores(assignmentId: assignment.id);

    if (!mounted) return;

    if (result.isSuccess) {
      final msg = result.isQueuedOffline
          ? l10n.submissionQueuedOfflineMessage
          : l10n.submissionSuccessMessage;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(msg),
          backgroundColor:
              result.isQueuedOffline ? AppTheme.crestGold : AppTheme.successGreen,
        ),
      );
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(result.errorMessage ?? l10n.submissionFailedDefault),
          backgroundColor: AppTheme.errorRed,
        ),
      );
    }
  }
}
