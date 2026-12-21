/**
 * Al-Muminun International Academy - Report Card Calculation & Translation Engine
 *
 * Implements Nigerian standard grading, dynamic obtainable marks calculation,
 * percentage-based ranking (strictly average/percentage, never raw total),
 * and Arabic bilingual translations.
 */

import type { HifzTermRecordView } from "@/lib/daarul-quran/hifz";
import type { ResolvedReportSignatures } from "@/lib/reports/signatures";

export interface GradeInfo {
  grade: "A" | "B" | "C" | "D" | "E" | "F";
  remark: "EXCELLENT" | "V.GOOD" | "GOOD" | "FAIR" | "POOR";
  remarkArabic: string;
}

/**
 * Maps an A–F letter grade to the school's 5-tier standard remark
 * (Excellent / V.Good / Good / Fair / Poor). E and F both map to POOR.
 */
export function getRemarkForGrade(grade: GradeInfo["grade"]): {
  remark: GradeInfo["remark"];
  remarkArabic: string;
} {
  switch (grade) {
    case "A":
      return { remark: "EXCELLENT", remarkArabic: "ممتاز" };
    case "B":
      return { remark: "V.GOOD", remarkArabic: "جيد جداً" };
    case "C":
      return { remark: "GOOD", remarkArabic: "جيد" };
    case "D":
      return { remark: "FAIR", remarkArabic: "مقبول" };
    case "E":
      return { remark: "POOR", remarkArabic: "ضعيف" };
    case "F":
      return { remark: "POOR", remarkArabic: "راسب" };
  }
}

/**
 * Nigerian Standard Secondary / Primary Grading Scale
 * 70 - 100%: A (EXCELLENT / ممتاز)
 * 60 - 69%: B (V.GOOD / جيد جداً)
 * 50 - 59%: C (GOOD / جيد)
 * 45 - 49%: D (FAIR / مقبول)
 * 40 - 44%: E (POOR / ضعيف)
 * 0 - 39%: F (POOR / راسب)
 */
export function getGradeAndRemark(scoreOrPercentage: number): GradeInfo {
  const score = Math.round(scoreOrPercentage * 100) / 100;

  let grade: GradeInfo["grade"];
  if (score >= 70) {
    grade = "A";
  } else if (score >= 60) {
    grade = "B";
  } else if (score >= 50) {
    grade = "C";
  } else if (score >= 45) {
    grade = "D";
  } else if (score >= 40) {
    grade = "E";
  } else {
    grade = "F";
  }

  return {
    grade,
    ...getRemarkForGrade(grade),
  };
}

/**
 * Converts Western digits (0-9) to Eastern Arabic-Indic numerals (٠-٩)
 */
export function toArabicNumerals(val: number | string | null | undefined): string {
  if (val === null || val === undefined || val === "") return "";
  const str = String(val);
  const arabicDigits = ["\u0660", "\u0661", "\u0662", "\u0663", "\u0664", "\u0665", "\u0666", "\u0667", "\u0668", "\u0669"];
  return str.replace(/[0-9]/g, (w) => arabicDigits[Number(w)] || w);
}

/**
 * Returns ordinal string for class rank (1st, 2nd, 3rd, 4th, etc.)
 */
export function formatOrdinalRank(rank: number): string {
  if (rank <= 0) return "-";
  const j = rank % 10;
  const k = rank % 100;
  if (j === 1 && k !== 11) return `${rank}st`;
  if (j === 2 && k !== 12) return `${rank}nd`;
  if (j === 3 && k !== 13) return `${rank}rd`;
  return `${rank}th`;
}

/**
 * Formats a term publication timestamp as DD/MM/YYYY in Africa/Lagos timezone.
 * Returns an empty string when the term has not been published yet.
 */
export function formatPublishedDate(publishedAt: string | null | undefined): string {
  if (!publishedAt) return "";
  const d = new Date(publishedAt);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Lagos",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
}

/**
 * Official Arabic subject translations locked from physical Al-Muminun report sheets
 */
