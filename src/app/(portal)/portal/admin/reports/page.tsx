import type { Metadata } from "next";
import Link from "next/link";
import { requireRole, getCurrentProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { fetchActiveStudentsForClass } from "@/lib/students/active-query";
import {
  RemarksReviewManager,
  type StudentReviewItem,
  type ClassSubjectAssignmentItem,
} from "@/components/admin/remarks-review-manager";
import { TermPublishingCard } from "@/components/admin/term-publishing-card";
import { getClassReportCardsData } from "@/lib/reports/actions";
import {
  buildClassBroadsheet,
  type BroadsheetPerformanceSummary,
  type ClassBroadsheetData,
} from "@/lib/reports/broadsheet";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "Publishing & Report Cards | Admin Portal",
  description: "Publish term results, print official student report cards, and review teacher comments.",
};

interface PageProps {
  searchParams: Promise<{ classId?: string; drafts?: string }>;
}

export default async function AdminReportsPage({ searchParams }: PageProps) {
  await requireRole(["admin"]);
  const profile = await getCurrentProfile();
  const params = await searchParams;
  const supabase = await createClient();

  // 1. Get current active term (with graceful fallback if migration 027 is pending)
  let currentTermRes = await supabase
    .from("terms")
    .select(`
      id,
      name,
      starts_on,
      ends_on,
      next_term_begins,
      sessions (
        id,
        label
      )
    `)
    .eq("is_current", true)
    .single();

  if (currentTermRes.error && currentTermRes.error.message.includes("next_term_begins")) {
    const fb = await supabase
      .from("terms")
      .select(`
        id,
        name,
        starts_on,
        ends_on,
        sessions (
          id,
          label
        )
      `)
      .eq("is_current", true)
      .single();
    currentTermRes = fb as unknown as typeof currentTermRes;
  }

  const currentTerm = currentTermRes.data;

  if (!currentTerm) {
    return (
      <Card className="border-border/70 p-8 text-center text-xs text-muted-foreground">
        No active academic session or term configured. Please switch or create an active term in Sessions manager.
      </Card>
    );
  }

  // 2. Query classes matching admin section scope
  let classesQuery = supabase
    .from("classes")
    .select("id, name, academic_section")
    .order("name", { ascending: true });

  if (profile?.section_scope === "primary") {
    classesQuery = classesQuery.eq("academic_section", "primary");
  } else if (profile?.section_scope === "secondary") {
    classesQuery = classesQuery.in("academic_section", ["jss", "sss"]);
  } else if (profile?.section_scope === "daarul_quran") {
    classesQuery = classesQuery.eq("academic_section", "daarul_quran");
  }

  const { data: classes } = await classesQuery;

  if (!classes || classes.length === 0) {
    return (
      <Card className="border-border/70 p-8 text-center text-xs text-muted-foreground">
        No classes found for your administrative section scope.
      </Card>
    );
  }

  // 3. Determine selected class
  const selectedClass = classes.find((c) => c.id === params.classId) || classes[0];

  // 4. Query term status for this class
  const { data: cts } = await supabase
    .from("class_term_status")
    .select("status, next_term_begins")
    .eq("class_id", selectedClass.id)
    .eq("term_id", currentTerm.id)
    .maybeSingle();

  const termStatus = cts?.status ?? "scores_pending";
  const termNextTermBegins =
    (currentTerm as { next_term_begins?: string | null }).next_term_begins ?? null;
  const nextTermBegins = termNextTermBegins ?? cts?.next_term_begins ?? null;
  const isPublished = termStatus === "published";

  // 5. Query subject assignments for this class
  const { data: rawAssignments } = await supabase
    .from("teacher_subject_assignments")
    .select(`
      id,
      teacher_id,
      is_submitted,
      submitted_at,
      profiles:profiles!teacher_subject_assignments_teacher_id_fkey (
        full_name
      ),
      section_subjects (
        code,
        subjects (
          name
        )
      )
    `)
    .eq("class_id", selectedClass.id)
    .eq("term_id", currentTerm.id);

  type RawAssignmentType = NonNullable<typeof rawAssignments>[number];
  const assignments: ClassSubjectAssignmentItem[] = (rawAssignments ?? []).map((a: RawAssignmentType) => {
    const secSub = a.section_subjects as { code: string; subjects: { name: string } | null } | null;
    const prof = a.profiles as { full_name: string } | null;
    return {
      id: a.id,
      teacher_id: a.teacher_id,
      teacher_name: prof?.full_name ?? "Unknown Teacher",
      subject_code: secSub?.code ?? "",
      subject_name: secSub?.subjects?.name ?? secSub?.code ?? "Subject",
      is_submitted: a.is_submitted,
      submitted_at: a.submitted_at,
    };
  });

  // 6. Query active students in class
  const rawStudents = await fetchActiveStudentsForClass(supabase, selectedClass.id);

  // 7. Query existing remarks & class broadsheet data (strictly submitted-only unless `?drafts=1`)
  const includeDrafts = params.drafts === "1";
  const [{ data: rawRemarks }, broadsheetResult] = await Promise.all([
    supabase
      .from("class_term_remarks")
      .select("student_id, form_teacher_remark, admin_comment")
      .eq("class_id", selectedClass.id)
      .eq("term_id", currentTerm.id),
    getClassReportCardsData(selectedClass.id, currentTerm.id, { includeDrafts })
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
  (rawRemarks ?? []).forEach((r) => {
    remarksMap.set(r.student_id, {
      ft: r.form_teacher_remark,
      admin: r.admin_comment,
    });
  });

  const students: StudentReviewItem[] = (rawStudents ?? []).map((s) => ({
    student_id: s.id,
    admission_number: s.admission_number,
    full_name: s.full_name,
    form_teacher_remark: remarksMap.get(s.id)?.ft ?? null,
    admin_comment: remarksMap.get(s.id)?.admin ?? null,
    performanceSummary: perfByStudentId.get(s.id),
  }));

  const broadsheetFullViewHref = `/portal/admin/reports/${selectedClass.id}/broadsheet${
    includeDrafts ? "?drafts=1" : ""
  }`;
  const broadsheetDraftToggleHref = includeDrafts
    ? `?classId=${selectedClass.id}`
    : `?classId=${selectedClass.id}&drafts=1`;

  const sessionLabel = (currentTerm.sessions as { label: string } | null)?.label ?? "Current Session";
  const sectionHeadTitle =
    selectedClass.academic_section === "primary"
      ? "Head of Primary's Comment"
      : selectedClass.academic_section === "daarul_quran"
      ? "Head of Daarul-Qur'an's Comment"
      : "Principal's Comment";

  const unsubmittedCount = assignments.filter((a) => !a.is_submitted).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Term Publishing & Report Cards</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Set resumption dates, publish terminal results, batch-print bilingual report cards, and endorse administrative remarks.
          </p>
        </div>

        {/* Phase 5 Complete Badge + Director/Admin Officer Signatures Shortcut */}
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {["director", "administration officer"].includes(
            (profile?.job_title ?? "").trim().toLowerCase()
          ) && (
            <Link
              href="/portal/admin/signatures"
              className="inline-flex items-center justify-center rounded-lg h-7 px-3 text-xs font-semibold border border-blue-300 bg-blue-50 text-blue-800 hover:bg-blue-100 dark:bg-blue-950/40 dark:text-blue-200 transition-colors"
            >
              Report Signatures &amp; Stamp
            </Link>
          )}
          <Badge variant="outline" className="text-xs bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300">
            Phase 5 • Print Engine & Publishing Active
          </Badge>
        </div>
      </div>

      {/* Class Switcher */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {classes.map((cls) => {
          const isSelected = cls.id === selectedClass.id;
          return (
            <Link
              key={cls.id}
              href={`?classId=${cls.id}`}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-all border flex items-center gap-1.5 ${
                isSelected
                  ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                  : "bg-card hover:bg-muted text-muted-foreground border-border/70"
              }`}
            >
              <span>{cls.name}</span>
              <span className="text-[10px] uppercase opacity-75 font-normal">({cls.academic_section})</span>
            </Link>
          );
        })}
      </div>

      {/* Non-blocking warning if term end date is still pending */}
      {!currentTerm.ends_on && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong>Term end date is still pending.</strong> Report cards will use elapsed Monday–Saturday school days until an end date is set.
          </span>
          <Link
            href="/portal/admin/sessions"
            className="font-semibold underline underline-offset-2 hover:opacity-80 shrink-0"
          >
            Set Term End Date →
          </Link>
        </div>
      )}

      {/* Daarul-Qur'an Hifz Memorization & Holiday Muroja'ah Planner Quick Actions */}
      {selectedClass.academic_section === "daarul_quran" && (
        <div className="rounded-xl border border-emerald-300/70 bg-emerald-50/50 dark:bg-emerald-950/20 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
              Daarul-Qur&apos;an Hifz Records &amp; Holiday Muroja&apos;ah Planner
            </p>
            <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80">
              Enter or review per-student Hizb/Surah memorization reports and download the A4 Holiday Muroja&apos;ah Planner for {selectedClass.name}.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              href={`/portal/teacher/hifz?classId=${selectedClass.id}`}
              className="inline-flex items-center justify-center rounded-lg h-8 px-3 text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white transition-colors"
            >
              Manage Hifz Records
            </Link>
            <a
              href={`/api/pdf/holiday-planner/${selectedClass.id}/${currentTerm.id}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center rounded-lg h-8 px-3 text-xs font-semibold border border-emerald-700 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100/70 dark:hover:bg-emerald-900/40 transition-colors"
            >
              Download Circle Planner (PDF)
            </a>
          </div>
        </div>
      )}

      {/* Term Publishing & Official Print Action Card */}
      <TermPublishingCard
        classId={selectedClass.id}
        className={selectedClass.name}
        termId={currentTerm.id}
        termName={currentTerm.name}
        sessionLabel={sessionLabel}
        termStatus={termStatus}
        nextTermBegins={nextTermBegins}
        totalStudents={students.length}
        unsubmittedCount={unsubmittedCount}
      />

      {/* Form Master Remarks Review & Section Head Comment Card */}
      <RemarksReviewManager
        classId={selectedClass.id}
        className={selectedClass.name}
        academicSection={selectedClass.academic_section}
        termId={currentTerm.id}
        termName={currentTerm.name}
        sessionLabel={sessionLabel}
        termStatus={termStatus}
        isPublished={isPublished}
        sectionHeadTitle={sectionHeadTitle}
        assignments={assignments}
        students={students}
        broadsheet={broadsheet}
        broadsheetFullViewHref={broadsheetFullViewHref}
        broadsheetDraftToggleHref={broadsheetDraftToggleHref}
        broadsheetError={broadsheetError}
      />
    </div>
  );
}
