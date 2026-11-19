import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import '../../../core/l10n/l10n_ext.dart';
import '../../../core/theme/app_theme.dart';
import '../../academic/models/assigned_class.dart';
import '../../academic/models/roster_student.dart';
import '../../sync/providers/sync_provider.dart';
import '../models/student_enrollment_record.dart';
import '../providers/enrollment_provider.dart';

class EnrollmentViewScreen extends ConsumerStatefulWidget {
  final String? initialClassId;

  const EnrollmentViewScreen({
    super.key,
    this.initialClassId,
  });

  @override
  ConsumerState<EnrollmentViewScreen> createState() => _EnrollmentViewScreenState();
}

class _EnrollmentViewScreenState extends ConsumerState<EnrollmentViewScreen> {
  String? _selectedClassId;
  bool _filterExceptionsOnly = false;

  @override
  void initState() {
    super.initState();
    _selectedClassId = widget.initialClassId;
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final assignedClasses = ref.watch(assignedClassesListProvider);
    final allRosterStudents = ref.watch(rosterStudentsListProvider);
    final academicContext = ref.watch(activeAcademicContextProvider);

    final formMasterClasses = assignedClasses.where((c) => c.isFormMaster).toList();

    if (_selectedClassId == null || !formMasterClasses.any((c) => c.id == _selectedClassId)) {
      if (formMasterClasses.isNotEmpty) {
        _selectedClassId = formMasterClasses.first.id;
      }
    }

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
              l10n.subjectEnrollments,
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
                  : l10n.enrollmentMatrixSubtitle,
              style: context.appTextStyle(
                fontSize: 11,
                color: Colors.white.withValues(alpha: 0.8),
              ),
            ),
          ],
        ),
      ),
      body: formMasterClasses.isEmpty
          ? _buildNotFormMasterEmptyState(context)
          : _buildContent(
              context: context,
              formMasterClasses: formMasterClasses,
              allStudents: allRosterStudents,
              academicContext: academicContext,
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
                LucideIcons.shieldAlert,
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
              l10n.enrollmentEmptyBody,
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

  Widget _buildContent({
    required BuildContext context,
    required List<AssignedClass> formMasterClasses,
    required List<RosterStudent> allStudents,
    required dynamic academicContext,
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

    final classEnrollments = ref.watch(
      classEnrollmentsProvider(ClassTermParams(classId: selectedClass.id, termId: termId)),
    );

    final enrollmentsByStudent = <String, List<StudentEnrollmentRecord>>{};
    for (final e in classEnrollments) {
      enrollmentsByStudent.putIfAbsent(e.studentId, () => []).add(e);
    }

    final studentsWithExceptions = classStudents.where((s) {
      final list = enrollmentsByStudent[s.id] ?? [];
      return list.any((e) => e.isDropped);
    }).toList();

    final displayedStudents = _filterExceptionsOnly
        ? studentsWithExceptions
        : classStudents;

    return Column(
      children: [
        // Class Selector & Header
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
                      l10n.allStudentsDefaultDesc,
                      style: context.appTextStyle(
                        fontSize: 11,
                        color: Colors.white.withValues(alpha: 0.85),
                      ),
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),

        // Metrics Banner & Filter Toggle
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
          decoration: const BoxDecoration(
            color: AppTheme.cardSurface,
            border: Border(bottom: BorderSide(color: AppTheme.borderNeutral)),
          ),
          child: Row(
            children: [
              Expanded(
                child: Wrap(
                  spacing: 8,
                  runSpacing: 6,
                  children: [
                    _buildStatPill(
                      context,
                      l10n.enrolledSubjectsLabel,
                      '${classStudents.length}',
                      AppTheme.navyDeep,
                    ),
                    _buildStatPill(
                      context,
                      l10n.droppedExceptionsLabel,
                      '${studentsWithExceptions.length}',
                      studentsWithExceptions.isNotEmpty
                          ? AppTheme.crestGold
                          : AppTheme.successGreen,
                    ),
                  ],
                ),
              ),
              FilterChip(
                selected: _filterExceptionsOnly,
                onSelected: (selected) {
                  setState(() => _filterExceptionsOnly = selected);
                },
                avatar: Icon(
                  _filterExceptionsOnly ? LucideIcons.filterX : LucideIcons.filter,
                  size: 14,
                  color: _filterExceptionsOnly ? Colors.white : AppTheme.crestGold,
                ),
                label: Text(
                  l10n.exceptionsOnlyFilter(studentsWithExceptions.length),
                  style: context.appTextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.bold,
                    color: _filterExceptionsOnly ? Colors.white : AppTheme.navyDeep,
                  ),
                ),
                selectedColor: AppTheme.crestGold,
                backgroundColor: AppTheme.goldSurface,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
              ),
            ],
          ),
        ),

        // Students Enrollment List
        Expanded(
          child: displayedStudents.isEmpty
              ? Center(
                  child: Padding(
                    padding: const EdgeInsets.all(24.0),
                    child: Text(
                      _filterExceptionsOnly
                          ? l10n.noDroppedExceptionsInClass(selectedClass.name)
                          : l10n.noStudentsEnrolledInClass(selectedClass.name),
                      style: context.appTextStyle(
                        fontSize: 13,
                        color: AppTheme.textMuted,
                      ),
                      textAlign: TextAlign.center,
                    ),
                  ),
                )
              : ListView.separated(
                  padding: const EdgeInsets.all(16),
                  itemCount: displayedStudents.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 10),
                  itemBuilder: (context, index) {
                    final student = displayedStudents[index];
                    final enrollments = enrollmentsByStudent[student.id] ?? [];
                    final droppedList = enrollments.where((e) => e.isDropped).toList();
                    final hasDropped = droppedList.isNotEmpty;

                    return _buildStudentEnrollmentCard(
                      context: context,
                      student: student,
                      enrollments: enrollments,
                      droppedList: droppedList,
                      hasDropped: hasDropped,
                    );
                  },
                ),
        ),
      ],
    );
  }

  Widget _buildStatPill(BuildContext context, String label, String value, Color color) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: AppTheme.canvasNeutral,
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: AppTheme.borderNeutral),
      ),
      child: Row(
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
      ),
    );
  }

  Widget _buildStudentEnrollmentCard({
    required BuildContext context,
    required RosterStudent student,
    required List<StudentEnrollmentRecord> enrollments,
    required List<StudentEnrollmentRecord> droppedList,
    required bool hasDropped,
  }) {
    final l10n = context.l10n;
    final activeCount = enrollments.where((e) => e.isActive).length;

    return Container(
      decoration: BoxDecoration(
        color: AppTheme.cardSurface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: hasDropped
              ? AppTheme.crestGold.withValues(alpha: 0.5)
              : AppTheme.borderNeutral,
          width: hasDropped ? 1.5 : 1,
        ),
      ),
      child: Material(
        color: Colors.transparent,
        borderRadius: BorderRadius.circular(12),
        child: ExpansionTile(
          tilePadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 4),
          childrenPadding: const EdgeInsetsDirectional.fromSTEB(14, 0, 14, 14),
          leading: CircleAvatar(
            radius: 18,
            backgroundColor: hasDropped ? AppTheme.goldSurface : AppTheme.skySubtle,
            child: Text(
              student.fullName.isNotEmpty ? student.fullName[0].toUpperCase() : 'S',
              style: context.appTextStyle(
                fontWeight: FontWeight.bold,
                fontSize: 13,
                color: hasDropped ? AppTheme.crestGold : AppTheme.brandRoyalBlue,
              ),
            ),
          ),
          title: Row(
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
              if (hasDropped)
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                  decoration: BoxDecoration(
                    color: AppTheme.goldSurface,
                    borderRadius: BorderRadius.circular(4),
                    border: Border.all(color: AppTheme.crestGold),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(LucideIcons.triangleAlert, size: 10, color: AppTheme.crestGold),
                      const SizedBox(width: 3),
                      Text(
                        l10n.droppedExceptionsBadge(droppedList.length),
                        style: context.appTextStyle(
                          fontSize: 9,
                          fontWeight: FontWeight.bold,
                          color: AppTheme.crestGold,
                        ),
                      ),
                    ],
                  ),
                )
              else
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                  decoration: BoxDecoration(
                    color: AppTheme.successGreen.withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(4),
                  ),
                  child: Text(
                    l10n.allEnrolledDefault,
                    style: context.appTextStyle(
                      fontSize: 9,
                      fontWeight: FontWeight.w600,
                      color: AppTheme.successGreen,
                    ),
                  ),
                ),
            ],
          ),
          subtitle: Text(
            '${student.admissionNumber} • ${l10n.activeSubjectsCount(activeCount)}',
            style: context.appTextStyle(
              fontSize: 11,
              color: AppTheme.textMuted,
            ),
          ),
          children: [
            const Divider(height: 16),
            if (enrollments.isEmpty)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 8),
                child: Text(
                  l10n.noEnrollmentsCached,
                  style: context.appTextStyle(fontSize: 12, color: AppTheme.textMuted),
                ),
              ),
            if (hasDropped) ...[
              Align(
                alignment: AlignmentDirectional.centerStart,
                child: Text(
                  l10n.droppedSubjectExceptionsHeading(droppedList.length),
                  style: context.appTextStyle(
                    fontSize: 10,
                    fontWeight: FontWeight.bold,
                    color: AppTheme.errorRed,
                    letterSpacing: 0.5,
                  ),
                ),
              ),
              const SizedBox(height: 6),
              Wrap(
                spacing: 6,
                runSpacing: 6,
                children: droppedList.map((e) {
                  return Chip(
                    avatar: const Icon(LucideIcons.ban, size: 12, color: AppTheme.errorRed),
                    label: Text(
                      '${e.subjectCode} - ${e.subjectName} (${l10n.droppedSuffix})',
                      style: context.appTextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w600,
                        color: AppTheme.errorRed,
                        decoration: TextDecoration.lineThrough,
                      ),
                    ),
                    backgroundColor: AppTheme.errorRed.withValues(alpha: 0.1),
                    side: BorderSide(color: AppTheme.errorRed.withValues(alpha: 0.3)),
                    padding: const EdgeInsets.symmetric(horizontal: 4),
                    materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  );
                }).toList(),
              ),
              const SizedBox(height: 10),
            ],
            if (enrollments.isNotEmpty) ...[
              Align(
                alignment: AlignmentDirectional.centerStart,
                child: Text(
                  l10n.activeEnrolledSubjectsHeading(activeCount),
                  style: context.appTextStyle(
                    fontSize: 10,
                    fontWeight: FontWeight.bold,
                    color: AppTheme.navyDeep,
                    letterSpacing: 0.5,
                  ),
                ),
              ),
              const SizedBox(height: 6),
              Wrap(
                spacing: 6,
                runSpacing: 6,
                children: enrollments.where((e) => e.isActive).map((e) {
                  return Chip(
                    avatar: const Icon(LucideIcons.check, size: 12, color: AppTheme.brandRoyalBlue),
                    label: Text(
                      e.subjectCode.isNotEmpty ? e.subjectCode : e.subjectName,
                      style: context.appTextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w600,
                        color: AppTheme.navyDeep,
                      ),
                    ),
                    backgroundColor: AppTheme.canvasNeutral,
                    side: const BorderSide(color: AppTheme.borderNeutral),
                    padding: const EdgeInsets.symmetric(horizontal: 4),
                    materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  );
                }).toList(),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