export const OFFICIAL_SUBJECT_ARABIC: Record<string, string> = {
  // Primary (20 subjects)
  QUR: "القرآن والتجويد",
  HAD: "الحديث",
  TWD: "التوحيد",
  ADD: "العدد",
  ARB: "اللغة العربية",
  AZK: "الأذكار",
  KHT: "الخط",
  QIR: "القراءة",
  ENG: "اللغة الإنجليزية",
  MTH: "الرياضيات",
  VRB: "علم المنطق اللفظي",
  QTR: "علم المنطق الكمي",
  CIV: "التربية المدنية",
  LIT: "علم محو الأمية",
  POE: "أناشيد",
  COM: "علم الكمبيوتر",
  TAH: "التعبير",
  ISL: "الدراسات الإسلامية",
  DRW: "الرسم",
  SOC: "العلوم الاجتماعية",

  // Junior Secondary (JSS) additions
  MAH: "المحفوظة",
  FIQ: "الفقه",
  IML: "الإملاء",
  TAF: "التفسير",
  TAB: "التعبير",
  NAH: "النحو",
  BSC: "العلوم الأساسية",
  BTC: "التكنولوجيا الأساسية",
  ULQ: "علوم القرآن",
  CCA: "الفنون الإبداعية والثقافية",
  AGR: "علم الزراعة",
  BUS: "علم التجارة",
  RDG: "المطالعة",

  // Senior Secondary (SSS) additions
  MRP: "الصرف",
  BAL: "البلاغة",
  GOV: "علم السياسة",
  LEN: "الأدب الغربي",
  ARL: "الأدب العربي",
  BIO: "علم الأحياء",
  ECO: "علم الإقتصاد",
  PHY: "الفيزياء",
  CHM: "كيمياء",
  CMR: "علم التجارة",

  // Daarul-Qur'an additions
  TJW: "التجويد",
  HUR: "الحروف",
};

/**
 * Looks up Arabic subject name by catalog abbreviation or subject code (e.g. PRIMARY-MTH -> MTH)
 */
export function getArabicSubjectName(subjectAbbrOrCode: string, fallbackName?: string): string {
  // Strip section prefix if present (e.g. "PRIMARY-MTH" -> "MTH", "JSS-ENG" -> "ENG")
  const parts = subjectAbbrOrCode.split("-");
  const abbr = (parts.length > 1 ? parts[parts.length - 1] : parts[0]).toUpperCase();

  if (OFFICIAL_SUBJECT_ARABIC[abbr]) {
    return OFFICIAL_SUBJECT_ARABIC[abbr];
  }

  // Common aliases
  const normalized = abbr.trim();
  if (OFFICIAL_SUBJECT_ARABIC[normalized]) {
    return OFFICIAL_SUBJECT_ARABIC[normalized];
  }

  return fallbackName || subjectAbbrOrCode;
}

export interface StudentSubjectScoreRecord {
  sectionSubjectId: string;
  subjectCode: string;
  subjectAbbreviation: string;
  subjectName: string;
  subjectNameAr?: string | null;
  ca1: number | null;
  ca2: number | null;
  exam: number | null;
  total: number | null;
  remark: string | null;
  isActiveEnrollment: boolean;
  /** Only submitted subject assignments may contribute scores to report cards; defaults to true when omitted. */
  isSubmitted?: boolean;
}

export interface StudentReportCalculation {
  studentId: string;
  admissionNumber: string;
  fullName: string;
  enrolledSubjectCount: number;
  totalObtainable: number;
  totalObtained: number;
  percentage: number;
  grade: GradeInfo;
  rank: number;
  positionOrdinal: string;
  attendancePresent: number;
  attendanceTotalDays: number;
  formTeacherRemark: string | null;
  adminComment: string | null;
  hifzRecord?: HifzTermRecordView | null;
  subjects: {
    sectionSubjectId: string;
    subjectCode: string;
    subjectAbbreviation: string;
    subjectName: string;
    arabicName: string;
    ca1: number | null;
    ca2: number | null;
    caTotal: number | null;
    exam: number | null;
    obtainable: number;
    obtained: number | null;
    gradeInfo: GradeInfo | null;
    remark: string | null;
    isSubmitted?: boolean;
  }[];
}

export interface ClassReportCardsCalculation {
  classId: string;
  className: string;
  academicSection: "primary" | "jss" | "sss" | "daarul_quran";
  termId: string;
  termName: string;
  sessionLabel: string;
  totalStudentsInClass: number;
  nextTermBegins: string | null;
  publishedAt?: string | null;
  signatures?: ResolvedReportSignatures;
  students: StudentReportCalculation[];
}

export interface RawStudentInput {
  studentId: string;
  admissionNumber: string;
  fullName: string;
  formTeacherRemark: string | null;
  adminComment: string | null;
  attendancePresent: number;
  attendanceTotalDays: number;
  hifzRecord?: HifzTermRecordView | null;
  subjects: StudentSubjectScoreRecord[];
}

/**
 * Computes class report cards:
 * 1. Filters only active enrollments for each student.
 * 2. Computes total obtainable dynamically: enrolledSubjectCount * 100.
 * 3. Computes total obtained and student percentage (average).
 * 4. Strictly sorts and assigns class rankings based on percentage/average (never raw total).
 * 5. Formats bilingual subject lines and Arabic numerals.
 */
