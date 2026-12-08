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

  // 5. Query ONLY subjects that have an assigned Subject Teacher for this class & active term
  const { data: rawAssignedSubjects } = await supabase
    .from("teacher_subject_assignments")
    .select(`
      section_subject_id,
      profiles:profiles!teacher_subject_assignments_teacher_id_fkey (
        full_name
      ),
      section_subjects (
        id,
        code,
        subjects (
          name
        )
      )
    `)
    .eq("class_id", classId)
    .eq("term_id", currentTerm.id);

  const gridSubjects: GridSubject[] = [];
  for (const row of rawAssignedSubjects ?? []) {
    const secSub = Array.isArray(row.section_subjects)
      ? row.section_subjects[0]
      : row.section_subjects;
    if (!secSub) continue;
    const sub = Array.isArray(secSub.subjects) ? secSub.subjects[0] : secSub.subjects;
    const teacher = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    gridSubjects.push({
      id: secSub.id,
      code: secSub.code,
      name: sub?.name ?? secSub.code,
      teacherName: teacher?.full_name ?? undefined,
    });
  }
  gridSubjects.sort((a, b) => a.code.localeCompare(b.code));

  const assignedSubjectIds = new Set(gridSubjects.map((s) => s.id));

  // 6. Query students in class & active enrollments in parallel
  const [{ data: rawStudents }, { data: rawEnrollments }] = await Promise.all([
    supabase
      .from("students")
      .select("id, admission_number, full_name")
      .eq("class_id", classId)
      .order("full_name", { ascending: true }),
    supabase
      .from("student_subject_enrollments")
      .select("student_id, section_subject_id, is_active")
      .eq("class_id", classId)
      .eq("term_id", currentTerm.id),
  ]);

  const studentEnrollmentMap = new Map<string, string[]>();
  (rawEnrollments ?? []).forEach((e) => {
    if (e.is_active && assignedSubjectIds.has(e.section_subject_id)) {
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
