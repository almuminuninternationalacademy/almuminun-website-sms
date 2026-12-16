import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { isDevStudentDeleteEnabled } from "@/lib/admin/feature-flags";
import {
  canManageResultRestrictions,
  formatTermDisplayName,
} from "@/lib/restrictions/schema";
import {
  canManageStudentStatus,
  normalizeStudentStatus,
} from "@/lib/students/status";
import { isMissingStatusSchemaError } from "@/lib/students/active-query";
import type {
  ActiveRestrictionSummary,
  RestrictionTermOption,
} from "@/components/admin/restrictions/student-restriction-dialogs";
import { StudentOnboardingManager } from "@/components/admin/student-onboarding-manager";

export const metadata: Metadata = {
  title: "Student Onboarding & Admissions | Al-Muminun School",
  description: "Admit students individually or in bulk with atomic immutable admission number generation.",
};

export default async function AdminStudentsPage() {
  const { profile } = await requireRole(["admin"]);
  const supabase = await createClient();

  // Parallel fetch: terms, classes, and students with status, enrollments & linked parents
  const [{ data: allTermsRaw }, { data: rawClasses }, studentsRes] = await Promise.all([
    supabase
      .from("terms")
      .select("id, name, is_current, sessions(label)")
      .order("is_current", { ascending: false }),
    supabase
      .from("classes")
      .select("id, name, academic_section")
      .order("name", { ascending: true }),
    supabase
      .from("students")
      .select(`
        id,
        admission_number,
        full_name,
        enrollment_year,
        class_id,
        status,
        status_reason,
        classes (
          name,
          academic_section
        ),
        student_subject_enrollments (
          id,
          term_id,
          is_active
        ),
        parent_students (
          parent_id,
          relationship,
          profiles:parent_id (
            full_name
          )
        )
      `)
      .order("created_at", { ascending: false }),
  ]);

  let rawStudents = studentsRes.data as Array<{
    id: string;
    admission_number: string;
    full_name: string;
    enrollment_year: number;
    class_id: string | null;
    status?: string | null;
    status_reason?: string | null;
    classes: unknown;
    student_subject_enrollments: unknown;
    parent_students: unknown;
  }> | null;

  if (isMissingStatusSchemaError(studentsRes.error)) {
    const fb = await supabase
      .from("students")
      .select(`
        id,
        admission_number,
        full_name,
        enrollment_year,
        class_id,
        classes (
          name,
          academic_section
        ),
        student_subject_enrollments (
          id,
          term_id,
          is_active
        ),
        parent_students (
          parent_id,
          relationship,
          profiles:parent_id (
            full_name
          )
        )
      `)
      .order("created_at", { ascending: false });
    rawStudents = fb.data as typeof rawStudents;
  }

  const terms: RestrictionTermOption[] = (allTermsRaw ?? []).map((t) => {
    const sess = Array.isArray(t.sessions) ? t.sessions[0] : t.sessions;
    return {
      id: t.id,
      name: t.name,
      sessionLabel: sess?.label ?? "",
      isCurrent: t.is_current,
    };
  });
  const currentTerm = terms.find((t) => t.isCurrent) ?? null;

  const activeRestrictionByStudentId = new Map<string, ActiveRestrictionSummary>();
  if (currentTerm) {
    const { data: activeRestrictions } = await supabase
      .from("result_restrictions")
      .select("id, student_id, term_id, reason, restricted_at")
      .eq("term_id", currentTerm.id)
      .eq("status", "active");

    const currentTermLabel = formatTermDisplayName(currentTerm.name, currentTerm.sessionLabel);
    for (const r of activeRestrictions ?? []) {
      activeRestrictionByStudentId.set(r.student_id, {
        id: r.id,
        studentId: r.student_id,
        termId: r.term_id,
        termLabel: currentTermLabel,
        reason: r.reason,
        restrictedAt: r.restricted_at,
      });
    }
  }

  type RawStudentType = NonNullable<typeof rawStudents>[number];
  const students = (rawStudents ?? []).map((s: RawStudentType) => {
    const cls = s.classes as { name: string; academic_section: string } | null;
    const rawEnrollments = (s.student_subject_enrollments ?? []) as Array<{
      id: string;
      term_id: string;
      is_active: boolean;
    }>;
    const activeTermEnrollments = currentTerm
      ? rawEnrollments.filter((e) => e.term_id === currentTerm.id && e.is_active)
      : rawEnrollments.filter((e) => e.is_active);
    const rawParentLinks = (s.parent_students ?? []) as unknown as Array<{
      parent_id: string;
      relationship: string | null;
      profiles: { full_name: string } | Array<{ full_name: string }> | null;
    }>;
    return {
      id: s.id,
      admission_number: s.admission_number,
      full_name: s.full_name,
      enrollment_year: s.enrollment_year,
      class_name: cls?.name ?? null,
      academic_section: cls?.academic_section ?? null,
      enrolled_subject_count: activeTermEnrollments.length,
      linked_parents: rawParentLinks.map((pl) => {
        const prof = Array.isArray(pl.profiles) ? pl.profiles[0] : pl.profiles;
        return {
          parentId: pl.parent_id,
          fullName: prof?.full_name ?? "Parent",
          relationship: pl.relationship ?? "parent",
        };
      }),
      active_restriction: activeRestrictionByStudentId.get(s.id) ?? null,
      status: normalizeStudentStatus(s.status),
      status_reason: s.status_reason ?? null,
    };
  });

  const canManageRestrictions = canManageResultRestrictions(profile);
  const canManageStatus = canManageStudentStatus(profile);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Student Admissions & Directory</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Atomic admission number scheme (ALM/YYYY/XXXX) with automatic enrollment into teacher-assigned class subjects.
        </p>
      </div>

      <StudentOnboardingManager
        classes={rawClasses ?? []}
        students={students}
        currentYear={new Date().getFullYear()}
        allowDevStudentDelete={isDevStudentDeleteEnabled()}
        canManageRestrictions={canManageRestrictions}
        canManageStatus={canManageStatus}
        terms={terms}
      />
    </div>
  );
}
