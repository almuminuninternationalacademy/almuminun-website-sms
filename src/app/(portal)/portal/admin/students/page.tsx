import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { StudentOnboardingManager } from "@/components/admin/student-onboarding-manager";

export const metadata: Metadata = {
  title: "Student Onboarding & Admissions | Al-Muminun School",
  description: "Admit students individually or in bulk with atomic immutable admission number generation.",
};

export default async function AdminStudentsPage() {
  await requireRole(["admin"]);
  const supabase = await createClient();

  // Parallel fetch: active term, classes, and students with enrollments & linked parents
  const [{ data: currentTerm }, { data: rawClasses }, { data: rawStudents }] = await Promise.all([
    supabase.from("terms").select("id").eq("is_current", true).maybeSingle(),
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
    };
  });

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
      />
    </div>
  );
}
