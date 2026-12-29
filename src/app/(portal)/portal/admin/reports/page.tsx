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
import { ReportsClassSwitcher } from "@/components/admin/reports-class-switcher";
import {
  PublishReadinessPanel,
  type ClassReadinessSummary,
} from "@/components/admin/publish-readiness-panel";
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

  // 4-7. Fetch selected class details + batched ALL-CLASSES readiness summary in PARALLEL
  // (Skip signature PNG downloads here — `/portal/admin/reports` never renders signatures.)
  const includeDrafts = params.drafts === "1";
  const allClassIds = classes.map((c) => c.id);
  const dqClassIds = classes.filter((c) => c.academic_section === "daarul_quran").map((c) => c.id);

  const [
    { data: cts },
    { data: rawAssignments },
    rawStudents,
    { data: rawRemarks },
    broadsheetResult,
    allCtsRes,
    allAssignmentsRes,
    allStudentsRes,
    allRemarksRes,
    allHifzRes,
  ] = await Promise.all([
    supabase
      .from("class_term_status")
      .select("status, next_term_begins")
      .eq("class_id", selectedClass.id)
      .eq("term_id", currentTerm.id)
      .maybeSingle(),
    supabase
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
      .eq("term_id", currentTerm.id),
    fetchActiveStudentsForClass(supabase, selectedClass.id),
    supabase
      .from("class_term_remarks")
      .select("student_id, form_teacher_remark, admin_comment")
      .eq("class_id", selectedClass.id)
      .eq("term_id", currentTerm.id),
    getClassReportCardsData(selectedClass.id, currentTerm.id, {
      includeDrafts,
      includeSignatures: false,
    })
      .then((calc) => ({
        data: calc ? buildClassBroadsheet(calc, { includesDrafts: includeDrafts }) : null,
        error: null as string | null,
      }))
      .catch((err: unknown) => ({
        data: null as ClassBroadsheetData | null,
        error: err instanceof Error ? err.message : "Failed to load class broadsheet.",
      })),
    supabase
      .from("class_term_status")
      .select("class_id, status")
      .in("class_id", allClassIds)
      .eq("term_id", currentTerm.id),
    supabase
      .from("teacher_subject_assignments")
      .select(`
        class_id,
        is_submitted,
        profiles:profiles!teacher_subject_assignments_teacher_id_fkey ( full_name ),
        section_subjects ( code, subjects ( name ) )
      `)
      .in("class_id", allClassIds)
      .eq("term_id", currentTerm.id),
    supabase
      .from("active_students")
      .select("id, class_id")
      .in("class_id", allClassIds),
    supabase
      .from("class_term_remarks")
      .select("class_id, student_id, form_teacher_remark, admin_comment")
      .in("class_id", allClassIds)
      .eq("term_id", currentTerm.id),
    dqClassIds.length > 0
      ? supabase
          .from("hifz_term_records")
          .select("student_id, submitted_at")
          .eq("term_id", currentTerm.id)
      : Promise.resolve({ data: [], error: null }),
  ]);

  // Build compact all-classes readiness summaries (zero N+1 queries)
  const statusByClass = new Map<string, string>();
  for (const row of allCtsRes.data ?? []) {
    statusByClass.set(row.class_id, row.status);
  }

  const activeStudentsByClass = new Map<string, Set<string>>();
  const classByStudentId = new Map<string, string>();
  for (const st of allStudentsRes.data ?? []) {
    if (!st.class_id || !st.id) continue;
    classByStudentId.set(st.id, st.class_id);
    const set = activeStudentsByClass.get(st.class_id) ?? new Set<string>();
    set.add(st.id);
    activeStudentsByClass.set(st.class_id, set);
  }

  const assignTotalByClass = new Map<string, number>();
  const assignDoneByClass = new Map<string, number>();
  const pendingSubjectsByClass = new Map<
    string,
    Array<{ subjectCode: string; subjectName: string; teacherName: string }>
  >();
  for (const a of allAssignmentsRes.data ?? []) {
    assignTotalByClass.set(a.class_id, (assignTotalByClass.get(a.class_id) ?? 0) + 1);
    if (a.is_submitted) {
      assignDoneByClass.set(a.class_id, (assignDoneByClass.get(a.class_id) ?? 0) + 1);
    } else {
      const secSub = a.section_subjects as { code: string; subjects: { name: string } | null } | null;
      const prof = a.profiles as { full_name: string } | null;
      const arr = pendingSubjectsByClass.get(a.class_id) ?? [];
      arr.push({
        subjectCode: secSub?.code ?? "",
        subjectName: secSub?.subjects?.name ?? secSub?.code ?? "Subject",
        teacherName: prof?.full_name ?? "Unknown Teacher",
      });
      pendingSubjectsByClass.set(a.class_id, arr);
    }
  }

  const ftFilledByClass = new Map<string, number>();
  const adminFilledByClass = new Map<string, number>();
  for (const r of allRemarksRes.data ?? []) {
    const activeSet = activeStudentsByClass.get(r.class_id);
    if (!activeSet || !activeSet.has(r.student_id)) continue;
    if (r.form_teacher_remark && r.form_teacher_remark.trim().length > 0) {
      ftFilledByClass.set(r.class_id, (ftFilledByClass.get(r.class_id) ?? 0) + 1);
    }
    if (r.admin_comment && r.admin_comment.trim().length > 0) {
      adminFilledByClass.set(r.class_id, (adminFilledByClass.get(r.class_id) ?? 0) + 1);
    }
  }

  const hifzSubmittedByClass = new Map<string, number>();
  for (const h of allHifzRes.data ?? []) {
    if (!h.submitted_at) continue;
    const cId = classByStudentId.get(h.student_id);
    if (!cId) continue;
    hifzSubmittedByClass.set(cId, (hifzSubmittedByClass.get(cId) ?? 0) + 1);
  }

  const readinessSummaries: ClassReadinessSummary[] = classes.map((cls) => {
    const activeStudentCount = activeStudentsByClass.get(cls.id)?.size ?? 0;
    const totalAssignments = assignTotalByClass.get(cls.id) ?? 0;
    const submittedAssignments = assignDoneByClass.get(cls.id) ?? 0;
    const pendingSubjects = pendingSubjectsByClass.get(cls.id) ?? [];
    const formMasterRemarksFilled = ftFilledByClass.get(cls.id) ?? 0;
    const adminCommentsFilled = adminFilledByClass.get(cls.id) ?? 0;
    const isDaarulQuran = cls.academic_section === "daarul_quran";
    const hifzSubmittedCount = hifzSubmittedByClass.get(cls.id) ?? 0;

    const missingScores = totalAssignments - submittedAssignments;
    const missingFt = Math.max(0, activeStudentCount - formMasterRemarksFilled);
    const missingAdmin = Math.max(0, activeStudentCount - adminCommentsFilled);
    const missingHifz = isDaarulQuran ? Math.max(0, activeStudentCount - hifzSubmittedCount) : 0;

    const issueCount =
      (missingScores > 0 ? 1 : 0) +
      (totalAssignments === 0 && activeStudentCount > 0 ? 1 : 0) +
      (missingFt > 0 ? 1 : 0) +
      (missingAdmin > 0 ? 1 : 0) +
      (missingHifz > 0 ? 1 : 0);

    return {
      classId: cls.id,
      className: cls.name,
      academicSection: cls.academic_section,
      termStatus: statusByClass.get(cls.id) ?? "scores_pending",
      activeStudentCount,
      totalAssignments,
      submittedAssignments,
      pendingSubjects,
      formMasterRemarksFilled,
      adminCommentsFilled,
      isDaarulQuran,
      hifzSubmittedCount,
      hasIssues: issueCount > 0,
      issueCount,
    };
  });

  const termStatus = cts?.status ?? "scores_pending";
  const termNextTermBegins =
    (currentTerm as { next_term_begins?: string | null }).next_term_begins ?? null;
  const nextTermBegins = termNextTermBegins ?? cts?.next_term_begins ?? null;
  const isPublished = termStatus === "published";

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

      {/* All-Classes Publish Readiness Dropdown */}
      <PublishReadinessPanel
        summaries={readinessSummaries}
        selectedClassId={selectedClass.id}
      />

      {/* Class Switcher with instant loading feedback */}
      <ReportsClassSwitcher
        classes={classes}
        selectedClassId={selectedClass.id}
      />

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
        key={`${selectedClass.id}-${currentTerm.id}`}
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
