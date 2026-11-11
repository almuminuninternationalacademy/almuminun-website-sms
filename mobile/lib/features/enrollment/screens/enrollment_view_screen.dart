import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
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
    final assignedClasses = ref.watch(assignedClassesListProvider);
    final allRosterStudents = ref.watch(rosterStudentsListProvider);
    final academicContext = ref.watch(activeAcademicContextProvider);

    // Form Master classes only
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
              'Subject Enrollments',
              style: GoogleFonts.plusJakartaSans(
                fontSize: 16,
                fontWeight: FontWeight.bold,
                color: Colors.white,
              ),
            ),
            Text(
              academicContext != null
                  ? '${academicContext.sessionLabel} • ${academicContext.termName.toUpperCase()} TERM'
                  : 'Enrollment Matrix (Read-Only)',
              style: GoogleFonts.plusJakartaSans(
                fontSize: 11,
                color: Colors.white.withValues(alpha: 0.8),
              ),
            ),
          ],
        ),
      ),
      body: formMasterClasses.isEmpty
          ? _buildNotFormMasterEmptyState()
          : _buildContent(
              formMasterClasses: formMasterClasses,
              allStudents: allRosterStudents,
              academicContext: academicContext,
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
                LucideIcons.shieldAlert,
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
              'Subject enrollment registers are exclusively accessible to designated Form Masters for their assigned classes.',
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

  Widget _buildContent({
    required List<AssignedClass> formMasterClasses,
    required List<RosterStudent> allStudents,
    required dynamic academicContext,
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

    final classEnrollments = ref.watch(
      classEnrollmentsProvider(ClassTermParams(classId: selectedClass.id, termId: termId)),
    );

    // Group enrollments by studentId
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
                      'All students enrolled in section subjects by default',
                      style: GoogleFonts.plusJakartaSans(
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
          decoration: BoxDecoration(
            color: AppTheme.cardSurface,
            border: Border(bottom: BorderSide(color: AppTheme.borderNeutral)),
          ),
          child: Row(
            children: [
              Expanded(
                child: Row(
                  children: [
                    _buildStatPill('Enrolled', '${classStudents.length}', AppTheme.navyDeep),
                    const SizedBox(width: 8),
                    _buildStatPill(
                      'Exceptions',
                      '${studentsWithExceptions.length}',
                      studentsWithExceptions.isNotEmpty ? AppTheme.crestGold : AppTheme.successGreen,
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
                  'Exceptions Only',
                  style: GoogleFonts.plusJakartaSans(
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
                  child: Text(
                    _filterExceptionsOnly
                        ? 'No students have dropped subject exceptions in ${selectedClass.name}.'
                        : 'No students enrolled in ${selectedClass.name}.',
                    style: GoogleFonts.plusJakartaSans(
                      fontSize: 13,
                      color: AppTheme.textMuted,
                    ),
                  ),
                )
              : ListView.separated(
                  padding: const EdgeInsets.all(16),
                  itemCount: displayedStudents.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 10),
                  itemBuilder: (context, index) {
                    final student = displayedStudents[index];
                    final enrollments = enrollmentsByStudent[student.id] ?? [];
                    final droppedList = enrollments.where((e) => e.isDropped).toList();
                    final hasDropped = droppedList.isNotEmpty;

                    return _buildStudentEnrollmentCard(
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

  Widget _buildStatPill(String label, String value, Color color) {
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
            style: GoogleFonts.plusJakartaSans(
              fontSize: 11,
              color: AppTheme.textMuted,
            ),
          ),
          Text(
            value,
            style: GoogleFonts.plusJakartaSans(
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
    required RosterStudent student,
    required List<StudentEnrollmentRecord> enrollments,
    required List<StudentEnrollmentRecord> droppedList,
    required bool hasDropped,
  }) {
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
        childrenPadding: const EdgeInsets.fromLTRB(14, 0, 14, 14),
        leading: CircleAvatar(
          radius: 18,
          backgroundColor: hasDropped
              ? AppTheme.goldSurface
              : AppTheme.skySubtle,
          child: Text(
            student.fullName.isNotEmpty ? student.fullName[0].toUpperCase() : 'S',
            style: GoogleFonts.plusJakartaSans(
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
                style: GoogleFonts.plusJakartaSans(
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
                    Icon(LucideIcons.triangleAlert, size: 10, color: AppTheme.crestGold),
                    const SizedBox(width: 3),
                    Text(
                      '${droppedList.length} Dropped Exception',
                      style: GoogleFonts.plusJakartaSans(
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
                  'All Enrolled (Default)',
                  style: GoogleFonts.plusJakartaSans(
                    fontSize: 9,
                    fontWeight: FontWeight.w600,
                    color: AppTheme.successGreen,
                  ),
                ),
              ),
          ],
        ),
        subtitle: Text(
          '${student.admissionNumber} • $activeCount Active Subjects',
          style: GoogleFonts.plusJakartaSans(
            fontSize: 11,
            color: AppTheme.textMuted,
          ),
        ),
        children: [
          const Divider(height: 16),
          if (hasDropped) ...[
            Align(
              alignment: Alignment.centerLeft,
              child: Text(
                'DROPPED SUBJECT EXCEPTIONS:',
                style: GoogleFonts.plusJakartaSans(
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
                  avatar: Icon(LucideIcons.ban, size: 12, color: AppTheme.errorRed),
                  label: Text(
                    '${e.subjectCode} - ${e.subjectName} (Dropped)',
                    style: GoogleFonts.plusJakartaSans(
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
          Align(
            alignment: Alignment.centerLeft,
            child: Text(
              'ACTIVE ENROLLED SUBJECTS ($activeCount):',
              style: GoogleFonts.plusJakartaSans(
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
                avatar: Icon(LucideIcons.check, size: 12, color: AppTheme.brandRoyalBlue),
                label: Text(
                  e.subjectCode.isNotEmpty ? e.subjectCode : e.subjectName,
                  style: GoogleFonts.plusJakartaSans(
                    fontSize: 11,
                    fontWeight: FontWeight.w600,
                    color: AppTheme.navyDeep,
                  ),
                ),
                backgroundColor: AppTheme.canvasNeutral,
                side: BorderSide(color: AppTheme.borderNeutral),
                padding: const EdgeInsets.symmetric(horizontal: 4),
                materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
              );
            }).toList(),
          ),
        ],
      ),
    ),
  );
}
}
