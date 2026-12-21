import type { Metadata } from "next";
import { requireAuth } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { fetchActiveStudentsForClass } from "@/lib/students/active-query";
import { RemarksManager, type StudentRemarkItem } from "@/components/teacher/remarks-manager";
import { getClassReportCardsData } from "@/lib/reports/actions";
import {
  buildClassBroadsheet,
  type BroadsheetPerformanceSummary,
  type ClassBroadsheetData,
} from "@/lib/reports/broadsheet";
import { Card } from "@/components/ui/card";
import { ShieldAlert } from "lucide-react";

export const metadata: Metadata = {
  title: "Term Remarks | Teacher Workspace",
  description: "Form Master terminal report remarks management.",
};

interface PageProps {
  searchParams: Promise<{ classId?: string; drafts?: string }>;
}

export default async function TeacherRemarksPage({ searchParams }: PageProps) {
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
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Form Master Term Remarks</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Constructive terminal conduct remarks.
          </p>
        </div>
        <Card className="border-border/70 p-8 text-center space-y-3">
          <ShieldAlert className="h-10 w-10 text-amber-500 mx-auto" />
          <h2 className="text-sm font-bold">Form Master Role Required</h2>
          <p className="text-xs text-muted-foreground max-w-md mx-auto">
            You are not assigned as a Form Master for the active term ({((currentTerm.sessions as { label: string } | null)?.label)} • {currentTerm.name.toUpperCase()} TERM). Form teacher terminal remarks are exclusively entered by assigned Form Masters.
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

  // 5. Query active students in class
  const students = await fetchActiveStudentsForClass(supabase, classId);

  // 6. Query existing remarks & class broadsheet data (submitted-only by default)
  const includeDrafts = params.drafts === "1";
  const [{ data: remarksRows }, { data: cts }, broadsheetResult] = await Promise.all([
    supabase
      .from("class_term_remarks")
      .select("student_id, form_teacher_remark, admin_comment")
      .eq("class_id", classId)
      .eq("term_id", currentTerm.id),
    supabase
      .from("class_term_status")
      .select("status")
      .eq("class_id", classId)
      .eq("term_id", currentTerm.id)
      .maybeSingle(),
    getClassReportCardsData(classId, currentTerm.id, { includeDrafts })
      .then((calc) => ({
        data: calc ? buildClassBroadsheet(calc, { includesDrafts: includeDrafts }) : null,
        error: null as string | null,
      }))
      .catch((err: unknown) => ({
        data: null as ClassBroadsheetData | null,
        error: err instanceof Error ? err.message : "Failed to load class broadsheet.",
      })),
  ]);

  const broadsheet = broadsheetResult.data;
  const broadsheetError = broadsheetResult.error;

  const perfByStudentId = new Map<string, BroadsheetPerformanceSummary>();
  for (const r of broadsheet?.rows ?? []) {
    perfByStudentId.set(r.studentId, {
      enrolledSubjectCount: r.enrolledSubjectCount,
      totalObtained: r.totalObtained,
      totalObtainable: r.totalObtainable,
      percentage: r.percentage,
      grade: r.grade,
      remark: r.remark,
      positionOrdinal: r.positionOrdinal,
      rank: r.rank,
    });
  }

  const remarksMap = new Map<string, { ft: string | null; admin: string | null }>();
  (remarksRows ?? []).forEach((r) => {
    remarksMap.set(r.student_id, {
      ft: r.form_teacher_remark,
      admin: r.admin_comment,
    });
  });

  const isPublished = cts?.status === "published";

  const studentList: StudentRemarkItem[] = (students ?? []).map((s) => ({
    student_id: s.id,
    admission_number: s.admission_number,
    full_name: s.full_name,
    form_teacher_remark: remarksMap.get(s.id)?.ft ?? null,
    admin_comment: remarksMap.get(s.id)?.admin ?? null,
    performanceSummary: perfByStudentId.get(s.id),
  }));

  const broadsheetFullViewHref = `/portal/teacher/broadsheet?classId=${classId}${
    includeDrafts ? "&drafts=1" : ""
  }`;
  const broadsheetDraftToggleHref = includeDrafts
    ? `?classId=${classId}`
    : `?classId=${classId}&drafts=1`;

  const sessionLabel = (currentTerm.sessions as { label: string } | null)?.label ?? "Current Session";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Form Master Term Remarks</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Write constructive behavioral, academic, and pastoral remarks for report cards.
        </p>
      </div>

      <RemarksManager
        classId={classData.id}
        className={classData.name}
        academicSection={classData.academic_section}
        termId={currentTerm.id}
        termName={currentTerm.name}
        sessionLabel={sessionLabel}
        isPublished={isPublished}
        students={studentList}
        broadsheet={broadsheet}
        broadsheetFullViewHref={broadsheetFullViewHref}
        broadsheetDraftToggleHref={broadsheetDraftToggleHref}
        broadsheetError={broadsheetError}
      />
    </div>
  );
}
