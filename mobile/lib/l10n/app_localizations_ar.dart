// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Arabic (`ar`).
class AppLocalizationsAr extends AppLocalizations {
  AppLocalizationsAr([String locale = 'ar']) : super(locale);

  @override
  String get appTitle => 'بوابة المعلم — المؤمنين';

  @override
  String get schoolName => 'أكاديمية المؤمنين العالمية';

  @override
  String get schoolArabicMarkaz => 'مركز المؤمنين';

  @override
  String get splashSubtitle => 'الصراط المستقيم — بوابة المعلم';

  @override
  String get loginSubtitle => 'بوابة المعلمين والهيئة التدريسية';

  @override
  String get signIn => 'تسجيل الدخول';

  @override
  String get loginDescription =>
      'أدخل بيانات الاعتماد المؤسسية المسجلة للوصول إلى سجل الحضور وكشوف الدرجات.';

  @override
  String get emailAddress => 'البريد الإلكتروني';

  @override
  String get emailHint => 'teacher@almuminun.sch.ng';

  @override
  String get emailRequired => 'يرجى إدخال البريد الإلكتروني.';

  @override
  String get emailInvalid => 'يرجى إدخال بريد إلكتروني صحيح.';

  @override
  String get password => 'كلمة المرور';

  @override
  String get passwordRequired => 'يرجى إدخال كلمة المرور.';

  @override
  String get passwordMinLength =>
      'يجب أن تتكون كلمة المرور من ٦ أحرف على الأقل.';

  @override
  String get authorizedPersonnelFooter =>
      'للكادر المدرسي المصرح له فقط (محمي وفق NDPA 2023)';

  @override
  String get languageEnglish => 'EN';

  @override
  String get languageArabic => 'عربي';

  @override
  String get switchLanguageTooltip => 'تغيير اللغة (العربية / English)';

  @override
  String get teacherWorkspace => 'مساحة عمل المعلم';

  @override
  String get online => 'متصل';

  @override
  String get offline => 'غير متصل';

  @override
  String get signOut => 'تسجيل الخروج';

  @override
  String get signOutConfirmTitle => 'تسجيل الخروج';

  @override
  String get signOutConfirmBody =>
      'هل أنت متأكد من رغبتك في تسجيل الخروج؟ سيتم مسح البيانات المحفوظة دون اتصال من هذا الجهاز حفاظاً على الأمان.';

  @override
  String get cancel => 'إلغاء';

  @override
  String get defaultTeacherRole => 'معلم';

  @override
  String sessionTermBanner(String sessionLabel, String termName) {
    return '$sessionLabel • الفصل الدراسي ($termName)';
  }

  @override
  String get sessionNotSynced => 'لم تتم مزامنة العام/الفصل الدراسي بعد';

  @override
  String get cannotRefreshOffline =>
      'تعذر التحديث: الجهاز غير متصل بالإنترنت حالياً.';

  @override
  String get metricClasses => 'الفصول';

  @override
  String get metricStudents => 'الطلاب';

  @override
  String get metricSubjects => 'المواد';

  @override
  String get localHiveData => 'البيانات المحلية (Hive)';

  @override
  String get statusCached => 'مخزنة محلياً';

  @override
  String get statusEmpty => 'فارغة';

  @override
  String get neverSynced => 'لم تتم المزامنة مطلقاً';

  @override
  String lastSynced(String timestamp) {
    return 'آخر مزامنة: $timestamp';
  }

  @override
  String get syncSuccessMessage => 'تمت مزامنة بيانات المؤسسة بنجاح.';

  @override
  String get syncingFromServer => 'جارٍ المزامنة من الخادم...';

  @override
  String get offlineConnectToSync => 'غير متصل — اتصل للمزامنة';

  @override
  String get syncNow => 'مزامنة الآن';

  @override
  String get offlineNoCacheTitle => 'غير متصل ولا توجد بيانات مخزنة';

  @override
  String get offlineNoCacheBody =>
      'جهازك غير متصل بالإنترنت ولا توجد قوائم طلاب مخزنة بعد. اتصل بالإنترنت مرة واحدة واضغط على «مزامنة الآن» لتنزيل فصولك وطلابك.';

