import type { Database } from "@/lib/supabase/database.types";

type UserRole = Database["public"]["Enums"]["user_role"];
type AcademicSection = Database["public"]["Enums"]["academic_section"];
type AdminSectionScope = Database["public"]["Enums"]["admin_section_scope"];
type TermName = Database["public"]["Enums"]["term_name"];

export type StaffAssignmentStatus =
  | "assigned"
  | "admin_only"
  | "unassigned"
  | "no_active_term"
  | "parent";

export interface StaffAssignmentSummary {
  status: StaffAssignmentStatus;
  badgeLabel: string;
  description: string;
  totalTeachingAssignments: number;
}

export function formatAcademicSection(section: AcademicSection | string | null | undefined): string {
  switch (section) {
    case "primary":
      return "Primary & Nursery";
    case "jss":
      return "Junior Secondary (JSS)";
    case "sss":
      return "Senior Secondary (SSS)";
    case "daarul_quran":
      return "Daarul-Qur'an";
    default:
      return "—";
  }
}

export function formatAdminScope(scope: AdminSectionScope | null | undefined): string {
  switch (scope) {
    case "primary":
      return "Primary Section (Head of Primary)";
    case "secondary":
      return "Secondary Section (Principal — JSS & SSS)";
    case "daarul_quran":
      return "Daarul-Qur'an Section (Head of Daarul-Qur'an)";
    default:
      return "Full Access (All Sections)";
  }
}

export function formatTermName(term: TermName | string | null | undefined): string {
  switch (term) {
    case "first":
      return "1st Term";
    case "second":
      return "2nd Term";
    case "third":
      return "3rd Term";
    default:
      return "—";
  }
}

export function formatRoleLabel(role: UserRole): string {
  switch (role) {
    case "admin":
      return "Administrator";
    case "teacher":
      return "Teacher";
    case "parent":
      return "Parent / Guardian";
  }
}

export type SubjectAssignmentStatus =
  | "not_started"
  | "draft"
  | "submitted"
  | "published";

export function computeSubjectAssignmentStatus(params: {
  isSubmitted: boolean;
  isClassPublished: boolean;
  hasDraftScores: boolean;
}): SubjectAssignmentStatus {
  if (params.isClassPublished) return "published";
  if (params.isSubmitted) return "submitted";
  if (params.hasDraftScores) return "draft";
  return "not_started";
}

export function formatSubjectAssignmentStatus(status: SubjectAssignmentStatus): string {
  switch (status) {
    case "published":
      return "Published";
    case "submitted":
      return "Submitted & Locked";
    case "draft":
      return "Draft";
    case "not_started":
      return "Not Started";
  }
}

export function formatProfileDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-NG", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
}

export function computeStaffAssignmentSummary(params: {
  role: UserRole;
  hasActiveTerm: boolean;
  formMasterCount: number;
  subjectAssignmentCount: number;
}): StaffAssignmentSummary {
  const { role, hasActiveTerm, formMasterCount, subjectAssignmentCount } = params;
  const totalTeachingAssignments = formMasterCount + subjectAssignmentCount;

  if (role === "parent") {
    return {
      status: "parent",
      badgeLabel: "Parent Account",
      description: "Linked to student academic records and attendance.",
      totalTeachingAssignments: 0,
    };
  }

  if (!hasActiveTerm) {
    return {
      status: "no_active_term",
      badgeLabel: role === "admin" ? "Admin (No Active Term)" : "No Active Term",
      description:
        "No academic term is currently marked active. Term assignments will appear once an active term is configured.",
      totalTeachingAssignments: 0,
    };
  }

  const parts: string[] = [];
  if (formMasterCount > 0) {
    parts.push(`Form Master for ${formMasterCount} ${formMasterCount === 1 ? "class" : "classes"}`);
  }
  if (subjectAssignmentCount > 0) {
    parts.push(
      `Subject Teacher for ${subjectAssignmentCount} ${subjectAssignmentCount === 1 ? "subject" : "subjects"}`
    );
  }

  if (role === "admin") {
    if (totalTeachingAssignments > 0) {
      return {
        status: "assigned",
        badgeLabel: "Admin + Assigned",
        description: `Active administrative privileges plus ${parts.join(" and ")} this term.`,
        totalTeachingAssignments,
      };
    }
    return {
      status: "admin_only",
      badgeLabel: "Administrative Role",
      description:
        "Active administrative access with no Form Master or Subject Teacher class assignments this term.",
      totalTeachingAssignments: 0,
    };
  }

  if (totalTeachingAssignments > 0) {
    return {
      status: "assigned",
      badgeLabel: "Assigned",
      description: `Currently assigned as ${parts.join(" and ")} for the active term.`,
      totalTeachingAssignments,
    };
  }

  return {
    status: "unassigned",
    badgeLabel: "Not Yet Assigned",
    description:
      "You have not been assigned a Form Master class or subject teaching load for the active term yet. Please contact the school administrator.",
    totalTeachingAssignments: 0,
  };
}
