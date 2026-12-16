import type { Metadata } from "next";
import { requireAuth } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { canAdminAccessAcademicSection } from "@/lib/parents/schema";
import { fetchActiveStudentsForClass } from "@/lib/students/active-query";
import {
  resolveHifzOpeningDefaults,
  type HifzProgressUnit,
  type HifzRating,
} from "@/lib/daarul-quran/hifz";
import {
  HifzEntryManager,
  type HifzStudentRowInitial,
} from "@/components/daarul-quran/hifz-entry-manager";
import { Card } from "@/components/ui/card";
import { ShieldAlert } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Qur'an Memorization (Hifz) Records | Daarul-Qur'an",
  description:
    "Enter and submit per-student Qur'an memorization progress (Hizb/Quarters or Surahs) for Daarul-Qur'an Circles.",
};

interface PageProps {
  searchParams: Promise<{ classId?: string }>;
}

export default async function TeacherHifzPage({ searchParams }: PageProps) {
  const [{ user, profile }, params] = await Promise.all([
    requireAuth(),
    searchParams,
  ]);
  const supabase = await createClient();

  const { data: allTerms } = await supabase
    .from("terms")
    .select("id, name, is_current, starts_on, ends_on, sessions(label)")
    .order("is_current", { ascending: false });

  const currentTerm = (allTerms ?? []).find((t) => t.is_current);
  if (!currentTerm) {
    return (
      <Card className="p-8 text-center text-xs text-muted-foreground">
        No active academic term configured.
      </Card>
    );
  }

  const isAdmin = profile.role === "admin";
  let classes: Array<{ id: string; name: string }> = [];

  if (isAdmin) {
    if (!canAdminAccessAcademicSection(profile.section_scope, "daarul_quran")) {
      return (
        <Card className="p-8 text-center text-xs text-muted-foreground">
          Daarul-Qur&apos;an is outside your administrative section scope.
        </Card>
      );
    }
    const { data: dqClasses } = await supabase
      .from("classes")
      .select("id, name")
      .eq("academic_section", "daarul_quran")
      .order("name", { ascending: true });
    classes = dqClasses ?? [];
  } else if (profile.role === "teacher") {
    const { data: fmRows } = await supabase
      .from("class_teachers")
      .select("classes!inner(id, name, academic_section)")
      .eq("teacher_id", user.id)
      .eq("term_id", currentTerm.id)
      .eq("classes.academic_section", "daarul_quran");

    classes = (fmRows ?? [])
      .map((r) => {
        const c = Array.isArray(r.classes) ? r.classes[0] : r.classes;
        return c ? { id: c.id, name: c.name } : null;
      })
      .filter((c): c is { id: string; name: string } => c !== null);
  }

  if (classes.length === 0) {
    return (
      <Card className="p-8 text-center space-y-3">
        <ShieldAlert className="h-9 w-9 text-amber-500 mx-auto" />
        <h2 className="text-sm font-bold">No Daarul-Qur&apos;an Circle Assigned</h2>
        <p className="text-xs text-muted-foreground max-w-md mx-auto">
          Only Circle Form Masters and authorized administrators can enter Qur&apos;an memorization records for Daarul-Qur&apos;an.
        </p>
      </Card>
    );
  }

  const selectedClass =
    (params.classId ? classes.find((c) => c.id === params.classId) : null) ??
    classes[0];

  const [activeStudents, ctsRes] = await Promise.all([
    fetchActiveStudentsForClass(supabase, selectedClass.id),
    supabase
      .from("class_term_status")
      .select("status")
      .eq("class_id", selectedClass.id)
      .eq("term_id", currentTerm.id)
      .maybeSingle(),
  ]);

  const studentIds = activeStudents.map((s) => s.id);
  const currentRecordMap = new Map<string, Record<string, unknown>>();
  const prevRecordMap = new Map<string, Record<string, unknown>>();
  let migrationPending = false;

  if (studentIds.length > 0) {
    const hifzRes = await supabase
      .from("hifz_term_records")
      .select("*")
      .in("student_id", studentIds)
      .order("created_at", { ascending: false });

    if (hifzRes.error && (hifzRes.error.code === "42P01" || hifzRes.error.message.includes("hifz_term_records"))) {
      migrationPending = true;
    } else {
      for (const row of hifzRes.data ?? []) {
        if (row.term_id === currentTerm.id) {
          currentRecordMap.set(row.student_id, row as unknown as Record<string, unknown>);
        } else if (!prevRecordMap.has(row.student_id)) {
          prevRecordMap.set(row.student_id, row as unknown as Record<string, unknown>);
        }
      }
    }
  }

  const initialRows: HifzStudentRowInitial[] = activeStudents.map((s) => {
    const cur = currentRecordMap.get(s.id);
    const prev = prevRecordMap.get(s.id);
    const defaults = resolveHifzOpeningDefaults(
      prev
        ? {
            progressUnit: (prev.progress_unit as HifzProgressUnit) || "hizb",
            hifzEndRub: (prev.hifz_end_rub as number | null) ?? null,
            surahEndCount: (prev.surah_end_count as number | null) ?? null,
            nextTermTargetRub: (prev.next_term_target_rub as number | null) ?? null,
            nextTermTargetSurah: (prev.next_term_target_surah as number | null) ?? null,
          }
        : null
    );

    if (cur) {
      return {
        studentId: s.id,
        fullName: s.full_name,
        admissionNumber: s.admission_number,
        progressUnit: (cur.progress_unit as HifzProgressUnit) || "hizb",
        hifzStartRub: (cur.hifz_start_rub as number | null) ?? 0,
        hifzEndRub: (cur.hifz_end_rub as number | null) ?? 0,
        termTargetRub: (cur.term_target_rub as number | null) ?? null,
        nextTermTargetRub: (cur.next_term_target_rub as number | null) ?? null,
        surahStartCount: (cur.surah_start_count as number | null) ?? 0,
        surahEndCount: (cur.surah_end_count as number | null) ?? 0,
        termTargetSurah: (cur.term_target_surah as number | null) ?? null,
        nextTermTargetSurah: (cur.next_term_target_surah as number | null) ?? null,
        portionFrom: (cur.portion_from as string | null) ?? "",
        portionTo: (cur.portion_to as string | null) ?? "",
        revisionFrom: (cur.revision_from as string | null) ?? "",
        revisionTo: (cur.revision_to as string | null) ?? "",
        retention: (cur.retention as HifzRating | null) ?? null,
        murojaConsistency: (cur.muroja_consistency as HifzRating | null) ?? null,
        fluency: (cur.fluency as HifzRating | null) ?? null,
        adab: (cur.adab as HifzRating | null) ?? null,
        hifzRemark: (cur.hifz_remark as string | null) ?? "",
        resumptionTestResult: (cur.resumption_test_result as string | null) ?? "",
        resumptionTestRating: (cur.resumption_test_rating as HifzRating | null) ?? null,
        submittedAt: (cur.submitted_at as string | null) ?? null,
      };
    }

    return {
      studentId: s.id,
      fullName: s.full_name,
      admissionNumber: s.admission_number,
      progressUnit: defaults.progressUnit,
      hifzStartRub: defaults.hifzStartRub ?? 0,
      hifzEndRub: defaults.hifzStartRub ?? 0,
      termTargetRub: defaults.termTargetRub,
      nextTermTargetRub: null,
      surahStartCount: defaults.surahStartCount ?? 0,
      surahEndCount: defaults.surahStartCount ?? 0,
      termTargetSurah: defaults.termTargetSurah,
      nextTermTargetSurah: null,
      portionFrom: "",
      portionTo: "",
      revisionFrom: "",
      revisionTo: "",
      retention: null,
      murojaConsistency: null,
      fluency: null,
      adab: null,
      hifzRemark: "",
      resumptionTestResult: "",
      resumptionTestRating: null,
      submittedAt: null,
    };
  });

  const sessionMeta = Array.isArray(currentTerm.sessions)
    ? currentTerm.sessions[0]
    : currentTerm.sessions;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
          Daarul-Qur&apos;an — Qur&apos;an Memorization (Hifz) Records
        </h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Track each active student&apos;s memorization in their own unit (Hizb &amp; Quarters or Surahs), submit to lock, and generate Holiday Muroja&apos;ah Planners.
        </p>
      </div>

      <HifzEntryManager
        classes={classes}
        selectedClass={selectedClass}
        termId={currentTerm.id}
        termName={currentTerm.name}
        sessionLabel={sessionMeta?.label ?? ""}
        isAdmin={isAdmin}
        isPublished={ctsRes.data?.status === "published"}
        migrationPending={migrationPending}
        initialRows={initialRows}
      />
    </div>
  );
}
