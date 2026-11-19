import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/intl.dart' as intl;

import 'app_localizations_ar.dart';
import 'app_localizations_en.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of AppLocalizations
/// returned by `AppLocalizations.of(context)`.
///
/// Applications need to include `AppLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'l10n/app_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: AppLocalizations.localizationsDelegates,
///   supportedLocales: AppLocalizations.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the AppLocalizations.supportedLocales
/// property.
abstract class AppLocalizations {
  AppLocalizations(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static AppLocalizations of(BuildContext context) {
    return Localizations.of<AppLocalizations>(context, AppLocalizations)!;
  }

  static const LocalizationsDelegate<AppLocalizations> delegate =
      _AppLocalizationsDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegate, GlobalCupertinoLocalizations.delegate,
  /// and GlobalWidgetsLocalizations.delegate.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates =
      <LocalizationsDelegate<dynamic>>[
        delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
      ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[
    Locale('ar'),
    Locale('en'),
  ];

  /// No description provided for @appTitle.
  ///
  /// In en, this message translates to:
  /// **'Al-Mu’minun Teacher'**
  String get appTitle;

  /// No description provided for @schoolName.
  ///
  /// In en, this message translates to:
  /// **'Al-Mu’minun Academy'**
  String get schoolName;

  /// No description provided for @schoolArabicMarkaz.
  ///
  /// In en, this message translates to:
  /// **'مركز المؤمنين'**
  String get schoolArabicMarkaz;

  /// No description provided for @splashSubtitle.
  ///
  /// In en, this message translates to:
  /// **'The Right Paths — Teacher Portal'**
  String get splashSubtitle;

  /// No description provided for @loginSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Teacher & Academic Staff Portal'**
  String get loginSubtitle;

  /// No description provided for @signIn.
  ///
  /// In en, this message translates to:
  /// **'Sign In'**
  String get signIn;

  /// No description provided for @loginDescription.
  ///
  /// In en, this message translates to:
  /// **'Enter your registered institutional credentials to access attendance and scoresheets.'**
  String get loginDescription;

  /// No description provided for @emailAddress.
  ///
  /// In en, this message translates to:
  /// **'Email Address'**
  String get emailAddress;

  /// No description provided for @emailHint.
  ///
  /// In en, this message translates to:
  /// **'teacher@almuminun.sch.ng'**
  String get emailHint;

  /// No description provided for @emailRequired.
  ///
  /// In en, this message translates to:
  /// **'Please enter your email address.'**
  String get emailRequired;

  /// No description provided for @emailInvalid.
  ///
  /// In en, this message translates to:
  /// **'Please enter a valid email format.'**
  String get emailInvalid;

  /// No description provided for @password.
  ///
  /// In en, this message translates to:
  /// **'Password'**
  String get password;

  /// No description provided for @passwordRequired.
  ///
  /// In en, this message translates to:
  /// **'Please enter your password.'**
  String get passwordRequired;

  /// No description provided for @passwordMinLength.
  ///
  /// In en, this message translates to:
  /// **'Password must be at least 6 characters.'**
  String get passwordMinLength;

  /// No description provided for @authorizedPersonnelFooter.
  ///
  /// In en, this message translates to:
  /// **'Authorized school personnel only (NDPA 2023 protected)'**
  String get authorizedPersonnelFooter;

  /// No description provided for @languageEnglish.
  ///
  /// In en, this message translates to:
  /// **'EN'**
  String get languageEnglish;

  /// No description provided for @languageArabic.
  ///
  /// In en, this message translates to:
  /// **'عربي'**
  String get languageArabic;

  /// No description provided for @switchLanguageTooltip.
  ///
  /// In en, this message translates to:
  /// **'Switch Language (English / العربية)'**
  String get switchLanguageTooltip;

  /// No description provided for @teacherWorkspace.
  ///
  /// In en, this message translates to:
  /// **'Teacher Workspace'**
  String get teacherWorkspace;

  /// No description provided for @online.
  ///
  /// In en, this message translates to:
  /// **'Online'**
  String get online;

  /// No description provided for @offline.
  ///
  /// In en, this message translates to:
  /// **'Offline'**
  String get offline;

  /// No description provided for @signOut.
  ///
  /// In en, this message translates to:
  /// **'Sign Out'**
  String get signOut;

  /// No description provided for @signOutConfirmTitle.
  ///
  /// In en, this message translates to:
  /// **'Sign Out'**
  String get signOutConfirmTitle;

  /// No description provided for @signOutConfirmBody.
  ///
  /// In en, this message translates to:
  /// **'Are you sure you want to sign out? Your offline data will be cleared from this device for security.'**
  String get signOutConfirmBody;

  /// No description provided for @cancel.
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get cancel;

  /// No description provided for @defaultTeacherRole.
  ///
  /// In en, this message translates to:
  /// **'Teacher'**
  String get defaultTeacherRole;

  /// No description provided for @sessionTermBanner.
  ///
  /// In en, this message translates to:
  /// **'{sessionLabel} • {termName} TERM'**
  String sessionTermBanner(String sessionLabel, String termName);

  /// No description provided for @sessionNotSynced.
  ///
  /// In en, this message translates to:
  /// **'Session/Term not synced yet'**
  String get sessionNotSynced;

  /// No description provided for @cannotRefreshOffline.
  ///
  /// In en, this message translates to:
  /// **'Cannot refresh: Device is currently offline.'**
  String get cannotRefreshOffline;

  /// No description provided for @metricClasses.
  ///
  /// In en, this message translates to:
  /// **'Classes'**
  String get metricClasses;

  /// No description provided for @metricStudents.
  ///
  /// In en, this message translates to:
  /// **'Students'**
  String get metricStudents;

  /// No description provided for @metricSubjects.
  ///
  /// In en, this message translates to:
  /// **'Subjects'**
  String get metricSubjects;

  /// No description provided for @localHiveData.
  ///
  /// In en, this message translates to:
  /// **'Local Hive Data'**
  String get localHiveData;

  /// No description provided for @statusCached.
  ///
  /// In en, this message translates to:
  /// **'Cached'**
  String get statusCached;

  /// No description provided for @statusEmpty.
  ///
  /// In en, this message translates to:
  /// **'Empty'**
  String get statusEmpty;

  /// No description provided for @neverSynced.
  ///
  /// In en, this message translates to:
  /// **'Never synced'**
  String get neverSynced;

  /// No description provided for @lastSynced.
  ///
  /// In en, this message translates to:
  /// **'Last synced: {timestamp}'**
  String lastSynced(String timestamp);

  /// No description provided for @syncSuccessMessage.
  ///
  /// In en, this message translates to:
  /// **'Institutional data synced successfully.'**
  String get syncSuccessMessage;

  /// No description provided for @syncingFromServer.
  ///
  /// In en, this message translates to:
  /// **'Syncing from Server...'**
  String get syncingFromServer;

  /// No description provided for @offlineConnectToSync.
  ///
  /// In en, this message translates to:
  /// **'Offline — Connect to Sync'**
  String get offlineConnectToSync;

  /// No description provided for @syncNow.
  ///
  /// In en, this message translates to:
  /// **'Sync Now'**
  String get syncNow;

  /// No description provided for @offlineNoCacheTitle.
  ///
  /// In en, this message translates to:
  /// **'Offline with No Cached Data'**
  String get offlineNoCacheTitle;

  /// No description provided for @offlineNoCacheBody.
  ///
  /// In en, this message translates to:
  /// **'Your device is offline and has no cached rosters yet. Connect to the internet once and tap \"Sync Now\" to download your classes and students.'**
  String get offlineNoCacheBody;

  /// No description provided for @offlineWriteQueues.
  ///
  /// In en, this message translates to:
  /// **'Offline Write Queues'**
  String get offlineWriteQueues;

  /// No description provided for @outstandingCount.
  ///
  /// In en, this message translates to:
  /// **'{count} Outstanding'**
  String outstandingCount(int count);

  /// No description provided for @allSynced.
  ///
  /// In en, this message translates to:
  /// **'All Synced'**
  String get allSynced;

  /// No description provided for @queueAttendance.
  ///
  /// In en, this message translates to:
  /// **'Attendance'**
  String get queueAttendance;

  /// No description provided for @queueTermRemarks.
  ///
  /// In en, this message translates to:
  /// **'Term Remarks'**
  String get queueTermRemarks;

  /// No description provided for @queueSubjectScores.
  ///
  /// In en, this message translates to:
  /// **'Subject Scores'**
  String get queueSubjectScores;

  /// No description provided for @pendingCountBadge.
  ///
  /// In en, this message translates to:
  /// **'{count} pending'**
  String pendingCountBadge(int count);

  /// No description provided for @failedCountBadge.
  ///
  /// In en, this message translates to:
  /// **'{count} failed'**
  String failedCountBadge(int count);

  /// No description provided for @rejectedCountBadge.
  ///
  /// In en, this message translates to:
  /// **'{count} rejected'**
  String rejectedCountBadge(int count);

  /// No description provided for @syncedLabel.
  ///
  /// In en, this message translates to:
  /// **'synced'**
  String get syncedLabel;

  /// No description provided for @terminalSyncRejectionBanner.
  ///
  /// In en, this message translates to:
  /// **'Terminal Sync Rejection: Some records were rejected because the term was published/locked on the server. Contact the school office if any record needs correcting.'**
  String get terminalSyncRejectionBanner;

  /// No description provided for @globalSyncResult.
  ///
  /// In en, this message translates to:
  /// **'Global Sync: {synced} synced, {failed} failed, {rejected} rejected.'**
  String globalSyncResult(int synced, int failed, int rejected);

  /// No description provided for @syncingAllQueues.
  ///
  /// In en, this message translates to:
  /// **'Syncing All Queues...'**
  String get syncingAllQueues;

  /// No description provided for @offlineReconnectToFlush.
  ///
  /// In en, this message translates to:
  /// **'Offline — Reconnect to Flush Queues'**
  String get offlineReconnectToFlush;

  /// No description provided for @syncEverything.
  ///
  /// In en, this message translates to:
  /// **'Sync Everything'**
  String get syncEverything;

  /// No description provided for @assignedClasses.
  ///
  /// In en, this message translates to:
  /// **'Assigned Classes'**
  String get assignedClasses;

  /// No description provided for @noClassesCached.
  ///
  /// In en, this message translates to:
  /// **'No classes cached yet. Tap \"Sync Now\" to load your class roster.'**
  String get noClassesCached;

  /// No description provided for @noClassesCachedOffline.
  ///
  /// In en, this message translates to:
  /// **'No classes cached yet. Connect to the internet and tap \"Sync Now\" to load your class roster.'**
  String get noClassesCachedOffline;

  /// No description provided for @studentsEnrolledCount.
  ///
  /// In en, this message translates to:
  /// **'{count} students enrolled'**
  String studentsEnrolledCount(int count);

  /// No description provided for @formMasterBadge.
  ///
  /// In en, this message translates to:
  /// **'Form Master'**
  String get formMasterBadge;

  /// No description provided for @ctaRegister.
  ///
  /// In en, this message translates to:
  /// **'Register'**
  String get ctaRegister;

  /// No description provided for @ctaRemarks.
  ///
  /// In en, this message translates to:
  /// **'Remarks'**
  String get ctaRemarks;

  /// No description provided for @ctaEnrollments.
  ///
  /// In en, this message translates to:
  /// **'Enrollments'**
  String get ctaEnrollments;

  /// No description provided for @subjectAssignments.
  ///
  /// In en, this message translates to:
  /// **'Subject Assignments'**
  String get subjectAssignments;

  /// No description provided for @noSubjectAssignmentsCached.
  ///
  /// In en, this message translates to:
  /// **'No subject assignments cached yet.'**
  String get noSubjectAssignmentsCached;

  /// No description provided for @statusSubmitted.
  ///
  /// In en, this message translates to:
  /// **'Submitted'**
  String get statusSubmitted;

  /// No description provided for @statusInProgress.
  ///
  /// In en, this message translates to:
  /// **'In Progress'**
  String get statusInProgress;

  /// No description provided for @morningRegister.
  ///
  /// In en, this message translates to:
  /// **'Morning Register'**
  String get morningRegister;

  /// No description provided for @formMasterAccessRequired.
  ///
  /// In en, this message translates to:
  /// **'Form Master Access Required'**
  String get formMasterAccessRequired;

  /// No description provided for @attendanceEmptyBody.
  ///
  /// In en, this message translates to:
  /// **'You are not designated as a Form Master for any class in the active academic term. Daily attendance registers are exclusively managed by Form Masters.'**
  String get attendanceEmptyBody;

  /// No description provided for @returnToHome.
  ///
  /// In en, this message translates to:
  /// **'Return to Home'**
  String get returnToHome;

  /// No description provided for @classLabel.
  ///
  /// In en, this message translates to:
  /// **'Class:'**
  String get classLabel;

  /// No description provided for @markAllPresent.
  ///
  /// In en, this message translates to:
  /// **'Mark All Present'**
  String get markAllPresent;

  /// No description provided for @allStudentsMarkedPresent.
  ///
  /// In en, this message translates to:
  /// **'All students marked present locally.'**
  String get allStudentsMarkedPresent;

  /// No description provided for @totalLabel.
  ///
  /// In en, this message translates to:
  /// **'Total'**
  String get totalLabel;

  /// No description provided for @presentLabel.
  ///
  /// In en, this message translates to:
  /// **'Present'**
  String get presentLabel;

  /// No description provided for @absentLabel.
  ///
  /// In en, this message translates to:
  /// **'Absent'**
  String get absentLabel;

  /// No description provided for @unmarkedLabel.
  ///
  /// In en, this message translates to:
  /// **'Unmarked'**
  String get unmarkedLabel;

  /// No description provided for @notRecorded.
  ///
  /// In en, this message translates to:
  /// **'Not Recorded'**
  String get notRecorded;

  /// No description provided for @pendingSyncCount.
  ///
  /// In en, this message translates to:
  /// **'Pending Sync ({count})'**
  String pendingSyncCount(int count);

  /// No description provided for @syncFailedCount.
  ///
  /// In en, this message translates to:
  /// **'Sync Failed ({count})'**
  String syncFailedCount(int count);

  /// No description provided for @rejectedTermLockedCount.
  ///
  /// In en, this message translates to:
  /// **'Rejected (Term Locked) ({count})'**
  String rejectedTermLockedCount(int count);

  /// No description provided for @syncedToCloud.
  ///
  /// In en, this message translates to:
  /// **'Synced to Cloud'**
  String get syncedToCloud;

  /// No description provided for @syncingDots.
  ///
  /// In en, this message translates to:
  /// **'Syncing...'**
  String get syncingDots;

  /// No description provided for @syncPendingAttendance.
  ///
  /// In en, this message translates to:
  /// **'Sync Pending Attendance ({count})'**
  String syncPendingAttendance(int count);

  /// No description provided for @offlinePendingCount.
  ///
  /// In en, this message translates to:
  /// **'Offline ({count} pending)'**
  String offlinePendingCount(int count);

  /// No description provided for @attendanceSyncResult.
  ///
  /// In en, this message translates to:
  /// **'Synced {synced}/{total} records.'**
  String attendanceSyncResult(int synced, int total);

  /// No description provided for @attendanceSyncWithFailures.
  ///
  /// In en, this message translates to:
  /// **'Synced {synced}/{total}. {failed} failed (saved locally for retry).'**
  String attendanceSyncWithFailures(int synced, int total, int failed);

  /// No description provided for @noStudentsEnrolledInClass.
  ///
  /// In en, this message translates to:
  /// **'No students enrolled in {className}.'**
  String noStudentsEnrolledInClass(String className);

  /// No description provided for @statusUnmarked.
  ///
  /// In en, this message translates to:
  /// **'Unmarked'**
  String get statusUnmarked;

  /// No description provided for @statusPresent.
  ///
  /// In en, this message translates to:
  /// **'Present'**
  String get statusPresent;

  /// No description provided for @statusAbsent.
  ///
  /// In en, this message translates to:
  /// **'Absent'**
  String get statusAbsent;

  /// No description provided for @statusPending.
  ///
  /// In en, this message translates to:
  /// **'Pending'**
  String get statusPending;

  /// No description provided for @statusFailed.
  ///
  /// In en, this message translates to:
  /// **'Failed'**
  String get statusFailed;

  /// No description provided for @statusSynced.
  ///
  /// In en, this message translates to:
  /// **'Synced'**
  String get statusSynced;

  /// No description provided for @statusRejectedLocked.
  ///
  /// In en, this message translates to:
  /// **'Rejected (Locked)'**
  String get statusRejectedLocked;

  /// No description provided for @defaultRejectedTooltip.
  ///
  /// In en, this message translates to:
  /// **'This term was published before your device could sync — contact the school office if this record needs correcting.'**
  String get defaultRejectedTooltip;

  /// No description provided for @termLockedItemAttendance.
  ///
  /// In en, this message translates to:
  /// **'attendance record'**
  String get termLockedItemAttendance;

  /// No description provided for @termLockedItemRemark.
  ///
  /// In en, this message translates to:
  /// **'term remark'**
  String get termLockedItemRemark;

  /// No description provided for @termLockedItemScore.
  ///
  /// In en, this message translates to:
  /// **'score entry'**
  String get termLockedItemScore;

  /// No description provided for @termLockedItemSubmission.
  ///
  /// In en, this message translates to:
  /// **'score submission'**
  String get termLockedItemSubmission;

  /// No description provided for @termLockedBannerMessage.
  ///
  /// In en, this message translates to:
  /// **'This term was published before your device could sync — contact the school office if this {item} needs correcting.'**
  String termLockedBannerMessage(String item);

  /// No description provided for @backoffRetryScheduled.
  ///
  /// In en, this message translates to:
  /// **'Automatic retry scheduled with backoff (attempt {attempt}). Tap Sync to retry immediately.'**
  String backoffRetryScheduled(int attempt);

  /// No description provided for @subjectEnrollments.
  ///
  /// In en, this message translates to:
  /// **'Subject Enrollments'**
  String get subjectEnrollments;

  /// No description provided for @enrollmentMatrixSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Enrollment Matrix (Read-Only)'**
  String get enrollmentMatrixSubtitle;

  /// No description provided for @enrollmentEmptyBody.
  ///
  /// In en, this message translates to:
  /// **'Subject enrollment registers are exclusively accessible to designated Form Masters for their assigned classes.'**
  String get enrollmentEmptyBody;

  /// No description provided for @enrolledSubjectsLabel.
  ///
  /// In en, this message translates to:
  /// **'Enrolled'**
  String get enrolledSubjectsLabel;

  /// No description provided for @droppedExceptionsLabel.
  ///
  /// In en, this message translates to:
  /// **'Exceptions'**
  String get droppedExceptionsLabel;

  /// No description provided for @exceptionsOnlyFilter.
  ///
  /// In en, this message translates to:
  /// **'Exceptions Only'**
  String exceptionsOnlyFilter(int count);

  /// No description provided for @noDroppedExceptionsInClass.
  ///
  /// In en, this message translates to:
  /// **'No students have dropped subject exceptions in {className}.'**
  String noDroppedExceptionsInClass(String className);

  /// No description provided for @allEnrolledDefault.
  ///
  /// In en, this message translates to:
  /// **'All Enrolled (Default)'**
  String get allEnrolledDefault;

  /// No description provided for @droppedExceptionsBadge.
  ///
  /// In en, this message translates to:
  /// **'{count} Dropped Exception'**
  String droppedExceptionsBadge(int count);

  /// No description provided for @activeSubjectsCount.
  ///
  /// In en, this message translates to:
  /// **'{count} active subjects'**
  String activeSubjectsCount(int count);

  /// No description provided for @noEnrollmentsCached.
  ///
  /// In en, this message translates to:
  /// **'No enrollment data cached for this student yet. Sync while online to view subjects.'**
  String get noEnrollmentsCached;

  /// No description provided for @activeEnrolledSubjectsHeading.
  ///
  /// In en, this message translates to:
  /// **'Active Enrolled Subjects ({count})'**
  String activeEnrolledSubjectsHeading(int count);

  /// No description provided for @droppedSubjectExceptionsHeading.
  ///
  /// In en, this message translates to:
  /// **'DROPPED SUBJECT EXCEPTIONS:'**
  String droppedSubjectExceptionsHeading(int count);

  /// No description provided for @termRemarks.
  ///
  /// In en, this message translates to:
  /// **'Term Remarks'**
  String get termRemarks;

  /// No description provided for @formMasterComments.
  ///
  /// In en, this message translates to:
  /// **'Form Master Comments'**
  String get formMasterComments;

  /// No description provided for @remarksEmptyBody.
  ///
  /// In en, this message translates to:
  /// **'You are not designated as a Form Master for any class in the active academic term. Terminal remarks are exclusively managed by Form Masters.'**
  String get remarksEmptyBody;

  /// No description provided for @remarksSavedCount.
  ///
  /// In en, this message translates to:
  /// **'{saved} / {total} Saved'**
  String remarksSavedCount(int saved, int total);

  /// No description provided for @syncPendingRemarks.
  ///
  /// In en, this message translates to:
  /// **'Sync Pending Remarks ({count})'**
  String syncPendingRemarks(int count);

  /// No description provided for @remarksSyncResult.
  ///
  /// In en, this message translates to:
  /// **'Synced {synced}/{total} remarks.'**
  String remarksSyncResult(int synced, int total);

  /// No description provided for @remarksSyncWithFailures.
  ///
  /// In en, this message translates to:
  /// **'Synced {synced}/{total}. {failed} failed (saved locally).'**
  String remarksSyncWithFailures(int synced, int total, int failed);

  /// No description provided for @statusNoRemark.
  ///
  /// In en, this message translates to:
  /// **'No Remark'**
  String get statusNoRemark;

  /// No description provided for @statusPendingSync.
  ///
  /// In en, this message translates to:
  /// **'Pending Sync'**
  String get statusPendingSync;

  /// No description provided for @statusSyncFailed.
  ///
  /// In en, this message translates to:
  /// **'Sync Failed'**
  String get statusSyncFailed;

  /// No description provided for @quickSuggestion1.
  ///
  /// In en, this message translates to:
  /// **'Excellent academic performance and good conduct.'**
  String get quickSuggestion1;

  /// No description provided for @quickSuggestion2.
  ///
  /// In en, this message translates to:
  /// **'Very good effort, keep aiming higher.'**
  String get quickSuggestion2;

  /// No description provided for @quickSuggestion3.
  ///
  /// In en, this message translates to:
  /// **'Satisfactory progress, encourage more focus.'**
  String get quickSuggestion3;

  /// No description provided for @quickSuggestion4.
  ///
  /// In en, this message translates to:
  /// **'Needs improvement in core subjects.'**
  String get quickSuggestion4;

  /// No description provided for @remarkTextHint.
  ///
  /// In en, this message translates to:
  /// **'Enter Form Master term remark for this student...'**
  String get remarkTextHint;

  /// No description provided for @saveRemark.
  ///
  /// In en, this message translates to:
  /// **'Save Remark'**
  String get saveRemark;

  /// No description provided for @remarkSavedLocally.
  ///
  /// In en, this message translates to:
  /// **'Remark saved locally for {studentName}.'**
  String remarkSavedLocally(String studentName);

  /// No description provided for @scoresheetTitle.
  ///
  /// In en, this message translates to:
  /// **'Scoresheet'**
  String get scoresheetTitle;

  /// No description provided for @scoresheetSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Continuous Assessment & Examination'**
  String get scoresheetSubtitle;

  /// No description provided for @noSubjectAssignmentsTitle.
  ///
  /// In en, this message translates to:
  /// **'No Subject Assignments Found'**
  String get noSubjectAssignmentsTitle;

  /// No description provided for @noSubjectAssignmentsBody.
  ///
  /// In en, this message translates to:
  /// **'You do not have any subject teaching assignments cached for the active academic term.'**
  String get noSubjectAssignmentsBody;

  /// No description provided for @assignmentLabel.
  ///
  /// In en, this message translates to:
  /// **'Subject:'**
  String get assignmentLabel;

  /// No description provided for @submittedAndLocked.
  ///
  /// In en, this message translates to:
  /// **'Submitted & Locked'**
  String get submittedAndLocked;

  /// No description provided for @submissionQueuedOffline.
  ///
  /// In en, this message translates to:
  /// **'Submission Queued (Offline)'**
  String get submissionQueuedOffline;

  /// No description provided for @draftMode.
  ///
  /// In en, this message translates to:
  /// **'Draft Mode'**
  String get draftMode;

  /// No description provided for @completeProgress.
  ///
  /// In en, this message translates to:
  /// **'{complete} / {total} Complete'**
  String completeProgress(int complete, int total);

  /// No description provided for @syncPendingScores.
  ///
  /// In en, this message translates to:
  /// **'Sync Pending Scores ({count})'**
  String syncPendingScores(int count);

  /// No description provided for @submitFinalScores.
  ///
  /// In en, this message translates to:
  /// **'Submit Final Scores'**
  String get submitFinalScores;

  /// No description provided for @scoresSyncResult.
  ///
  /// In en, this message translates to:
  /// **'Synced {synced}/{total} scores.'**
  String scoresSyncResult(int synced, int total);

  /// No description provided for @scoresSyncWithFailures.
  ///
  /// In en, this message translates to:
  /// **'Synced {synced}/{total}. {failed} failed (retained locally).'**
  String scoresSyncWithFailures(int synced, int total, int failed);

  /// No description provided for @noEnrolledStudentsForSubject.
  ///
  /// In en, this message translates to:
  /// **'No actively enrolled students found for this subject.'**
  String get noEnrolledStudentsForSubject;

  /// No description provided for @statusNoScore.
  ///
  /// In en, this message translates to:
  /// **'No Score'**
  String get statusNoScore;

  /// No description provided for @ca1Label.
  ///
  /// In en, this message translates to:
  /// **'CA1 (0–20)'**
  String get ca1Label;

  /// No description provided for @ca2Label.
  ///
  /// In en, this message translates to:
  /// **'CA2 (0–20)'**
  String get ca2Label;

  /// No description provided for @examLabel.
  ///
  /// In en, this message translates to:
  /// **'Exam (0–60)'**
  String get examLabel;

  /// No description provided for @totalOutOf100.
  ///
  /// In en, this message translates to:
  /// **'Total: {total} / 100'**
  String totalOutOf100(String total);

  /// No description provided for @gradeLabel.
  ///
  /// In en, this message translates to:
  /// **'Grade: {grade} ({remark})'**
  String gradeLabel(String grade, String remark);

  /// No description provided for @incompleteScoresTitle.
  ///
  /// In en, this message translates to:
  /// **'Incomplete Scoresheet'**
  String get incompleteScoresTitle;

  /// No description provided for @incompleteScoresBody.
  ///
  /// In en, this message translates to:
  /// **'All actively enrolled students must have complete CA1 (0–20), CA2 (0–20), and Exam (0–60) scores before submission. The following students are incomplete:'**
  String get incompleteScoresBody;

  /// No description provided for @ok.
  ///
  /// In en, this message translates to:
  /// **'OK'**
  String get ok;

  /// No description provided for @confirmSubmissionTitle.
  ///
  /// In en, this message translates to:
  /// **'Submit Scores?'**
  String get confirmSubmissionTitle;

  /// No description provided for @confirmSubmissionBody.
  ///
  /// In en, this message translates to:
  /// **'Once submitted, scores for {subjectName} ({className}) will be locked and cannot be edited without administrator approval.'**
  String confirmSubmissionBody(String subjectName, String className);

  /// No description provided for @confirmSubmitAction.
  ///
  /// In en, this message translates to:
  /// **'Submit & Lock'**
  String get confirmSubmitAction;

  /// No description provided for @submissionQueuedOfflineMessage.
  ///
  /// In en, this message translates to:
  /// **'Scores submission queued offline. Will submit automatically when reconnected.'**
  String get submissionQueuedOfflineMessage;

  /// No description provided for @submissionSuccessMessage.
  ///
  /// In en, this message translates to:
  /// **'Scores successfully submitted! Assignment is now locked.'**
  String get submissionSuccessMessage;

  /// No description provided for @submittingScores.
  ///
  /// In en, this message translates to:
  /// **'Submitting Scores...'**
  String get submittingScores;

  /// No description provided for @selectFormClass.
  ///
  /// In en, this message translates to:
  /// **'SELECT FORM CLASS'**
  String get selectFormClass;

  /// No description provided for @termContextActive.
  ///
  /// In en, this message translates to:
  /// **'Term context active'**
  String get termContextActive;

  /// No description provided for @markAction.
  ///
  /// In en, this message translates to:
  /// **'Mark'**
  String get markAction;

  /// No description provided for @syncingQueueDots.
  ///
  /// In en, this message translates to:
  /// **'Syncing Queue...'**
  String get syncingQueueDots;

  /// No description provided for @allRecordsSynced.
  ///
  /// In en, this message translates to:
  /// **'All Records Synced'**
  String get allRecordsSynced;

  /// No description provided for @attendanceFlushSuccess.
  ///
  /// In en, this message translates to:
  /// **'{count} attendance record(s) synced to server.'**
  String attendanceFlushSuccess(int count);

  /// No description provided for @attendanceFlushFailed.
  ///
  /// In en, this message translates to:
  /// **'Failed to sync attendance queue.'**
  String get attendanceFlushFailed;

  /// No description provided for @syncFailedRetryTooltip.
  ///
  /// In en, this message translates to:
  /// **'Sync failed — tap Sync to retry'**
  String get syncFailedRetryTooltip;

  /// No description provided for @savedLocallyPendingTooltip.
  ///
  /// In en, this message translates to:
  /// **'Saved locally — pending sync to server'**
  String get savedLocallyPendingTooltip;

  /// No description provided for @syncedWithServerTooltip.
  ///
  /// In en, this message translates to:
  /// **'Synced with server'**
  String get syncedWithServerTooltip;

  /// No description provided for @allStudentsDefaultDesc.
  ///
  /// In en, this message translates to:
  /// **'All students enrolled in section subjects by default'**
  String get allStudentsDefaultDesc;

  /// No description provided for @droppedSuffix.
  ///
  /// In en, this message translates to:
  /// **'Dropped'**
  String get droppedSuffix;

  /// No description provided for @syncingRemarksDots.
  ///
  /// In en, this message translates to:
  /// **'Syncing Remarks...'**
  String get syncingRemarksDots;

  /// No description provided for @allRemarksSynced.
  ///
  /// In en, this message translates to:
  /// **'All Remarks Synced'**
  String get allRemarksSynced;

  /// No description provided for @remarksFlushSuccess.
  ///
  /// In en, this message translates to:
  /// **'{count} remark(s) synced to server.'**
  String remarksFlushSuccess(int count);

  /// No description provided for @remarksFlushFailed.
  ///
  /// In en, this message translates to:
  /// **'Failed to sync remarks queue.'**
  String get remarksFlushFailed;

  /// No description provided for @selectSubject.
  ///
  /// In en, this message translates to:
  /// **'SELECT SUBJECT ASSIGNMENT'**
  String get selectSubject;

  /// No description provided for @syncingScoresDots.
  ///
  /// In en, this message translates to:
  /// **'Syncing Scores...'**
  String get syncingScoresDots;

  /// No description provided for @allScoresSynced.
  ///
  /// In en, this message translates to:
  /// **'All Scores Synced'**
  String get allScoresSynced;

  /// No description provided for @scoresFlushSuccess.
  ///
  /// In en, this message translates to:
  /// **'{count} score(s) synced to server.'**
  String scoresFlushSuccess(int count);

  /// No description provided for @scoresFlushFailed.
  ///
  /// In en, this message translates to:
  /// **'Failed to sync scores queue.'**
  String get scoresFlushFailed;

  /// No description provided for @draftModeEditable.
  ///
  /// In en, this message translates to:
  /// **'Draft Mode (Editable)'**
  String get draftModeEditable;

  /// No description provided for @scoresLockedBanner.
  ///
  /// In en, this message translates to:
  /// **'Scores submitted and locked for report card generation.'**
  String get scoresLockedBanner;

  /// No description provided for @submitScoresCountIncomplete.
  ///
  /// In en, this message translates to:
  /// **'Submit Scores ({count} Incomplete)'**
  String submitScoresCountIncomplete(int count);

  /// No description provided for @submitScoresAction.
  ///
  /// In en, this message translates to:
  /// **'Submit Scores'**
  String get submitScoresAction;

  /// No description provided for @incompleteStudentsCountHeader.
  ///
  /// In en, this message translates to:
  /// **'Incomplete students ({count}):'**
  String incompleteStudentsCountHeader(int count);

  /// No description provided for @andMoreCount.
  ///
  /// In en, this message translates to:
  /// **'and {count} more...'**
  String andMoreCount(int count);

  /// No description provided for @closeLabel.
  ///
  /// In en, this message translates to:
  /// **'Close'**
  String get closeLabel;

  /// No description provided for @confirmAndSubmit.
  ///
  /// In en, this message translates to:
  /// **'Confirm & Submit'**
  String get confirmAndSubmit;

  /// No description provided for @submissionFailedDefault.
  ///
  /// In en, this message translates to:
  /// **'Submission failed.'**
  String get submissionFailedDefault;

  /// No description provided for @ca1Short.
  ///
  /// In en, this message translates to:
  /// **'CA1'**
  String get ca1Short;

  /// No description provided for @ca2Short.
  ///
  /// In en, this message translates to:
  /// **'CA2'**
  String get ca2Short;

  /// No description provided for @examShort.
  ///
  /// In en, this message translates to:
  /// **'Exam'**
  String get examShort;

  /// No description provided for @maxLabel.
  ///
  /// In en, this message translates to:
  /// **'Max'**
  String get maxLabel;

  /// No description provided for @completeBadge.
  ///
  /// In en, this message translates to:
  /// **'Complete'**
  String get completeBadge;

  /// No description provided for @missingBadge.
  ///
  /// In en, this message translates to:
  /// **'Incomplete'**
  String get missingBadge;
}

class _AppLocalizationsDelegate
    extends LocalizationsDelegate<AppLocalizations> {
  const _AppLocalizationsDelegate();

  @override
  Future<AppLocalizations> load(Locale locale) {
    return SynchronousFuture<AppLocalizations>(lookupAppLocalizations(locale));
  }

  @override
  bool isSupported(Locale locale) =>
      <String>['ar', 'en'].contains(locale.languageCode);

  @override
  bool shouldReload(_AppLocalizationsDelegate old) => false;
}

AppLocalizations lookupAppLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'ar':
      return AppLocalizationsAr();
    case 'en':
      return AppLocalizationsEn();
  }

  throw FlutterError(
    'AppLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
