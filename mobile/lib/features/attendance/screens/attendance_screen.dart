import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:intl/intl.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import '../../../core/providers/connectivity_provider.dart';
import '../../../core/theme/app_theme.dart';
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
  late final String _formattedDate;

  @override
  void initState() {
    super.initState();
    final now = DateTime.now();
    _todayDate = DateFormat('yyyy-MM-dd').format(now);
    _formattedDate = DateFormat('EEEE, MMMM d, yyyy').format(now);
    _selectedClassId = widget.initialClassId;
  }

  @override
  Widget build(BuildContext context) {
    final connectivity = ref.watch(connectivityProvider);
    final assignedClasses = ref.watch(assignedClassesListProvider);
    final allRosterStudents = ref.watch(rosterStudentsListProvider);
    final academicContext = ref.watch(activeAcademicContextProvider);
    final attendanceState = ref.watch(attendanceNotifierProvider);
    final totalPendingCount = ref.watch(pendingAttendanceCountProvider);

    // Filter strictly to classes where the logged-in teacher is Form Master
    final formMasterClasses = assignedClasses.where((c) => c.isFormMaster).toList();

    // Default selected class if not set or invalid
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
              'Morning Register',
              style: GoogleFonts.plusJakartaSans(
                fontSize: 16,
                fontWeight: FontWeight.bold,
                color: Colors.white,
              ),
            ),
            Text(
              _formattedDate,
              style: GoogleFonts.plusJakartaSans(
                fontSize: 11,
                color: Colors.white.withValues(alpha: 0.8),
              ),
            ),
          ],
        ),
        actions: [
          // Live Network Status Indicator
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
                LucideIcons.userCheck,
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
              'You are not designated as a Form Master for any class in the active academic term. Daily attendance registers are exclusively managed by Form Masters.',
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

  Widget _buildRegisterContent({
    required BuildContext context,
    required List<AssignedClass> formMasterClasses,
    required List<RosterStudent> allStudents,
    required dynamic academicContext,
    required AttendanceState attendanceState,
    required int totalPendingCount,
    required bool isOnline,
  }) {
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

    return Column(
      children: [
        // Top Header: Class selector & Academic context banner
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

        // Controls Banner: Session status badge, Mark all present, Flush button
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
                  _buildSessionStatusBadge(classAttendanceRecords, classStudents.length),

                  // "Mark All Present" Button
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
                                  content: Text('All ${studentIds.length} students marked present locally.'),
                                  backgroundColor: AppTheme.brandRoyalBlue,
                                  duration: const Duration(seconds: 2),
                                ),
                              );
                            }
                          },
                    icon: Icon(LucideIcons.checkCheck, size: 14),
                    label: Text(
                      'Mark All Present',
                      style: GoogleFonts.plusJakartaSans(
                        fontSize: 11,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),

              // Queue Flush Action Card & Stats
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
                                      content: Text(
                                          '${result.syncedCount} attendance record(s) synced to Supabase.'),
                                      backgroundColor: AppTheme.successGreen,
                                    ),
                                  );
                                } else {
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    SnackBar(
                                      content: Text(result.errorMessage ??
                                          'Failed to sync attendance queue.'),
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
                            ? 'Syncing Queue...'
                            : !isOnline
                                ? 'Offline ($totalPendingCount pending)'
                                : totalPendingCount > 0
                                    ? 'Sync Pending Attendance ($totalPendingCount)'
                                    : 'All Records Synced',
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
              const SizedBox(height: 8),

              // Mini Summary Stats
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceAround,
                children: [
                  _buildStatPill('Total', classStudents.length.toString(), AppTheme.navyDeep),
                  _buildStatPill('Present', presentCount.toString(), AppTheme.successGreen),
                  _buildStatPill('Absent', absentCount.toString(), AppTheme.errorRed),
                  _buildStatPill('Unmarked', unmarkedCount.toString(), AppTheme.textMuted),
                ],
              ),
            ],
          ),
        ),

        // Student Roster Register List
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
                  separatorBuilder: (_, __) => const SizedBox(height: 8),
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

  Widget _buildSessionStatusBadge(List<AttendanceRecord> records, int totalStudents) {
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

  Widget _buildStatPill(String label, String value, Color color) {
    return Row(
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
    );
  }

  Widget _buildStudentAttendanceTile({
    required BuildContext context,
    required RosterStudent student,
    required AttendanceRecord? record,
    required String selectedClassId,
    required dynamic academicContext,
  }) {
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
          // Student Avatar Initials
          CircleAvatar(
            radius: 18,
            backgroundColor: isPresent
                ? AppTheme.successGreen.withValues(alpha: 0.15)
                : isAbsent
                    ? AppTheme.errorRed.withValues(alpha: 0.15)
                    : AppTheme.skySubtle,
            child: Text(
              student.fullName.isNotEmpty ? student.fullName[0].toUpperCase() : 'S',
              style: GoogleFonts.plusJakartaSans(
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

          // Student Info & Sync Status
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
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
                    // Record sync status icon badge
                    if (record != null) _buildRecordSyncIcon(record),
                  ],
                ),
                const SizedBox(height: 2),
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

          // Action Toggle Pill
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
                        ? 'Present'
                        : isAbsent
                            ? 'Absent'
                            : 'Mark',
                    style: GoogleFonts.plusJakartaSans(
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

  Widget _buildRecordSyncIcon(AttendanceRecord record) {
    if (record.isRejected) {
      return Tooltip(
        message: record.syncError ?? 'Rejected: Term is locked/published on server',
        child: const Icon(LucideIcons.ban, size: 13, color: AppTheme.errorRed),
      );
    }
    if (record.isFailed) {
      return Tooltip(
        message: record.syncError ?? 'Sync failed — tap to retry',
        child: Icon(LucideIcons.circleAlert, size: 13, color: AppTheme.errorRed),
      );
    }
    if (record.isPending) {
      return Tooltip(
        message: 'Saved locally — pending sync to server',
        child: Icon(LucideIcons.clock, size: 13, color: AppTheme.crestGold),
      );
    }
    return Tooltip(
      message: 'Synced with Supabase',
      child: Icon(LucideIcons.check, size: 13, color: AppTheme.successGreen),
    );
  }
}

