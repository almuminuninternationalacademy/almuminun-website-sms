import type { Metadata } from "next";
import { requireAuth } from "@/lib/auth/session";
import { getWorkspaceContext } from "@/lib/portal/workspaces.server";
import { createClient } from "@/lib/supabase/server";
import { ScoreSheetManager, type AssignmentOption } from "@/components/teacher/score-sheet-manager";
import { Card } from "@/components/ui/card";
import { ShieldAlert } from "lucide-react";

export const metadata: Metadata = {
  title: "Score Entry (CA & Exam) | Teacher Workspace",
  description: "Continuous assessment and terminal exam score management.",
};

interface PageProps {
  searchParams: Promise<{ assignment?: string }>;
}

export default async function TeacherScoresPage({ searchParams }: PageProps) {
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

  // 2. Check profile role & subject teacher workspace status
  const isAdmin = profile.role === "admin";
  const { workspaces } = await getWorkspaceContext();

  // 3. Query teacher subject assignments for active term
  let assignmentsQuery = supabase
    .from("teacher_subject_assignments")
    .select(`
      id,
      class_id,
      section_subject_id,
      teacher_id,
      is_submitted,
      submitted_at,
      classes (
        id,
        name,
        academic_section
      ),
      section_subjects (
        id,
        code,
        subjects (
          name
        )
      )
    `)
    .eq("term_id", currentTerm.id);

  // Scope to the user's own assignments whenever they are a teacher or an admin who
  // holds Subject Teacher assignments of their own.
  if (!isAdmin || workspaces.hasSubjectTeacherRole) {
    assignmentsQuery = assignmentsQuery.eq("teacher_id", user.id);
  }

  const { data: rawAssignments } = await assignmentsQuery;

  if (!rawAssignments || rawAssignments.length === 0) {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Score Entry (CA & Exam)</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Continuous assessment and examination scoresheet.
          </p>
        </div>
        <Card className="border-border/70 p-8 text-center space-y-3">
          <ShieldAlert className="h-10 w-10 text-amber-500 mx-auto" />
          <h2 className="text-sm font-bold">No Subject Assignments Found</h2>
          <p className="text-xs text-muted-foreground max-w-md mx-auto">
            You do not currently have any active subject teaching assignments for {((currentTerm.sessions as { label: string } | null)?.label)} • {currentTerm.name.toUpperCase()} TERM. Contact the school administrator to configure your teaching assignments.
          </p>
        </Card>
      </div>
    );
  }

  // 4. Build assignments list with student rosters and existing scores
  const sessionLabel = (currentTerm.sessions as { label: string } | null)?.label ?? "Current Session";

  const assignmentsList: AssignmentOption[] = [];

  for (const a of rawAssignments) {
    const cls = a.classes as { id: string; name: string; academic_section: "primary" | "jss" | "sss" } | null;
    const secSub = a.section_subjects as { id: string; code: string; subjects: { name: string } | null } | null;

    if (!cls || !secSub) continue;

    // Check class_term_status
    const { data: cts } = await supabase
      .from("class_term_status")
      .select("status")
      .eq("class_id", cls.id)
      .eq("term_id", currentTerm.id)
      .maybeSingle();

    const isPublished = cts?.status === "published";

    // Query active student enrollments for this (section_subject, class, term)
    const { data: enrollments } = await supabase
      .from("student_subject_enrollments")
      .select(`
        student_id,
        students (
          id,
          admission_number,
          full_name
        )
      `)
      .eq("section_subject_id", secSub.id)
      .eq("class_id", cls.id)
      .eq("term_id", currentTerm.id)
      .eq("is_active", true);

    // Query existing scores for this (section_subject, term)
    const { data: scores } = await supabase
      .from("subject_scores")
      .select("student_id, ca1, ca2, exam, total, remark")
      .eq("section_subject_id", secSub.id)
      .eq("term_id", currentTerm.id);

    const scoreMap = new Map<string, { ca1: number | null; ca2: number | null; exam: number | null; total: number | null; remark: string | null }>();
    (scores ?? []).forEach((sc) => {
      scoreMap.set(sc.student_id, {
        ca1: sc.ca1,
        ca2: sc.ca2,
        exam: sc.exam,
        total: sc.total,
        remark: sc.remark,
      });
    });

    type RawEnrollment = NonNullable<typeof enrollments>[number];
    const studentList = (enrollments ?? [])
      .map((e: RawEnrollment) => {
        const student = e.students as { id: string; admission_number: string; full_name: string } | null;
        if (!student) return null;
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
      .filter((s): s is NonNullable<typeof s> => s !== null)
      .sort((x, y) => x.full_name.localeCompare(y.full_name));

    assignmentsList.push({
      id: a.id,
      class_id: cls.id,
      class_name: cls.name,
      academic_section: cls.academic_section,
      section_subject_id: secSub.id,
      subject_code: secSub.code,
      subject_name: secSub.subjects?.name ?? secSub.code,
      is_submitted: a.is_submitted,
      submitted_at: a.submitted_at,
      term_id: currentTerm.id,
      term_name: currentTerm.name,
      session_label: sessionLabel,
      students: studentList,
      is_published: isPublished,
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Score Entry (CA & Exam)</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Enter continuous assessment and exam scores. Submit scores when all marks are complete to lock.
        </p>
      </div>

      <ScoreSheetManager
        assignments={assignmentsList}
        currentAssignmentId={params.assignment}
      />
    </div>
  );
}
