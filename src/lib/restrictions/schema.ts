import { z } from "zod";
import { SCHOOL_SEO_DATA } from "@/lib/marketing/seo";

export const MIN_RESTRICTION_REASON_LENGTH = 5;
export const MAX_RESTRICTION_REASON_LENGTH = 300;
export const MAX_LIFT_NOTE_LENGTH = 300;

export const RESTRICTION_STATUSES = ["active", "lifted"] as const;
export type RestrictionStatus = (typeof RESTRICTION_STATUSES)[number];

export const RESTRICTION_SOURCES = ["manual", "payment_automation"] as const;
export type RestrictionSource = (typeof RESTRICTION_SOURCES)[number];

/**
 * Admin job titles authorized to create or lift result access restrictions.
 * Must stay in sync with Postgres function `public.can_manage_result_restrictions()`.
 */
export const RESTRICTION_WRITE_JOB_TITLES = [
  "director",
  "administration officer",
] as const;

export function canManageResultRestrictions(profile: {
  role: string;
  job_title?: string | null;
}): boolean {
  if (profile.role !== "admin") return false;
  const normalized = (profile.job_title ?? "").trim().toLowerCase();
  return (RESTRICTION_WRITE_JOB_TITLES as readonly string[]).includes(normalized);
}

export function formatTermDisplayName(
  termName: string,
  sessionLabel?: string | null
): string {
  const base =
    termName === "first"
      ? "First Term"
      : termName === "second"
        ? "Second Term"
        : termName === "third"
          ? "Third Term"
          : termName;
  return sessionLabel ? `${base} (${sessionLabel})` : base;
}

export function getRestrictionReasonTemplates(termLabel: string): string[] {
  return [
    `Outstanding school fees for ${termLabel}. Please contact the school office.`,
    `School fees clearance pending for ${termLabel}. Please visit or call the school office.`,
    `Administrative clearance required for ${termLabel} results. Please contact school management.`,
  ];
}

export interface SchoolContactPhone {
  display: string;
  href: string;
}

export function getSchoolContactPhones(): SchoolContactPhone[] {
  return SCHOOL_SEO_DATA.phones.map((raw) => {
    const local = raw.startsWith("+234") ? `0${raw.slice(4)}` : raw;
    const formatted =
      local.length === 11
        ? `${local.slice(0, 4)} ${local.slice(4, 7)} ${local.slice(7)}`
        : local;
    return {
      display: formatted,
      href: `tel:${local}`,
    };
  });
}

export const createRestrictionSchema = z.object({
  studentId: z.string().uuid("Invalid student ID"),
  termId: z.string().uuid("Invalid term ID"),
  reason: z
    .string()
    .trim()
    .min(
      MIN_RESTRICTION_REASON_LENGTH,
      `Reason must be at least ${MIN_RESTRICTION_REASON_LENGTH} characters.`
    )
    .max(
      MAX_RESTRICTION_REASON_LENGTH,
      `Reason cannot exceed ${MAX_RESTRICTION_REASON_LENGTH} characters.`
    ),
  source: z.enum(RESTRICTION_SOURCES).optional().default("manual"),
});

export type CreateRestrictionInput = z.input<typeof createRestrictionSchema>;

export const bulkCreateRestrictionsSchema = z.object({
  studentIds: z
    .array(z.string().uuid("Invalid student ID"))
    .min(1, "Select at least one student.")
    .max(200, "Cannot restrict more than 200 students in a single batch."),
  termId: z.string().uuid("Invalid term ID"),
  reason: z
    .string()
    .trim()
    .min(
      MIN_RESTRICTION_REASON_LENGTH,
      `Reason must be at least ${MIN_RESTRICTION_REASON_LENGTH} characters.`
    )
    .max(
      MAX_RESTRICTION_REASON_LENGTH,
      `Reason cannot exceed ${MAX_RESTRICTION_REASON_LENGTH} characters.`
    ),
  source: z.enum(RESTRICTION_SOURCES).optional().default("manual"),
});

export type BulkCreateRestrictionsInput = z.input<typeof bulkCreateRestrictionsSchema>;

export const liftRestrictionSchema = z.object({
  restrictionId: z.string().uuid("Invalid restriction ID"),
  liftNote: z
    .string()
    .trim()
    .max(
      MAX_LIFT_NOTE_LENGTH,
      `Lift note cannot exceed ${MAX_LIFT_NOTE_LENGTH} characters.`
    )
    .optional(),
});

export type LiftRestrictionInput = z.input<typeof liftRestrictionSchema>;