  @override
  String get offlineWriteQueues => 'طوابير الحفظ دون اتصال';

  @override
  String outstandingCount(int count) {
    return '$count معلقة';
  }

  @override
  String get allSynced => 'الكل متزامن';

  @override
  String get queueAttendance => 'الحضور والغياب';

  @override
  String get queueTermRemarks => 'ملاحظات الفصل';

  @override
  String get queueSubjectScores => 'درجات المواد';

  @override
  String pendingCountBadge(int count) {
    return '$count قيد الانتظار';
  }

  @override
  String failedCountBadge(int count) {
    return '$count فشل';
  }

  @override
  String rejectedCountBadge(int count) {
    return '$count مرفوض';
  }

  @override
  String get syncedLabel => 'تمت المزامنة';

  @override
  String get terminalSyncRejectionBanner =>
      'رفض نهائي للمزامنة: تم رفض بعض السجلات لأن الفصل الدراسي قد نُشر/أُغلق على الخادم. تواصل مع إدارة المدرسة إذا احتاج أي سجل للتعديل.';

  @override
  String globalSyncResult(int synced, int failed, int rejected) {
    return 'المزامنة الشاملة: تمت مزامنة $synced، فشل $failed، رُفض $rejected.';
  }

  @override
  String get syncingAllQueues => 'جارٍ مزامنة جميع الطوابير...';

  @override
  String get offlineReconnectToFlush =>
      'غير متصل — أعد الاتصال لإرسال الطوابير';

  @override
  String get syncEverything => 'مزامنة الكل';

  @override
  String get assignedClasses => 'الفصول المسندة';

  @override
  String get noClassesCached =>
      'لا توجد فصول مخزنة بعد. اضغط على «مزامنة الآن» لتحميل قائمة فصلك.';

  @override
  String get noClassesCachedOffline =>
      'لا توجد فصول مخزنة بعد. اتصل بالإنترنت واضغط على «مزامنة الآن» لتحميل قائمة فصلك.';

  @override
  String studentsEnrolledCount(int count) {
    return '$count طالب مسجل';
  }

  @override
  String get formMasterBadge => 'رائد الفصل';

  @override
  String get ctaRegister => 'سجل الحضور';

  @override
  String get ctaRemarks => 'الملاحظات';

  @override
  String get ctaEnrollments => 'المواد المسجلة';

  @override
  String get subjectAssignments => 'المواد الدراسية المسندة';

  @override
  String get noSubjectAssignmentsCached =>
      'لا توجد مواد دراسية مسندة مخزنة بعد.';

  @override
  String get statusSubmitted => 'تم التسليم';

  @override
  String get statusInProgress => 'قيد الإعداد';

  @override
  String get morningRegister => 'سجل الحضور الصباحي';

  @override
  String get formMasterAccessRequired => 'صلاحية رائد الفصل مطلوبة';

  @override
  String get attendanceEmptyBody =>
      'لم يتم تعيينك رائداً لأي فصل في الفصل الدراسي الحالي. سجلات الحضور اليومي تُدار حصرياً من قبل رواد الفصول.';

  @override
  String get returnToHome => 'العودة للرئيسية';

  @override
  String get classLabel => 'الفصل:';

  @override
  String get markAllPresent => 'تحضير الجميع';

  @override
  String get allStudentsMarkedPresent => 'تم تحضير جميع الطلاب محلياً.';

  @override
  String get totalLabel => 'الإجمالي';

  @override
  String get presentLabel => 'حاضر';

  @override
  String get absentLabel => 'غائب';

  @override
  String get unmarkedLabel => 'غير مسجل';

  @override
  String get notRecorded => 'غير مسجل';

  @override
  String pendingSyncCount(int count) {
    return 'قيد الانتظار ($count)';
  }

  @override
  String syncFailedCount(int count) {
    return 'فشل المزامنة ($count)';
  }

  @override
  String rejectedTermLockedCount(int count) {
    return 'مرفوض (الفصل مغلق) ($count)';
  }

