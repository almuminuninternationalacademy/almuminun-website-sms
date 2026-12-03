import { z } from "zod";
import { normalizeNigerianPhone } from "@/lib/auth/phone";
import type { Database } from "@/lib/supabase/database.types";

export const PARENT_RELATIONSHIPS = ["father", "mother", "guardian", "parent"] as const;
export type ParentRelationship = (typeof PARENT_RELATIONSHIPS)[number];

export const PLACEHOLDER_EMAIL_DOMAIN = "parents.almuminun.invalid";
export const PARENT_NO_EMAIL_LABEL = "No email (phone login)";

type AdminSectionScope = Database["public"]["Enums"]["admin_section_scope"] | null | undefined;
type AcademicSection = Database["public"]["Enums"]["academic_section"] | string | null | undefined;

export function isPlaceholderParentEmail(
  email: string | null | undefined,
  flag?: boolean | null
): boolean {
  if (flag === true) return true;
  if (!email) return false;
  return email.trim().toLowerCase().endsWith(`@${PLACEHOLDER_EMAIL_DOMAIN}`);
}

/**
 * Returns the real email if present and not a placeholder, otherwise null.
 * Never returns internal @parents.almuminun.invalid addresses to UI or PDFs.
 */
export function getSafeParentEmail(
  email: string | null | undefined,
  isPlaceholder?: boolean | null
): string | null {
  if (!email) return null;
  if (isPlaceholderParentEmail(email, isPlaceholder)) return null;
  const trimmed = email.trim().toLowerCase();
  return trimmed.length > 0 ? trimmed : null;
}

export function formatParentEmailDisplay(
  email: string | null | undefined,
  isPlaceholder?: boolean | null
): string {
  return getSafeParentEmail(email, isPlaceholder) ?? PARENT_NO_EMAIL_LABEL;
}

export function isAuthUserBanned(bannedUntil: string | null | undefined): boolean {
  if (!bannedUntil) return false;
  const ts = new Date(bannedUntil).getTime();
  if (Number.isNaN(ts)) return false;
  return ts > new Date().getTime();
}

export function formatRelationshipLabel(rel: string | null | undefined): string {
  switch ((rel ?? "").trim().toLowerCase()) {
    case "father":
      return "Father";
    case "mother":
      return "Mother";
    case "guardian":
      return "Guardian";
    case "parent":
    case "parent/guardian":
      return "Parent";
    default:
      return rel?.trim() || "Parent";
  }
}

export function normalizeRelationship(rel: string | null | undefined): ParentRelationship {
  const lowered = (rel ?? "").trim().toLowerCase();
  if (lowered === "father") return "father";
  if (lowered === "mother") return "mother";
  if (lowered === "guardian") return "guardian";
  return "parent";
}

/**
 * Pure mirror of Postgres admin_can_access_section(p_section_scope, p_academic_section).
 */
export function canAdminAccessAcademicSection(
  sectionScope: AdminSectionScope,
  academicSection: AcademicSection
): boolean {
  if (sectionScope === null || sectionScope === undefined) {
    return true;
  }
  if (!academicSection) {
    return false;
  }
  if (sectionScope === "primary") return academicSection === "primary";
  if (sectionScope === "secondary") {
    return academicSection === "jss" || academicSection === "sss";
  }
  if (sectionScope === "daarul_quran") return academicSection === "daarul_quran";
  return false;
}

export const relationshipSchema = z.enum(PARENT_RELATIONSHIPS);

export const nigerianPhoneSchema = z
  .string()
  .trim()
  .min(1, "Phone number is required.")
  .refine((val) => normalizeNigerianPhone(val) !== null, {
    message: "Enter a valid Nigerian phone number (e.g. 08031234567 or +2348031234567).",
  });

export const optionalEmailSchema = z
  .string()
  .trim()
  .optional()
  .or(z.literal(""))
  .refine(
    (val) => {
      if (!val || val.trim() === "") return true;
      return z.string().email().safeParse(val.trim()).success;
    },
    { message: "Enter a valid email address." }
  )
  .refine(
    (val) => {
      if (!val || val.trim() === "") return true;
      return !val.trim().toLowerCase().endsWith(`@${PLACEHOLDER_EMAIL_DOMAIN}`);
    },
    { message: "This email domain is reserved for internal system use." }
  );

export const studentLinkItemSchema = z.object({
  studentId: z.string().uuid("Invalid student ID."),
  relationship: relationshipSchema,
});

export const createParentWithLinksSchema = z.object({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters.").max(120),
  phone: nigerianPhoneSchema,
  email: optionalEmailSchema,
  links: z.array(studentLinkItemSchema).default([]),
});

export const linkStudentsToParentSchema = z.object({
  parentId: z.string().uuid("Invalid parent ID."),
  links: z.array(studentLinkItemSchema).min(1, "Select at least one student to link."),
});

export const unlinkStudentSchema = z.object({
  parentId: z.string().uuid("Invalid parent ID."),
  studentId: z.string().uuid("Invalid student ID."),
});

export const updateLinkRelationshipSchema = z.object({
  parentId: z.string().uuid("Invalid parent ID."),
  studentId: z.string().uuid("Invalid student ID."),
  relationship: relationshipSchema,
});

export const updateParentDetailsSchema = z.object({
  parentId: z.string().uuid("Invalid parent ID."),
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters.").max(120),
  phone: nigerianPhoneSchema,
  email: optionalEmailSchema,
});

export type CreateParentWithLinksInput = z.infer<typeof createParentWithLinksSchema>;
export type UpdateParentDetailsInput = z.infer<typeof updateParentDetailsSchema>;
