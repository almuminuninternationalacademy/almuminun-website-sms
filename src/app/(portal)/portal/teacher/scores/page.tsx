import type { Metadata } from "next";
import { requireAuth } from "@/lib/auth/session";
import { getWorkspaceContext } from "@/lib/portal/workspaces.server";
import { createClient } from "@/lib/supabase/server";
import {
  buildEnrolledStudentScores,
  resolveActiveAssignment,
  type RawEnrollmentRow,
} from "@/lib/teacher/scores-data";
import { isMissingStatusSchemaError } from "@/lib/students/active-query";
import {
  ScoreSheetManager,
  type AssignmentOption,
  type AssignmentSummary,
} from "@/components/teacher/score-sheet-manager";
import { Card } from "@/components/ui/card";
import { ShieldAlert } from "lucide-react";

export const metadata: Metadata = {
  title: "Score Entry (CA & Exam) | Teacher Workspace",
  description: "Continuous assessment and terminal exam score management.",
};

interface PageProps {
  searchParams: Promise<{ assignment?: string }>;
}

type AcademicSection = "primary" | "jss" | "sss" | "daarul_quran";

export default async function TeacherScoresPage({ searchParams }: PageProps) {
  const supabase = await createClient();

  // Wave 1: Parallelize request-cached auth/workspace resolution, searchParams, and active term lookup
  const [{ user, profile }, { workspaces }, params, { data: currentTerm }] =
    await Promise.all([
      requireAuth(),
      getWorkspaceContext(),
      searchParams,
      supabase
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
        .single(),
    ]);

  if (!currentTerm) {
    return (
      <Card className="border-border/70 p-8 text-center text-xs text-muted-foreground">
        No active academic session or term configured. Please contact an administrator.
      </Card>
    );
  }

  // Wave 2: Fetch lightweight assignment list for switcher pills & active assignment resolution
  const isAdmin = profile.role === "admin";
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

  const validAssignments = (rawAssignments ?? [])
    .map((a) => {
      const cls = a.classes as {
        id: string;
        name: string;
        academic_section: AcademicSection;
      } | null;
      const secSub = a.section_subjects as {
        id: string;
        code: string;
        subjects: { name: string } | null;
      } | null;
      if (!cls || !secSub) return null;
      return {
        id: a.id,
        is_submitted: a.is_submitted,
        submitted_at: a.submitted_at,
        cls,
        secSub,
      };
    })
    .filter((a): a is NonNullable<typeof a> => a !== null);

  if (validAssignments.length === 0) {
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

  const assignmentSummaries: AssignmentSummary[] = validAssignments.map((a) => ({
    id: a.id,
    class_name: a.cls.name,
    subject_code: a.secSub.code,
    is_submitted: a.is_submitted,
  }));

  const activeRaw = resolveActiveAssignment(validAssignments, params.assignment);
  const sessionLabel =
    (currentTerm.sessions as { label: string } | null)?.label ?? "Current Session";

  let activeAssignment: AssignmentOption | null = null;

  if (activeRaw) {
    // Wave 3: Fetch publish status, enrolled active students, and existing scores ONLY for the active assignment in parallel
    const [{ data: cts }, enrollmentsRes, { data: scores }] =
      await Promise.all([
        supabase
          .from("class_term_status")
          .select("status")
          .eq("class_id", activeRaw.cls.id)
          .eq("term_id", currentTerm.id)
          .maybeSingle(),
        supabase
          .from("student_subject_enrollments")
          .select(`
            student_id,
            students (
              id,
              admission_number,
              full_name,
              status
            )
          `)
          .eq("section_subject_id", activeRaw.secSub.id)
          .eq("class_id", activeRaw.cls.id)
          .eq("term_id", currentTerm.id)
          .eq("is_active", true),
        supabase
          .from("subject_scores")
          .select("student_id, ca1, ca2, exam, total, remark")
          .eq("section_subject_id", activeRaw.secSub.id)
          .eq("term_id", currentTerm.id),
      ]);

    let enrollments: RawEnrollmentRow[] = (enrollmentsRes.data ?? []) as RawEnrollmentRow[];
    if (isMissingStatusSchemaError(enrollmentsRes.error)) {
      const fb = await supabase
        .from("student_subject_enrollments")
        .select(`
          student_id,
          students (
            id,
            admission_number,
            full_name
          )
        `)
        .eq("section_subject_id", activeRaw.secSub.id)
        .eq("class_id", activeRaw.cls.id)
        .eq("term_id", currentTerm.id)
        .eq("is_active", true);
      enrollments = (fb.data ?? []) as RawEnrollmentRow[];
    }

    activeAssignment = {
      id: activeRaw.id,
      class_id: activeRaw.cls.id,
      class_name: activeRaw.cls.name,
      academic_section: activeRaw.cls.academic_section,
      section_subject_id: activeRaw.secSub.id,
      subject_code: activeRaw.secSub.code,
      subject_name: activeRaw.secSub.subjects?.name ?? activeRaw.secSub.code,
      is_submitted: activeRaw.is_submitted,
      submitted_at: activeRaw.submitted_at,
      term_id: currentTerm.id,
      term_name: currentTerm.name,
      session_label: sessionLabel,
      students: buildEnrolledStudentScores(enrollments, scores),
      is_published: cts?.status === "published",
    };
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
        assignments={assignmentSummaries}
        activeAssignment={activeAssignment}
      />
    </div>
  );
}
