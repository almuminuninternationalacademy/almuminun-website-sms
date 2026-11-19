// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class AppLocalizationsEn extends AppLocalizations {
  AppLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get appTitle => 'Al-Mu’minun Teacher';

  @override
  String get schoolName => 'Al-Mu’minun Academy';

  @override
  String get schoolArabicMarkaz => 'مركز المؤمنين';

  @override
  String get splashSubtitle => 'The Right Paths — Teacher Portal';

  @override
  String get loginSubtitle => 'Teacher & Academic Staff Portal';

  @override
  String get signIn => 'Sign In';

  @override
  String get loginDescription =>
      'Enter your registered institutional credentials to access attendance and scoresheets.';

  @override
  String get emailAddress => 'Email Address';

  @override
  String get emailHint => 'teacher@almuminun.sch.ng';

  @override
  String get emailRequired => 'Please enter your email address.';

  @override
  String get emailInvalid => 'Please enter a valid email format.';

  @override
  String get password => 'Password';

  @override
  String get passwordRequired => 'Please enter your password.';

  @override
  String get passwordMinLength => 'Password must be at least 6 characters.';

  @override
  String get authorizedPersonnelFooter =>
      'Authorized school personnel only (NDPA 2023 protected)';

  @override
  String get languageEnglish => 'EN';

  @override
  String get languageArabic => 'عربي';

  @override
  String get switchLanguageTooltip => 'Switch Language (English / العربية)';

  @override
  String get teacherWorkspace => 'Teacher Workspace';

  @override
  String get online => 'Online';

  @override
  String get offline => 'Offline';

  @override
  String get signOut => 'Sign Out';

  @override
  String get signOutConfirmTitle => 'Sign Out';

  @override
  String get signOutConfirmBody =>
      'Are you sure you want to sign out? Your offline data will be cleared from this device for security.';

  @override
  String get cancel => 'Cancel';

  @override
  String get defaultTeacherRole => 'Teacher';

  @override
  String sessionTermBanner(String sessionLabel, String termName) {
    return '$sessionLabel • $termName TERM';
  }

  @override
  String get sessionNotSynced => 'Session/Term not synced yet';

  @override
  String get cannotRefreshOffline =>
      'Cannot refresh: Device is currently offline.';

  @override
  String get metricClasses => 'Classes';

  @override
  String get metricStudents => 'Students';

  @override
  String get metricSubjects => 'Subjects';

  @override
  String get localHiveData => 'Local Hive Data';

  @override
  String get statusCached => 'Cached';

  @override
  String get statusEmpty => 'Empty';

  @override
  String get neverSynced => 'Never synced';

  @override
  String lastSynced(String timestamp) {
    return 'Last synced: $timestamp';
  }

  @override
  String get syncSuccessMessage => 'Institutional data synced successfully.';

  @override
  String get syncingFromServer => 'Syncing from Server...';

  @override
  String get offlineConnectToSync => 'Offline — Connect to Sync';

  @override
  String get syncNow => 'Sync Now';

  @override
  String get offlineNoCacheTitle => 'Offline with No Cached Data';

  @override
  String get offlineNoCacheBody =>
      'Your device is offline and has no cached rosters yet. Connect to the internet once and tap \"Sync Now\" to download your classes and students.';

  @override
  String get offlineWriteQueues => 'Offline Write Queues';

  @override
  String outstandingCount(int count) {
    return '$count Outstanding';
  }

  @override
  String get allSynced => 'All Synced';

  @override
  String get queueAttendance => 'Attendance';

  @override
  String get queueTermRemarks => 'Term Remarks';

  @override
  String get queueSubjectScores => 'Subject Scores';

  @override
  String pendingCountBadge(int count) {
    return '$count pending';
  }

  @override
  String failedCountBadge(int count) {
    return '$count failed';
  }

  @override
  String rejectedCountBadge(int count) {
    return '$count rejected';
  }

  @override
  String get syncedLabel => 'synced';

  @override
  String get terminalSyncRejectionBanner =>
      'Terminal Sync Rejection: Some records were rejected because the term was published/locked on the server. Contact the school office if any record needs correcting.';

  @override
  String globalSyncResult(int synced, int failed, int rejected) {
    return 'Global Sync: $synced synced, $failed failed, $rejected rejected.';
  }

  @override
  String get syncingAllQueues => 'Syncing All Queues...';

  @override
  String get offlineReconnectToFlush => 'Offline — Reconnect to Flush Queues';

  @override
  String get syncEverything => 'Sync Everything';

  @override
  String get assignedClasses => 'Assigned Classes';

  @override
  String get noClassesCached =>
      'No classes cached yet. Tap \"Sync Now\" to load your class roster.';

  @override
  String get noClassesCachedOffline =>
      'No classes cached yet. Connect to the internet and tap \"Sync Now\" to load your class roster.';

  @override
  String studentsEnrolledCount(int count) {
    return '$count students enrolled';
  }

  @override
  String get formMasterBadge => 'Form Master';

  @override
  String get ctaRegister => 'Register';

  @override
  String get ctaRemarks => 'Remarks';

  @override
  String get ctaEnrollments => 'Enrollments';

  @override
  String get subjectAssignments => 'Subject Assignments';

  @override
  String get noSubjectAssignmentsCached => 'No subject assignments cached yet.';

  @override
  String get statusSubmitted => 'Submitted';

  @override
  String get statusInProgress => 'In Progress';

  @override
  String get morningRegister => 'Morning Register';

  @override
  String get formMasterAccessRequired => 'Form Master Access Required';

  @override
  String get attendanceEmptyBody =>
      'You are not designated as a Form Master for any class in the active academic term. Daily attendance registers are exclusively managed by Form Masters.';

  @override
  String get returnToHome => 'Return to Home';

  @override
  String get classLabel => 'Class:';

  @override
  String get markAllPresent => 'Mark All Present';

  @override
  String get allStudentsMarkedPresent => 'All students marked present locally.';

  @override
  String get totalLabel => 'Total';

  @override
  String get presentLabel => 'Present';

  @override
  String get absentLabel => 'Absent';

  @override
  String get unmarkedLabel => 'Unmarked';

  @override
  String get notRecorded => 'Not Recorded';

  @override
  String pendingSyncCount(int count) {
    return 'Pending Sync ($count)';
  }

  @override
  String syncFailedCount(int count) {
    return 'Sync Failed ($count)';
  }

  @override
  String rejectedTermLockedCount(int count) {
    return 'Rejected (Term Locked) ($count)';
  }

  @override
  String get syncedToCloud => 'Synced to Cloud';

  @override
  String get syncingDots => 'Syncing...';

  @override
  String syncPendingAttendance(int count) {
    return 'Sync Pending Attendance ($count)';
  }

  @override
  String offlinePendingCount(int count) {
    return 'Offline ($count pending)';
  }

  @override
  String attendanceSyncResult(int synced, int total) {
    return 'Synced $synced/$total records.';
  }

  @override
  String attendanceSyncWithFailures(int synced, int total, int failed) {
    return 'Synced $synced/$total. $failed failed (saved locally for retry).';
  }

  @override
  String noStudentsEnrolledInClass(String className) {
    return 'No students enrolled in $className.';
  }

  @override
  String get statusUnmarked => 'Unmarked';

  @override
  String get statusPresent => 'Present';

  @override
  String get statusAbsent => 'Absent';

  @override
  String get statusPending => 'Pending';

  @override
  String get statusFailed => 'Failed';

  @override
  String get statusSynced => 'Synced';

  @override
  String get statusRejectedLocked => 'Rejected (Locked)';

  @override
  String get defaultRejectedTooltip =>
      'This term was published before your device could sync — contact the school office if this record needs correcting.';

  @override
  String get termLockedItemAttendance => 'attendance record';

  @override
  String get termLockedItemRemark => 'term remark';

  @override
  String get termLockedItemScore => 'score entry';

  @override
  String get termLockedItemSubmission => 'score submission';

  @override
  String termLockedBannerMessage(String item) {
    return 'This term was published before your device could sync — contact the school office if this $item needs correcting.';
  }

  @override
  String backoffRetryScheduled(int attempt) {
    return 'Automatic retry scheduled with backoff (attempt $attempt). Tap Sync to retry immediately.';
  }

  @override
  String get subjectEnrollments => 'Subject Enrollments';

  @override
  String get enrollmentMatrixSubtitle => 'Enrollment Matrix (Read-Only)';

  @override
  String get enrollmentEmptyBody =>
      'Subject enrollment registers are exclusively accessible to designated Form Masters for their assigned classes.';

  @override
  String get enrolledSubjectsLabel => 'Enrolled';

  @override
  String get droppedExceptionsLabel => 'Exceptions';

  @override
  String exceptionsOnlyFilter(int count) {
    return 'Exceptions Only';
  }

  @override
  String noDroppedExceptionsInClass(String className) {
    return 'No students have dropped subject exceptions in $className.';
  }

  @override
  String get allEnrolledDefault => 'All Enrolled (Default)';

  @override
  String droppedExceptionsBadge(int count) {
    return '$count Dropped Exception';
  }

  @override
  String activeSubjectsCount(int count) {
    return '$count active subjects';
  }

  @override
  String get noEnrollmentsCached =>
      'No enrollment data cached for this student yet. Sync while online to view subjects.';

  @override
  String activeEnrolledSubjectsHeading(int count) {
    return 'Active Enrolled Subjects ($count)';
  }

  @override
  String droppedSubjectExceptionsHeading(int count) {
    return 'DROPPED SUBJECT EXCEPTIONS:';
  }

  @override
  String get termRemarks => 'Term Remarks';

  @override
  String get formMasterComments => 'Form Master Comments';

  @override
  String get remarksEmptyBody =>
      'You are not designated as a Form Master for any class in the active academic term. Terminal remarks are exclusively managed by Form Masters.';

  @override
  String remarksSavedCount(int saved, int total) {
    return '$saved / $total Saved';
  }

  @override
  String syncPendingRemarks(int count) {
    return 'Sync Pending Remarks ($count)';
  }

  @override
  String remarksSyncResult(int synced, int total) {
    return 'Synced $synced/$total remarks.';
  }

  @override
  String remarksSyncWithFailures(int synced, int total, int failed) {
    return 'Synced $synced/$total. $failed failed (saved locally).';
  }

  @override
  String get statusNoRemark => 'No Remark';

  @override
  String get statusPendingSync => 'Pending Sync';

  @override
  String get statusSyncFailed => 'Sync Failed';

  @override
  String get quickSuggestion1 =>
      'Excellent academic performance and good conduct.';

  @override
  String get quickSuggestion2 => 'Very good effort, keep aiming higher.';

  @override
  String get quickSuggestion3 => 'Satisfactory progress, encourage more focus.';

  @override
  String get quickSuggestion4 => 'Needs improvement in core subjects.';

  @override
  String get remarkTextHint =>
      'Enter Form Master term remark for this student...';

  @override
  String get saveRemark => 'Save Remark';

  @override
  String remarkSavedLocally(String studentName) {
    return 'Remark saved locally for $studentName.';
  }

  @override
  String get scoresheetTitle => 'Scoresheet';

  @override
  String get scoresheetSubtitle => 'Continuous Assessment & Examination';

  @override
  String get noSubjectAssignmentsTitle => 'No Subject Assignments Found';

  @override
  String get noSubjectAssignmentsBody =>
      'You do not have any subject teaching assignments cached for the active academic term.';

  @override
  String get assignmentLabel => 'Subject:';

  @override
  String get submittedAndLocked => 'Submitted & Locked';

  @override
  String get submissionQueuedOffline => 'Submission Queued (Offline)';

  @override
  String get draftMode => 'Draft Mode';

  @override
  String completeProgress(int complete, int total) {
    return '$complete / $total Complete';
  }

  @override
  String syncPendingScores(int count) {
    return 'Sync Pending Scores ($count)';
  }

  @override
  String get submitFinalScores => 'Submit Final Scores';

  @override
  String scoresSyncResult(int synced, int total) {
    return 'Synced $synced/$total scores.';
  }

  @override
  String scoresSyncWithFailures(int synced, int total, int failed) {
    return 'Synced $synced/$total. $failed failed (retained locally).';
  }

  @override
  String get noEnrolledStudentsForSubject =>
      'No actively enrolled students found for this subject.';

  @override
  String get statusNoScore => 'No Score';

  @override
  String get ca1Label => 'CA1 (0–20)';

  @override
  String get ca2Label => 'CA2 (0–20)';

  @override
  String get examLabel => 'Exam (0–60)';

  @override
  String totalOutOf100(String total) {
    return 'Total: $total / 100';
  }

  @override
  String gradeLabel(String grade, String remark) {
    return 'Grade: $grade ($remark)';
  }

  @override
  String get incompleteScoresTitle => 'Incomplete Scoresheet';

  @override
  String get incompleteScoresBody =>
      'All actively enrolled students must have complete CA1 (0–20), CA2 (0–20), and Exam (0–60) scores before submission. The following students are incomplete:';

  @override
  String get ok => 'OK';

  @override
  String get confirmSubmissionTitle => 'Submit Scores?';

  @override
  String confirmSubmissionBody(String subjectName, String className) {
    return 'Once submitted, scores for $subjectName ($className) will be locked and cannot be edited without administrator approval.';
  }

  @override
  String get confirmSubmitAction => 'Submit & Lock';

  @override
  String get submissionQueuedOfflineMessage =>
      'Scores submission queued offline. Will submit automatically when reconnected.';

  @override
  String get submissionSuccessMessage =>
      'Scores successfully submitted! Assignment is now locked.';

  @override
  String get submittingScores => 'Submitting Scores...';

  @override
  String get selectFormClass => 'SELECT FORM CLASS';

  @override
  String get termContextActive => 'Term context active';

  @override
  String get markAction => 'Mark';

  @override
  String get syncingQueueDots => 'Syncing Queue...';

  @override
  String get allRecordsSynced => 'All Records Synced';

  @override
  String attendanceFlushSuccess(int count) {
    return '$count attendance record(s) synced to server.';
  }

  @override
  String get attendanceFlushFailed => 'Failed to sync attendance queue.';

  @override
  String get syncFailedRetryTooltip => 'Sync failed — tap Sync to retry';

  @override
  String get savedLocallyPendingTooltip =>
      'Saved locally — pending sync to server';

  @override
  String get syncedWithServerTooltip => 'Synced with server';

  @override
  String get allStudentsDefaultDesc =>
      'All students enrolled in section subjects by default';

  @override
  String get droppedSuffix => 'Dropped';

  @override
  String get syncingRemarksDots => 'Syncing Remarks...';

  @override
  String get allRemarksSynced => 'All Remarks Synced';

  @override
  String remarksFlushSuccess(int count) {
    return '$count remark(s) synced to server.';
  }

  @override
  String get remarksFlushFailed => 'Failed to sync remarks queue.';

  @override
  String get selectSubject => 'SELECT SUBJECT ASSIGNMENT';

  @override
  String get syncingScoresDots => 'Syncing Scores...';

  @override
  String get allScoresSynced => 'All Scores Synced';

  @override
  String scoresFlushSuccess(int count) {
    return '$count score(s) synced to server.';
  }

  @override
  String get scoresFlushFailed => 'Failed to sync scores queue.';

  @override
  String get draftModeEditable => 'Draft Mode (Editable)';

  @override
  String get scoresLockedBanner =>
      'Scores submitted and locked for report card generation.';

  @override
  String submitScoresCountIncomplete(int count) {
    return 'Submit Scores ($count Incomplete)';
  }

  @override
  String get submitScoresAction => 'Submit Scores';

  @override
  String incompleteStudentsCountHeader(int count) {
    return 'Incomplete students ($count):';
  }

  @override
  String andMoreCount(int count) {
    return 'and $count more...';
  }

  @override
  String get closeLabel => 'Close';

  @override
  String get confirmAndSubmit => 'Confirm & Submit';

  @override
  String get submissionFailedDefault => 'Submission failed.';

  @override
  String get ca1Short => 'CA1';

  @override
  String get ca2Short => 'CA2';

  @override
  String get examShort => 'Exam';

  @override
  String get maxLabel => 'Max';

  @override
  String get completeBadge => 'Complete';

  @override
  String get missingBadge => 'Incomplete';
}
