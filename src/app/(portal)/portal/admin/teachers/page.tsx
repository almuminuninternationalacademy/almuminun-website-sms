import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { TeacherManager } from "@/components/admin/teacher-manager";

export const metadata: Metadata = {
  title: "Teacher Management & Assignments | Al-Muminun School",
  description:
    "Provision teachers and manage per-term Form Master and Subject Teacher assignments.",
};

export default async function AdminTeachersPage() {
  const { profile } = await requireRole(["admin"]);
  const supabase = await createClient();

  // Round 1 (parallel): active term, staff roster, classes, active section_subjects
  const [termRes, teachersRes, classesRes, sectionSubjectsRes] = await Promise.all([
    supabase
      .from("terms")
      .select("id, name, session_id, sessions(label)")
      .eq("is_current", true)
      .maybeSingle(),
    supabase
      .from("profiles")
      .select("id, full_name, role, job_title, section_scope")
      .in("role", ["teacher", "admin"])
      .order("full_name", { ascending: true }),
    supabase
      .from("classes")
      .select("id, name, academic_section")
      .order("name", { ascending: true }),
    supabase
      .from("section_subjects")
      .select(`
        id,
        code,
        academic_section,
        subjects (
          name
        )
      `)
      .eq("is_active", true)
      .order("code", { ascending: true }),
  ]);

  const currentTerm = termRes.data;
  const rawTeachers = teachersRes.data;
  const rawClasses = classesRes.data;
  const rawSectionSubjects = sectionSubjectsRes.data;

  type RawSecSubj = NonNullable<typeof rawSectionSubjects>[number];
  const sectionSubjects = (rawSectionSubjects ?? []).map((ss: RawSecSubj) => ({
    id: ss.id,
    code: ss.code,
    academic_section: ss.academic_section,
    subject_name: (ss.subjects as { name: string })?.name ?? "Subject",
  }));

  type FormMasterRecord = {
    id: string;
    teacher_id: string;
    class_id: string;
    term_id: string;
    teacher_name: string;
    class_name: string;
  };
  let formMasters: FormMasterRecord[] = [];

  type SubjectTeacherRecord = {
    id: string;
    teacher_id: string;
    section_subject_id: string;
    class_id: string;
    term_id: string;
    teacher_name: string;
    class_name: string;
    subject_code: string;
    subject_name: string;
    is_submitted: boolean;
  };
  let subjectTeachers: SubjectTeacherRecord[] = [];
  let publishedClassIds: string[] = [];

  if (currentTerm) {
    // Round 2 (parallel): Form Masters, Subject Teachers (with is_submitted), and Published classes
    const [fmRes, stRes, ctsRes] = await Promise.all([
      supabase
        .from("class_teachers")
        .select(`
          id,
          teacher_id,
          class_id,
          term_id,
          profiles (
            full_name
          ),
          classes (
            name
          )
        `)
        .eq("term_id", currentTerm.id),
      supabase
        .from("teacher_subject_assignments")
        .select(`
          id,
          teacher_id,
          section_subject_id,
          class_id,
          term_id,
          is_submitted,
          profiles:profiles!teacher_subject_assignments_teacher_id_fkey (
            full_name
          ),
          classes (
            name
          ),
          section_subjects (
            code,
            subjects (
              name
            )
          )
        `)
        .eq("term_id", currentTerm.id),
      supabase
        .from("class_term_status")
        .select("class_id")
        .eq("term_id", currentTerm.id)
        .eq("status", "published"),
    ]);

    type RawFMType = NonNullable<typeof fmRes.data>[number];
    formMasters = (fmRes.data ?? []).map((fm: RawFMType) => ({
      id: fm.id,
      teacher_id: fm.teacher_id,
      class_id: fm.class_id,
      term_id: fm.term_id,
      teacher_name: (fm.profiles as { full_name: string })?.full_name ?? "Unknown",
      class_name: (fm.classes as { name: string })?.name ?? "Unknown",
    }));

    type RawSTType = NonNullable<typeof stRes.data>[number];
    subjectTeachers = (stRes.data ?? []).map((st: RawSTType) => {
      const secSub = st.section_subjects as {
        code: string;
        subjects: { name: string };
      } | null;
      return {
        id: st.id,
        teacher_id: st.teacher_id,
        section_subject_id: st.section_subject_id,
        class_id: st.class_id,
        term_id: st.term_id,
        teacher_name:
          (st.profiles as { full_name: string } | null)?.full_name ?? "Unknown",
        class_name: (st.classes as { name: string })?.name ?? "Unknown",
        subject_code: secSub?.code ?? "",
        subject_name: secSub?.subjects?.name ?? "Subject",
        is_submitted: st.is_submitted,
      };
    });

    publishedClassIds = (ctsRes.data ?? []).map((r) => r.class_id);
  }

  const sessionLabel = (currentTerm?.sessions as { label: string } | null)?.label;
  const currentTermLabel = currentTerm
    ? `${sessionLabel ? `${sessionLabel} • ` : ""}${currentTerm.name.toUpperCase()} TERM`
    : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
          Teachers &amp; Assignments
        </h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Provision teachers and assign independent Form Master and Subject Teacher
          responsibilities per term.
        </p>
      </div>

      <TeacherManager
        teachers={rawTeachers ?? []}
        classes={rawClasses ?? []}
        sectionSubjects={sectionSubjects}
        formMasters={formMasters}
        subjectTeachers={subjectTeachers}
        publishedClassIds={publishedClassIds}
        adminScope={profile.section_scope}
        currentTermId={currentTerm?.id ?? null}
        currentTermLabel={currentTermLabel}
      />
    </div>
  );
}
