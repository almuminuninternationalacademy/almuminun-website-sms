import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import '../../../core/providers/connectivity_provider.dart';
import '../../../core/theme/app_theme.dart';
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
              'Scoresheet',
              style: GoogleFonts.plusJakartaSans(
                fontSize: 16,
                fontWeight: FontWeight.bold,
                color: Colors.white,
              ),
            ),
            Text(
              academicContext != null
                  ? '${academicContext.sessionLabel} • ${academicContext.termName.toUpperCase()} TERM'
                  : 'Continuous Assessment & Examination',
              style: GoogleFonts.plusJakartaSans(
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
                  isOnline ? 'Online' : 'Offline',
                  style: GoogleFonts.plusJakartaSans(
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
          ? _buildNoAssignmentsEmptyState()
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

  Widget _buildNoAssignmentsEmptyState() {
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
              'No Subject Assignments Found',
              style: GoogleFonts.plusJakartaSans(
                fontSize: 17,
                fontWeight: FontWeight.bold,
                color: AppTheme.navyDeep,
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 8),
            Text(
              'No active subject teaching assignments are assigned to your staff profile for this term.',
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
              icon: const Icon(LucideIcons.arrowLeft, size: 16),
              label: const Text('Return to Home'),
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

    // Filter students belonging to this class
    final classStudents = allStudents
        .where((s) => s.classId == selectedAssignment.classId)
        .toList()
      ..sort((a, b) => a.fullName.compareTo(b.fullName));

    // Check active subject enrollments for exceptions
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

    // Students actively enrolled in this subject offering
    final enrolledStudents = classStudents
        .where((s) => !droppedStudentIds.contains(s.id))
        .toList();

    // Query scores for this assignment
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

    return Column(
      children: [
        // Assignment Switcher Header
        Container(
          width: double.infinity,
          color: AppTheme.brandRoyalBlue,
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (assignments.length > 1) ...[
                Text(
                  'SELECT SUBJECT ASSIGNMENT',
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
                    children: assignments.map((a) {
                      final isSelected = a.id == selectedAssignment.id;
                      return Padding(
                        padding: const EdgeInsets.only(right: 8.0),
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
                          labelStyle: GoogleFonts.plusJakartaSans(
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
                      '${selectedAssignment.subjectName} — ${selectedAssignment.className}',
                      style: GoogleFonts.plusJakartaSans(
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
          decoration: BoxDecoration(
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
                      isSubmitted: isSubmitted,
                      isQueuedOffline: isQueuedOffline,
                    ),
                  ),
                  const SizedBox(width: 8),
                  Text(
                    '$completeCount / ${enrolledStudents.length} Complete',
                    style: GoogleFonts.plusJakartaSans(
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
                                      content: Text(
                                          '${result.syncedCount} score(s) synced to Supabase.'),
                                      backgroundColor: AppTheme.successGreen,
                                    ),
                                  );
                                } else {
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    SnackBar(
                                      content: Text(result.errorMessage ??
                                          'Failed to sync scores queue.'),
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
                            ? 'Syncing Scores...'
                            : !isOnline
                                ? 'Offline ($totalPendingCount pending)'
                                : totalPendingCount > 0
                                    ? 'Sync Pending Scores ($totalPendingCount)'
                                    : 'All Scores Synced',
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

        // Students Scoresheet List
        Expanded(
          child: enrolledStudents.isEmpty
              ? Center(
                  child: Text(
                    'No enrolled students found in ${selectedAssignment.className}.',
                    style: GoogleFonts.plusJakartaSans(
                      fontSize: 13,
                      color: AppTheme.textMuted,
                    ),
                  ),
                )
              : ListView.separated(
                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                  itemCount: enrolledStudents.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 12),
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
    required bool isSubmitted,
    required bool isQueuedOffline,
  }) {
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
              'Submitted & Locked',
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
              'Submission Queued (Offline)',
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
            'Draft Mode (Editable)',
            style: GoogleFonts.plusJakartaSans(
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
    final ca1Controller = _getCa1Controller(student.id, record?.ca1);
    final ca2Controller = _getCa2Controller(student.id, record?.ca2);
    final examController = _getExamController(student.id, record?.exam);

    final total = record?.total;
    final grade = record?.grade ?? '-';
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
          // Student Header & Status Badges
          Row(
            children: [
              CircleAvatar(
                radius: 17,
                backgroundColor: AppTheme.skySubtle,
                child: Text(
                  student.fullName.isNotEmpty ? student.fullName[0].toUpperCase() : 'S',
                  style: GoogleFonts.plusJakartaSans(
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
              _buildStudentSyncBadge(record),
            ],
          ),
          const SizedBox(height: 12),

          // Three Input Fields: CA1 (0-20), CA2 (0-20), Exam (0-60)
          Row(
            children: [
              // CA1
              Expanded(
                child: _buildScoreInputField(
                  label: 'CA 1',
                  maxLabel: '/ 20',
                  controller: ca1Controller,
                  maxVal: 20.0,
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

              // CA2
              Expanded(
                child: _buildScoreInputField(
                  label: 'CA 2',
                  maxLabel: '/ 20',
                  controller: ca2Controller,
                  maxVal: 20.0,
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

              // Exam
              Expanded(
                child: _buildScoreInputField(
                  label: 'Exam',
                  maxLabel: '/ 60',
                  controller: examController,
                  maxVal: 60.0,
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

              // Computed Total & Grade Badge
              Container(
                width: 72,
                padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 4),
                decoration: BoxDecoration(
                  color: isComplete
                      ? AppTheme.skySubtle
                      : AppTheme.canvasNeutral,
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
                      style: GoogleFonts.plusJakartaSans(
                        fontSize: 14,
                        fontWeight: FontWeight.bold,
                        color: total != null ? AppTheme.navyDeep : AppTheme.textMuted,
                      ),
                    ),
                    const SizedBox(height: 2),
                    _buildGradePill(grade, total != null),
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
    required String label,
    required String maxLabel,
    required TextEditingController controller,
    required double maxVal,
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
              style: GoogleFonts.plusJakartaSans(
                fontSize: 10,
                fontWeight: FontWeight.bold,
                color: AppTheme.navyDeep,
              ),
            ),
            Text(
              maxLabel,
              style: GoogleFonts.plusJakartaSans(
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
          style: GoogleFonts.plusJakartaSans(
            fontSize: 13,
            fontWeight: FontWeight.bold,
            color: isLocked ? AppTheme.textMuted : AppTheme.navyDeep,
          ),
          decoration: InputDecoration(
            isDense: true,
            hintText: '0',
            hintStyle: GoogleFonts.plusJakartaSans(fontSize: 12, color: AppTheme.textMuted),
            filled: true,
            fillColor: isLocked ? AppTheme.canvasNeutral : Colors.white,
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
              borderSide: const BorderSide(color: AppTheme.royalInteractive, width: 1.5),
            ),
            contentPadding: const EdgeInsets.symmetric(horizontal: 6, vertical: 8),
          ),
          onChanged: onChanged,
        ),
      ],
    );
  }

  Widget _buildGradePill(String grade, bool hasTotal) {
    if (!hasTotal || grade == '-') {
      return Container(
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
        decoration: BoxDecoration(
          color: AppTheme.canvasNeutral,
          borderRadius: BorderRadius.circular(4),
        ),
        child: Text(
          '-',
          style: GoogleFonts.plusJakartaSans(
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
        style: GoogleFonts.plusJakartaSans(
          fontSize: 11,
          fontWeight: FontWeight.bold,
          color: textColor,
        ),
      ),
    );
  }

  Widget _buildStudentSyncBadge(SubjectScoreRecord? record) {
    if (record == null || (record.ca1 == null && record.ca2 == null && record.exam == null)) {
      return Container(
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
        decoration: BoxDecoration(
          color: AppTheme.canvasNeutral,
          borderRadius: BorderRadius.circular(4),
          border: Border.all(color: AppTheme.borderNeutral),
        ),
        child: Text(
          'No Score',
          style: GoogleFonts.plusJakartaSans(
            fontSize: 9,
            fontWeight: FontWeight.w600,
            color: AppTheme.textMuted,
          ),
        ),
      );
    }

    if (record.isRejected) {
      return Container(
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
              'Rejected (Locked)',
              style: GoogleFonts.plusJakartaSans(
                fontSize: 9,
                fontWeight: FontWeight.bold,
                color: AppTheme.errorRed,
              ),
            ),
          ],
        ),
      );
    }

    if (record.isFailed) {
      return Container(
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
              'Sync Failed',
              style: GoogleFonts.plusJakartaSans(
                fontSize: 9,
                fontWeight: FontWeight.bold,
                color: AppTheme.errorRed,
              ),
            ),
          ],
        ),
      );
    }

    if (record.isPending) {
      return Container(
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
              'Pending Sync',
              style: GoogleFonts.plusJakartaSans(
                fontSize: 9,
                fontWeight: FontWeight.bold,
                color: AppTheme.crestGold,
              ),
            ),
          ],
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
            'Synced',
            style: GoogleFonts.plusJakartaSans(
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
                'Scores submitted and locked for report card generation.',
                style: GoogleFonts.plusJakartaSans(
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
                    assignmentId: assignment.id,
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
                ? 'Submitting Scores...'
                : isComplete
                    ? 'Submit Scores'
                    : 'Submit Scores (${missingStudents.length} Incomplete)',
            style: GoogleFonts.plusJakartaSans(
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
    required String assignmentId,
    required List<String> missingStudents,
  }) async {
    if (missingStudents.isNotEmpty) {
      showDialog(
        context: context,
        builder: (ctx) => AlertDialog(
          title: Text(
            'Incomplete Scoresheet',
            style: GoogleFonts.plusJakartaSans(fontWeight: FontWeight.bold, fontSize: 16),
          ),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Cannot submit scores. All enrolled students must have complete entries for CA1 (0–20), CA2 (0–20), and Exam (0–60).\n\nIncomplete students (${missingStudents.length}):',
                style: GoogleFonts.plusJakartaSans(fontSize: 12),
              ),
              const SizedBox(height: 8),
              ...missingStudents.take(5).map(
                    (name) => Text(
                      '• $name',
                      style: GoogleFonts.plusJakartaSans(
                        fontSize: 11,
                        color: AppTheme.errorRed,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
              if (missingStudents.length > 5)
                Text(
                  'and ${missingStudents.length - 5} more...',
                  style: GoogleFonts.plusJakartaSans(fontSize: 10, color: AppTheme.textMuted),
                ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: const Text('Close'),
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
          'Submit Scores?',
          style: GoogleFonts.plusJakartaSans(fontWeight: FontWeight.bold, fontSize: 16),
        ),
        content: Text(
          'Are you sure you want to submit scores for this subject? Once submitted, the scores will be locked and can only be reopened with administrator approval.',
          style: GoogleFonts.plusJakartaSans(fontSize: 12),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: AppTheme.brandRoyalBlue,
              foregroundColor: Colors.white,
            ),
            onPressed: () => Navigator.of(ctx).pop(true),
            child: const Text('Confirm & Submit'),
          ),
        ],
      ),
    );

    if (confirmed != true || !mounted) return;

    final result = await ref
        .read(scoresNotifierProvider.notifier)
        .submitScores(assignmentId: assignmentId);

    if (!mounted) return;

    if (result.isSuccess) {
      final msg = result.isQueuedOffline
          ? 'Scores submission queued offline. Will submit automatically when reconnected.'
          : 'Scores successfully submitted and locked for report card generation.';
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
          content: Text(result.errorMessage ?? 'Submission failed.'),
          backgroundColor: AppTheme.errorRed,
        ),
      );
    }
  }
}
