import { z } from "zod";
import { getGradeAndRemark } from "@/lib/reports/engine";

export const STUDENT_GENDERS = ["male", "female"] as const;
export type StudentGender = (typeof STUDENT_GENDERS)[number];

export const STUDENT_PROGRAMS = ["boarding", "day"] as const;
export type StudentProgram = (typeof STUDENT_PROGRAMS)[number];

export const GENDER_LABELS: Record<StudentGender, string> = {
  male: "Male",
  female: "Female",
};

export const PROGRAM_LABELS: Record<StudentProgram, string> = {
  boarding: "Boarding",
  day: "Day",
};

/**
 * Computes exact whole-year age from an ISO date string (`YYYY-MM-DD`).
 * Returns null if missing, malformed, or in the future.
 */
export function calculateAgeFromDob(
  dobIso: string | null | undefined,
  referenceDate: Date = new Date()
): number | null {
  if (!dobIso || !/^\d{4}-\d{2}-\d{2}$/.test(dobIso)) return null;
  const [y, m, d] = dobIso.split("-").map(Number);
  if (!y || !m || !d) return null;

  const refYear = referenceDate.getUTCFullYear();
  const refMonth = referenceDate.getUTCMonth() + 1;
  const refDay = referenceDate.getUTCDate();

  let age = refYear - y;
  if (refMonth < m || (refMonth === m && refDay < d)) {
    age -= 1;
  }

  if (age < 0 || age > 100) return null;
  return age;
}

/**
 * Formats `YYYY-MM-DD` as a readable date like `14 Nov 2011`.
 */
export function formatStudentDob(dobIso: string | null | undefined): string | null {
  if (!dobIso || !/^\d{4}-\d{2}-\d{2}$/.test(dobIso)) return null;
  const [y, m, d] = dobIso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (Number.isNaN(dt.getTime())) return null;
  return dt.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export interface ProfileScoreInput {
  termId: string;
  termLabel: string;
  sessionLabel: string;
  subjectName: string;
  subjectCode: string;
  total: number;
  isSubmitted: boolean;
}

export interface SubjectPerformanceSummary {
  subjectCode: string;
  subjectName: string;
  averageScore: number;
  attempts: number;
  grade: string;
  remark: string;
}

export interface TermPerformanceSummary {
  termId: string;
  termLabel: string;
  sessionLabel: string;
  subjectCount: number;
  totalObtained: number;
  totalObtainable: number;
  averagePercentage: number;
  grade: string;
  remark: string;
}

export interface AcademicPerformanceSummary {
  submittedScoreCount: number;
  overallAverage: number | null;
  overallGrade: string | null;
  overallRemark: string | null;
  strongestSubject: SubjectPerformanceSummary | null;
  weakestSubject: SubjectPerformanceSummary | null;
  subjects: SubjectPerformanceSummary[];
  terms: TermPerformanceSummary[];
}

/**
 * Computes academic performance strictly from SUBMITTED scores using each
 * student's actual submitted subject count (never hardcoded).
 */
export function summarizeAcademicPerformance(
  rawScores: ProfileScoreInput[]
): AcademicPerformanceSummary {
  const submitted = rawScores.filter(
    (s) => s.isSubmitted && Number.isFinite(s.total)
  );

  if (submitted.length === 0) {
    return {
      submittedScoreCount: 0,
      overallAverage: null,
      overallGrade: null,
      overallRemark: null,
      strongestSubject: null,
      weakestSubject: null,
      subjects: [],
      terms: [],
    };
  }

  // Group by subject
  const subjectMap = new Map<
    string,
    { subjectCode: string; subjectName: string; sum: number; count: number }
  >();
  // Group by term
  const termMap = new Map<
    string,
    {
      termId: string;
      termLabel: string;
      sessionLabel: string;
      sum: number;
      count: number;
    }
  >();

  let grandSum = 0;
  for (const s of submitted) {
    grandSum += s.total;

    const subKey = s.subjectCode || s.subjectName.toUpperCase();
    const existingSub = subjectMap.get(subKey);
    if (existingSub) {
      existingSub.sum += s.total;
      existingSub.count += 1;
    } else {
      subjectMap.set(subKey, {
        subjectCode: s.subjectCode,
        subjectName: s.subjectName,
        sum: s.total,
        count: 1,
      });
    }

    const existingTerm = termMap.get(s.termId);
    if (existingTerm) {
      existingTerm.sum += s.total;
      existingTerm.count += 1;
    } else {
      termMap.set(s.termId, {
        termId: s.termId,
        termLabel: s.termLabel,
        sessionLabel: s.sessionLabel,
        sum: s.total,
        count: 1,
      });
    }
  }

  const subjects: SubjectPerformanceSummary[] = Array.from(subjectMap.values())
    .map((entry) => {
      const avg = Number((entry.sum / entry.count).toFixed(1));
      const { grade, remark } = getGradeAndRemark(avg);
      return {
        subjectCode: entry.subjectCode,
        subjectName: entry.subjectName,
        averageScore: avg,
        attempts: entry.count,
        grade,
        remark,
      };
    })
    .sort((a, b) => b.averageScore - a.averageScore);

  const terms: TermPerformanceSummary[] = Array.from(termMap.values()).map(
    (entry) => {
      const totalObtainable = entry.count * 100;
      const avgPct = Number(((entry.sum / totalObtainable) * 100).toFixed(1));
      const { grade, remark } = getGradeAndRemark(avgPct);
      return {
        termId: entry.termId,
        termLabel: entry.termLabel,
        sessionLabel: entry.sessionLabel,
        subjectCount: entry.count,
        totalObtained: Number(entry.sum.toFixed(1)),
        totalObtainable,
        averagePercentage: avgPct,
        grade,
        remark,
      };
    }
  );

  const overallAverage = Number((grandSum / submitted.length).toFixed(1));
  const overallInfo = getGradeAndRemark(overallAverage);

  return {
    submittedScoreCount: submitted.length,
    overallAverage,
    overallGrade: overallInfo.grade,
    overallRemark: overallInfo.remark,
    strongestSubject: subjects[0] ?? null,
    weakestSubject: subjects.length > 1 ? subjects[subjects.length - 1] : null,
    subjects,
    terms,
  };
}

const optionalTrimmedString = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Must be at most ${max} characters.`)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null));

export const updateStudentProfileSchema = z.object({
  studentId: z.string().uuid("Invalid student ID."),
  dateOfBirth: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null))
    .refine(
      (v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v),
      "Date of birth must be in YYYY-MM-DD format."
    )
    .refine((v) => {
      if (v === null) return true;
      const today = new Date().toISOString().slice(0, 10);
      return v <= today;
    }, "Date of birth cannot be in the future."),
  gender: z
    .enum(STUDENT_GENDERS)
    .optional()
    .nullable()
    .transform((v) => v ?? null),
  program: z
    .enum(STUDENT_PROGRAMS)
    .optional()
    .nullable()
    .transform((v) => v ?? null),
  guardianPhone: optionalTrimmedString(30),
  address: optionalTrimmedString(250),
  legacyAdmissionNumber: optionalTrimmedString(40),
  notes: optionalTrimmedString(500),
});

export type UpdateStudentProfileInput = z.input<typeof updateStudentProfileSchema>;
