import type { Metadata } from "next";
import { requireAuth } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  EnrollmentGridManager,
  type GridSubject,
  type StudentEnrollmentRow,
} from "@/components/teacher/enrollment-grid-manager";
import { Card } from "@/components/ui/card";
import { ShieldAlert } from "lucide-react";

export const metadata: Metadata = {
  title: "Subject Enrollments | Teacher Workspace",
  description: "Form Master per-student subject offering management and exemptions.",
};

interface PageProps {
  searchParams: Promise<{ classId?: string }>;
}

export default async function TeacherEnrollmentsPage({ searchParams }: PageProps) {
  const { user, profile } = await requireAuth();
  const params = await searchParams;
  const supabase = await createClient();

  // 1. Get current active term
  const { data: currentTerm } = await supabase
    .from("terms")
    .select(`
      id,
      name,
      sessions (
        id,
        label
      )
    `)
    .eq("is_current", true)
    .single();

  if (!currentTerm) {
    return (
      <Card className="border-border/70 p-8 text-center text-xs text-muted-foreground">
        No active academic session or term configured. Please contact an administrator.
      </Card>
    );
  }

  // 2. Check profile role
  const isAdmin = profile.role === "admin";

  // 3. Find Form Master assignment (prefer user's own homeroom class first, even if also an admin)
  let classId = params.classId;
  if (!classId) {
    const { data: fmRow } = await supabase
      .from("class_teachers")
      .select("class_id")
      .eq("teacher_id", user.id)
      .eq("term_id", currentTerm.id)
      .limit(1)
      .maybeSingle();

    classId = fmRow?.class_id;

    if (!classId && isAdmin) {
      const { data: firstClass } = await supabase
        .from("classes")
        .select("id")
        .limit(1)
        .single();
      classId = firstClass?.id;
    }
  }

  if (!classId) {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Subject Enrollment Matrix</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Manage subject exemptions per student.
          </p>
        </div>
        <Card className="border-border/70 p-8 text-center space-y-3">
          <ShieldAlert className="h-10 w-10 text-amber-500 mx-auto" />
          <h2 className="text-sm font-bold">Form Master Role Required</h2>
          <p className="text-xs text-muted-foreground max-w-md mx-auto">
            You are not assigned as a Form Master for the active term ({((currentTerm.sessions as { label: string } | null)?.label)} • {currentTerm.name.toUpperCase()} TERM). Managing individual subject enrollments is exclusively handled by Form Masters.
          </p>
        </Card>
      </div>
    );
  }

  // 4. Query class information
  const { data: classData } = await supabase
    .from("classes")
    .select("id, name, academic_section")
    .eq("id", classId)
    .single();

  if (!classData) {
    return (
      <Card className="border-border/70 p-8 text-center text-xs text-muted-foreground">
        Class not found.
      </Card>
    );
  }

  // 5. Query active section subjects for this academic section
  const { data: rawSubjects } = await supabase
    .from("section_subjects")
    .select(`
      id,
      code,
      subjects (
        name
      )
    `)
    .eq("academic_section", classData.academic_section)
    .eq("is_active", true)
    .order("code", { ascending: true });

  type RawSubjectType = NonNullable<typeof rawSubjects>[number];
  const gridSubjects: GridSubject[] = (rawSubjects ?? []).map((s: RawSubjectType) => {
    const sub = s.subjects as { name: string } | null;
    return {
      id: s.id,
      code: s.code,
      name: sub?.name ?? s.code,
    };
  });

  // 6. Query students in class
  const { data: rawStudents } = await supabase
    .from("students")
    .select("id, admission_number, full_name")
    .eq("class_id", classId)
    .order("full_name", { ascending: true });

  // 7. Query active enrollments for this class and term
  const { data: rawEnrollments } = await supabase
    .from("student_subject_enrollments")
    .select("student_id, section_subject_id, is_active")
    .eq("class_id", classId)
    .eq("term_id", currentTerm.id);

  const studentEnrollmentMap = new Map<string, string[]>();
  (rawEnrollments ?? []).forEach((e) => {
    if (e.is_active) {
      const list = studentEnrollmentMap.get(e.student_id) || [];
      list.push(e.section_subject_id);
      studentEnrollmentMap.set(e.student_id, list);
    }
  });

  const studentRows: StudentEnrollmentRow[] = (rawStudents ?? []).map((s) => ({
    student_id: s.id,
    admission_number: s.admission_number,
    full_name: s.full_name,
    enrolled_subject_ids: studentEnrollmentMap.get(s.id) || [],
  }));

  const sessionLabel = (currentTerm.sessions as { label: string } | null)?.label ?? "Current Session";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Subject Enrollment Matrix</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Review or modify active subject offerings for each student in your homeroom class.
        </p>
      </div>

      <EnrollmentGridManager
        classId={classData.id}
        className={classData.name}
        academicSection={classData.academic_section}
        termId={currentTerm.id}
        termName={currentTerm.name}
        sessionLabel={sessionLabel}
        subjects={gridSubjects}
        students={studentRows}
      />
    </div>
  );
}