  @override
  String get syncedToCloud => 'تمت المزامنة سحابياً';

  @override
  String get syncingDots => 'جارٍ المزامنة...';

  @override
  String syncPendingAttendance(int count) {
    return 'مزامنة الحضور المعلق ($count)';
  }

  @override
  String offlinePendingCount(int count) {
    return 'غير متصل ($count معلق)';
  }

  @override
  String attendanceSyncResult(int synced, int total) {
    return 'تمت مزامنة $synced من $total سجل.';
  }

  @override
  String attendanceSyncWithFailures(int synced, int total, int failed) {
    return 'تمت مزامنة $synced من $total. فشل $failed (محفوظ محلياً لإعادة المحاولة).';
  }

  @override
  String noStudentsEnrolledInClass(String className) {
    return 'لا يوجد طلاب مسجلون في $className.';
  }

  @override
  String get statusUnmarked => 'غير مسجل';

  @override
  String get statusPresent => 'حاضر';

  @override
  String get statusAbsent => 'غائب';

  @override
  String get statusPending => 'معلق';

  @override
  String get statusFailed => 'فشل';

  @override
  String get statusSynced => 'متزامن';

  @override
  String get statusRejectedLocked => 'مرفوض (مغلق)';

  @override
  String get defaultRejectedTooltip =>
      'تم نشر هذا الفصل الدراسي قبل أن يتمكن جهازك من المزامنة — تواصل مع إدارة المدرسة إذا احتاج هذا السجل للتعديل.';

  @override
  String get termLockedItemAttendance => 'سجل الحضور';

  @override
  String get termLockedItemRemark => 'ملاحظة الفصل';

  @override
  String get termLockedItemScore => 'الدرجة';

  @override
  String get termLockedItemSubmission => 'تسليم الدرجات';

  @override
  String termLockedBannerMessage(String item) {
    return 'تم نشر هذا الفصل الدراسي قبل أن يتمكن جهازك من المزامنة — تواصل مع إدارة المدرسة إذا احتاج $item للتعديل.';
  }

  @override
  String backoffRetryScheduled(int attempt) {
    return 'تمت جدولة إعادة المحاولة التلقائية مع تأخير متصاعد (المحاولة $attempt). اضغط مزامنة للمحاولة فوراً.';
  }

  @override
  String get subjectEnrollments => 'المواد المسجلة للطلاب';

  @override
  String get enrollmentMatrixSubtitle => 'مصفوفة التسجيل (للقراءة فقط)';

  @override
  String get enrollmentEmptyBody =>
      'سجلات المواد المسجلة متاحة حصرياً لرواد الفصول المعينين لفصولهم.';

  @override
  String get enrolledSubjectsLabel => 'مسجل';

  @override
  String get droppedExceptionsLabel => 'استثناءات الإسقاط';

  @override
  String exceptionsOnlyFilter(int count) {
    return 'الاستثناءات فقط ($count)';
  }

  @override
  String noDroppedExceptionsInClass(String className) {
    return 'لا يوجد طلاب لديهم مواد مسقطة في $className.';
  }

  @override
  String get allEnrolledDefault => 'مسجل في الكل (افتراضي)';

  @override
  String droppedExceptionsBadge(int count) {
    return '$count مادة مسقطة';
  }

  @override
  String activeSubjectsCount(int count) {
    return '$count مادة نشطة';
  }

  @override
  String get noEnrollmentsCached =>
      'لا توجد بيانات مواد مخزنة لهذا الطالب بعد. قم بالمزامنة أثناء الاتصال لعرض المواد.';

  @override
  String activeEnrolledSubjectsHeading(int count) {
    return 'المواد النشطة المسجلة ($count)';
  }

  @override
  String droppedSubjectExceptionsHeading(int count) {
    return 'المواد المسقطة (استثناءات) ($count)';
  }

  @override
  String get termRemarks => 'ملاحظات الفصل الدراسي';

  @override
  String get formMasterComments => 'ملاحظات رائد الفصل';

  @override
  String get remarksEmptyBody =>
      'لم يتم تعيينك رائداً لأي فصل في الفصل الدراسي الحالي. الملاحظات الفصلية تُدار حصرياً من قبل رواد الفصول.';