export function computeClassReportCards(
  classInfo: {
    classId: string;
    className: string;
    academicSection: "primary" | "jss" | "sss" | "daarul_quran";
    termId: string;
    termName: string;
    sessionLabel: string;
    nextTermBegins: string | null;
    publishedAt?: string | null;
    signatures?: ResolvedReportSignatures;
  },
  rawStudents: RawStudentInput[],
  options?: { includeDrafts?: boolean }
): ClassReportCardsCalculation {
  const includeDrafts = options?.includeDrafts === true;
  // First pass: Calculate individual student totals & percentages
  const intermediate = rawStudents.map((raw) => {
    // Only include active enrollments
    const activeSubjects = raw.subjects.filter((s) => s.isActiveEnrollment);
    const enrolledSubjectCount = activeSubjects.length;
    const totalObtainable = enrolledSubjectCount * 100;

    let totalObtained = 0;
    const processedSubjects = activeSubjects.map((sub) => {
      // Unsubmitted (draft) subject scores must never render on official report cards or affect totals/rankings
      // unless explicitly requested for broadsheet draft preview.
      const isSubmitted = sub.isSubmitted !== false;
      const allowScore = isSubmitted || includeDrafts;
      const ca1 = allowScore ? (sub.ca1 ?? null) : null;
      const ca2 = allowScore ? (sub.ca2 ?? null) : null;
      const caTotal = ca1 !== null || ca2 !== null ? (ca1 ?? 0) + (ca2 ?? 0) : null;
      const exam = allowScore ? (sub.exam ?? null) : null;

      // Subject total (computed only once allowed AND CA1, CA2, and Exam are all entered)
      const hasAllComponents = allowScore && ca1 !== null && ca2 !== null && exam !== null;
      const obtained = hasAllComponents
        ? (sub.total !== null ? sub.total : ca1 + ca2 + exam)
        : null;

      if (obtained !== null) {
        totalObtained += obtained;
      }

      const gradeInfo = obtained !== null ? getGradeAndRemark(obtained) : null;
      // Report card Arabic column uses subjects.name_ar strictly; blank when empty (never falls back to English)
      const arabicName = (sub.subjectNameAr ?? "").trim();

      return {
        sectionSubjectId: sub.sectionSubjectId,
        subjectCode: sub.subjectCode,
        subjectAbbreviation: sub.subjectAbbreviation,
        subjectName: sub.subjectName,
        arabicName,
        ca1,
        ca2,
        caTotal,
        exam,
        obtainable: 100,
        obtained,
        gradeInfo,
        remark: gradeInfo?.remark ?? null,
        isSubmitted,
      };
    });

    const percentage = totalObtainable > 0 ? Math.round((totalObtained / totalObtainable) * 10000) / 100 : 0;
    const overallGrade = getGradeAndRemark(percentage);

    return {
      studentId: raw.studentId,
      admissionNumber: raw.admissionNumber,
      fullName: raw.fullName,
      enrolledSubjectCount,
      totalObtainable,
      totalObtained,
      percentage,
      grade: overallGrade,
      attendancePresent: raw.attendancePresent,
      attendanceTotalDays: raw.attendanceTotalDays,
      formTeacherRemark: raw.formTeacherRemark,
      adminComment: raw.adminComment,
      hifzRecord: raw.hifzRecord ?? null,
      subjects: processedSubjects,
    };
  });

  // Second pass: Class Ranking strictly by percentage / average descending
  // Ties receive the same rank (e.g. 1st, 2nd, 2nd, 4th)
  const sorted = [...intermediate].sort((a, b) => b.percentage - a.percentage);

  let currentRank = 1;
  const rankedStudents: StudentReportCalculation[] = sorted.map((student, index) => {
    if (index > 0 && student.percentage < sorted[index - 1].percentage) {
      currentRank = index + 1;
    }
    return {
      ...student,
      rank: currentRank,
      positionOrdinal: formatOrdinalRank(currentRank),
    };
  });

  // Re-sort students alphabetically by full name for clean roster viewing if desired,
  // while preserving their calculated rank and position
  return {
    classId: classInfo.classId,
    className: classInfo.className,
    academicSection: classInfo.academicSection,
    termId: classInfo.termId,
    termName: classInfo.termName,
    sessionLabel: classInfo.sessionLabel,
    totalStudentsInClass: rawStudents.length,
    nextTermBegins: classInfo.nextTermBegins,
    publishedAt: classInfo.publishedAt ?? null,
    signatures: classInfo.signatures,
    students: rankedStudents,
  };
}
