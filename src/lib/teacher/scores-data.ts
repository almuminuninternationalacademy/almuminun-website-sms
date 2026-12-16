import { isActiveStudentStatus } from "@/lib/students/status";

export interface EnrolledStudentScore {
  student_id: string;
  admission_number: string;
  full_name: string;
  ca1: number | null;
  ca2: number | null;
  exam: number | null;
  total: number | null;
  remark: string | null;
}

export interface RawEnrollmentRow {
  student_id: string;
  students:
    | {
        id: string;
        admission_number: string;
        full_name: string;
        status?: string | null;
      }
    | Array<{
        id: string;
        admission_number: string;
        full_name: string;
        status?: string | null;
      }>
    | null;
}

export interface RawScoreRow {
  student_id: string;
  ca1: number | null;
  ca2: number | null;
  exam: number | null;
  total: number | null;
  remark: string | null;
}

/**
 * Picks the assignment matching `requestedId` (from `?assignment=...`), falling
 * back to the first assignment when omitted or not present in the user's list.
 */
export function resolveActiveAssignment<T extends { id: string }>(
  assignments: readonly T[],
  requestedId?: string
): T | null {
  if (assignments.length === 0) return null;
  if (requestedId) {
    const matched = assignments.find((a) => a.id === requestedId);
    if (matched) return matched;
  }
  return assignments[0];
}

/**
 * Merges active student enrollments with existing subject scores for a single
 * assignment and returns the roster sorted alphabetically by student full name.
 */
export function buildEnrolledStudentScores(
  enrollments: readonly RawEnrollmentRow[] | null | undefined,
  scores: readonly RawScoreRow[] | null | undefined
): EnrolledStudentScore[] {
  const scoreMap = new Map<
    string,
    {
      ca1: number | null;
      ca2: number | null;
      exam: number | null;
      total: number | null;
      remark: string | null;
    }
  >();

  for (const sc of scores ?? []) {
    scoreMap.set(sc.student_id, {
      ca1: sc.ca1,
      ca2: sc.ca2,
      exam: sc.exam,
      total: sc.total,
      remark: sc.remark,
    });
  }

  return (enrollments ?? [])
    .map((e) => {
      const student = Array.isArray(e.students) ? e.students[0] ?? null : e.students;
      if (!student || !isActiveStudentStatus(student.status)) return null;
      const sc = scoreMap.get(student.id);
      return {
        student_id: student.id,
        admission_number: student.admission_number,
        full_name: student.full_name,
        ca1: sc?.ca1 ?? null,
        ca2: sc?.ca2 ?? null,
        exam: sc?.exam ?? null,
        total: sc?.total ?? null,
        remark: sc?.remark ?? null,
      };
    })
    .filter((s): s is EnrolledStudentScore => s !== null)
    .sort((x, y) => x.full_name.localeCompare(y.full_name));
}