  @override
  String remarksSavedCount(int saved, int total) {
    return 'تم حفظ $saved / $total';
  }

  @override
  String syncPendingRemarks(int count) {
    return 'مزامنة الملاحظات المعلقة ($count)';
  }

  @override
  String remarksSyncResult(int synced, int total) {
    return 'تمت مزامنة $synced من $total ملاحظة.';
  }

  @override
  String remarksSyncWithFailures(int synced, int total, int failed) {
    return 'تمت مزامنة $synced من $total. فشل $failed (محفوظ محلياً).';
  }

  @override
  String get statusNoRemark => 'لا توجد ملاحظة';

  @override
  String get statusPendingSync => 'بانتظار المزامنة';

  @override
  String get statusSyncFailed => 'فشل المزامنة';

  @override
  String get quickSuggestion1 => 'أداء أكاديمي ممتاز وسلوك حسن.';

  @override
  String get quickSuggestion2 => 'جهد جيد جداً، واصل السعي للأفضل.';

  @override
  String get quickSuggestion3 => 'تقدم مرضٍ، يُنصح بمزيد من التركيز.';

  @override
  String get quickSuggestion4 => 'يحتاج إلى تحسين في المواد الأساسية.';

  @override
  String get remarkTextHint => 'أدخل ملاحظة رائد الفصل لهذا الطالب...';

  @override
  String get saveRemark => 'حفظ الملاحظة';

  @override
  String remarkSavedLocally(String studentName) {
    return 'تم حفظ الملاحظة محلياً للطالب $studentName.';
  }

  @override
  String get scoresheetTitle => 'كشف الدرجات';

  @override
  String get scoresheetSubtitle => 'التقويم المستمر والامتحان النهائي';

  @override
  String get noSubjectAssignmentsTitle => 'لا توجد مواد مسندة';

  @override
  String get noSubjectAssignmentsBody =>
      'لا توجد لديك مواد تدريسية مسندة مخزنة للفصل الدراسي الحالي.';

  @override
  String get assignmentLabel => 'المادة:';

  @override
  String get submittedAndLocked => 'تم التسليم ومغلق';

  @override
  String get submissionQueuedOffline => 'التسليم مجدول (دون اتصال)';

  @override
  String get draftMode => 'وضع المسودة';

  @override
  String completeProgress(int complete, int total) {
    return 'اكتمل $complete من $total';
  }

  @override
  String syncPendingScores(int count) {
    return 'مزامنة الدرجات المعلقة ($count)';
  }

  @override
  String get submitFinalScores => 'تسليم الدرجات النهائية';

  @override
  String scoresSyncResult(int synced, int total) {
    return 'تمت مزامنة $synced من $total درجة.';
  }

  @override
  String scoresSyncWithFailures(int synced, int total, int failed) {
    return 'تمت مزامنة $synced من $total. فشل $failed (محفوظة محلياً).';
  }

  @override
  String get noEnrolledStudentsForSubject =>
      'لا يوجد طلاب مسجلون بنشاط في هذه المادة.';

  @override
  String get statusNoScore => 'لا توجد درجة';

  @override
  String get ca1Label => 'التقويم ١ (٠–٢٠)';

  @override
  String get ca2Label => 'التقويم ٢ (٠–٢٠)';

  @override
  String get examLabel => 'الامتحان (٠–٦٠)';

  @override
  String totalOutOf100(String total) {
    return 'المجموع: $total / ١٠٠';
  }

  @override
  String gradeLabel(String grade, String remark) {
    return 'التقدير: $grade ($remark)';
  }

  @override
  String get incompleteScoresTitle => 'درجات غير مكتملة';

  @override
  String get incompleteScoresBody =>
      'يجب أن يمتلك جميع الطلاب المسجلين درجات مكتملة في التقويم ١ (٠–٢٠) والتقويم ٢ (٠–٢٠) والامتحان (٠–٦٠) قبل التسليم. الطلاب التالية أسماؤهم درجاتهم غير مكتملة:';

