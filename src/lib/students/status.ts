import { z } from "zod";

export const STUDENT_STATUSES = [
  "active",
  "withdrawn",
  "transferred",
  "graduated",
] as const;

export type StudentStatus = (typeof STUDENT_STATUSES)[number];

export const MIN_STATUS_REASON_LENGTH = 3;
export const MAX_STATUS_REASON_LENGTH = 300;

/**
 * Admin job titles authorized to change student status or bulk-graduate classes.
 * Must stay in sync with Postgres function `public.can_manage_student_status()`.
 */
export const STUDENT_STATUS_WRITE_JOB_TITLES = [
  "director",
  "administration officer",
] as const;

export function canManageStudentStatus(profile: {
  role: string;
  job_title?: string | null;
}): boolean {
  if (profile.role !== "admin") return false;
  const normalized = (profile.job_title ?? "").trim().toLowerCase();
  return (STUDENT_STATUS_WRITE_JOB_TITLES as readonly string[]).includes(normalized);
}

/**
 * Treats null/undefined status as 'active' so code remains resilient if
 * migration 024 has not yet been applied in a given environment.
 */
export function isActiveStudentStatus(status?: string | null): boolean {
  return !status || status === "active";
}

export function normalizeStudentStatus(status?: string | null): StudentStatus {
  if (
    status === "active" ||
    status === "withdrawn" ||
    status === "transferred" ||
    status === "graduated"
  ) {
    return status;
  }
  return "active";
}

/**
 * Identifies graduating/final classes where the Bulk "Mark as graduated"
 * control is prominently surfaced (Primary 5, JSS 3, SSS 3).
 */
export function isFinalGraduatingClass(className: string): boolean {
  const normalized = className.trim().toLowerCase().replace(/\s+/g, " ");
  return (
    normalized === "primary 5" ||
    normalized === "jss 3" ||
    normalized === "sss 3"
  );
}

export const STUDENT_STATUS_META: Record<
  StudentStatus,
  { label: string; badgeClass: string }
> = {
  active: {
    label: "Active",
    badgeClass: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  },
  withdrawn: {
    label: "Withdrawn",
    badgeClass: "bg-red-500/10 text-red-700 dark:text-red-300 border-red-500/30",
  },
  transferred: {
    label: "Transferred",
    badgeClass: "bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/30",
  },
  graduated: {
    label: "Graduated",
    badgeClass: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/30",
  },
};

export const changeStudentStatusSchema = z.object({
  studentId: z.string().uuid("Invalid student ID"),
  newStatus: z.enum(STUDENT_STATUSES),
  reason: z
    .string()
    .trim()
    .min(
      MIN_STATUS_REASON_LENGTH,
      `Reason must be at least ${MIN_STATUS_REASON_LENGTH} characters.`
    )
    .max(
      MAX_STATUS_REASON_LENGTH,
      `Reason cannot exceed ${MAX_STATUS_REASON_LENGTH} characters.`
    ),
});

export type ChangeStudentStatusInput = z.input<typeof changeStudentStatusSchema>;

export const bulkGraduateStudentsSchema = z.object({
  studentIds: z
    .array(z.string().uuid("Invalid student ID"))
    .min(1, "Select at least one active student to graduate.")
    .max(200, "Cannot graduate more than 200 students in a single batch."),
  reason: z
    .string()
    .trim()
    .min(
      MIN_STATUS_REASON_LENGTH,
      `Reason must be at least ${MIN_STATUS_REASON_LENGTH} characters.`
    )
    .max(
      MAX_STATUS_REASON_LENGTH,
      `Reason cannot exceed ${MAX_STATUS_REASON_LENGTH} characters.`
    ),
});

export type BulkGraduateStudentsInput = z.input<typeof bulkGraduateStudentsSchema>;