  @override
  String get ok => 'حسناً';

  @override
  String get confirmSubmissionTitle => 'تسليم الدرجات النهائية؟';

  @override
  String confirmSubmissionBody(String subjectName, String className) {
    return 'بعد التسليم، سيتم قفل درجات $subjectName ($className) ولن يمكن تعديلها إلا بموافقة الإدارة.';
  }

  @override
  String get confirmSubmitAction => 'تسليم وقفل';

  @override
  String get submissionQueuedOfflineMessage =>
      'تمت جدولة تسليم الدرجات دون اتصال. سيتم الإرسال تلقائياً عند استعادة الاتصال.';

  @override
  String get submissionSuccessMessage =>
      'تم تسليم الدرجات بنجاح! المادة مقفلة الآن.';

  @override
  String get submittingScores => 'جارٍ تسليم الدرجات...';

  @override
  String get selectFormClass => 'اختر فصل الرائد';

  @override
  String get termContextActive => 'سياق الفصل الدراسي نشط';

  @override
  String get markAction => 'تسجيل';

  @override
  String get syncingQueueDots => 'جارٍ مزامنة الطابور...';

  @override
  String get allRecordsSynced => 'تمت مزامنة جميع السجلات';

  @override
  String attendanceFlushSuccess(int count) {
    return 'تمت مزامنة $count سجل حضور إلى الخادم.';
  }

  @override
  String get attendanceFlushFailed => 'فشل مزامنة طابور الحضور.';

  @override
  String get syncFailedRetryTooltip =>
      'فشل المزامنة — اضغط مزامنة لإعادة المحاولة';

  @override
  String get savedLocallyPendingTooltip =>
      'محفوظ محلياً — بانتظار المزامنة مع الخادم';

  @override
  String get syncedWithServerTooltip => 'متزامن مع الخادم';

  @override
  String get allStudentsDefaultDesc =>
      'جميع الطلاب مسجلون في مواد المرحلة افتراضياً';

  @override
  String get droppedSuffix => 'مُسقطة';

  @override
  String get syncingRemarksDots => 'جارٍ مزامنة الملاحظات...';

  @override
  String get allRemarksSynced => 'تمت مزامنة جميع الملاحظات';

  @override
  String remarksFlushSuccess(int count) {
    return 'تمت مزامنة $count ملاحظة إلى الخادم.';
  }

  @override
  String get remarksFlushFailed => 'فشل مزامنة طابور الملاحظات.';

  @override
  String get selectSubject => 'اختر المادة المسندة';

  @override
  String get syncingScoresDots => 'جارٍ مزامنة الدرجات...';

  @override
  String get allScoresSynced => 'تمت مزامنة جميع الدرجات';

  @override
  String scoresFlushSuccess(int count) {
    return 'تمت مزامنة $count درجة إلى الخادم.';
  }

  @override
  String get scoresFlushFailed => 'فشل مزامنة طابور الدرجات.';

  @override
  String get draftModeEditable => 'وضع المسودة (قابل للتعديل)';

  @override
  String get scoresLockedBanner =>
      'تم تسليم الدرجات وقفلها لإصدار كشوف النتائج.';

  @override
  String submitScoresCountIncomplete(int count) {
    return 'تسليم الدرجات ($count غير مكتمل)';
  }

  @override
  String get submitScoresAction => 'تسليم الدرجات';

  @override
  String incompleteStudentsCountHeader(int count) {
    return 'الطلاب غير المكتملين ($count):';
  }

  @override
  String andMoreCount(int count) {
    return 'و $count آخرين...';
  }

  @override
  String get closeLabel => 'إغلاق';

  @override
  String get confirmAndSubmit => 'تأكيد وتسليم';

  @override
  String get submissionFailedDefault => 'فشل التسليم.';

  @override
  String get ca1Short => 'ت١';

  @override
  String get ca2Short => 'ت٢';

  @override
  String get examShort => 'امتحان';

  @override
  String get maxLabel => 'الحد';

  @override
  String get completeBadge => 'مكتمل';

  @override
  String get missingBadge => 'غير مكتمل';
}
