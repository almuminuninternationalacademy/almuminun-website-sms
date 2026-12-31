"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAuth, requireRole } from "@/lib/auth/session";
import { canAdminAccessAcademicSection } from "@/lib/parents/schema";
import {
  hifzBatchUpsertSchema,
  type HifzBatchUpsertInput,
} from "./hifz";

export interface HifzActionResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

function revalidateHifzViews(classId: string) {
  revalidatePath("/portal/teacher/hifz");
  revalidatePath("/portal/teacher/homeroom");
  revalidatePath("/portal/admin/reports", "layout");
  revalidatePath(`/portal/admin/reports/${classId}/print`);
  revalidatePath("/portal/parent", "layout");
}

/**
 * Upsert per-student-per-term Hifz records for a Daarul-Qur'an class.
 * Designed as simple per-student-per-term upserts for future Flutter offline sync.
 */
export async function saveHifzRecordsDraftAction(
  rawInput: HifzBatchUpsertInput
): Promise<HifzActionResult<{ savedCount: number }>> {
  const { user, profile } = await requireAuth();
  const parsed = hifzBatchUpsertSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid Hifz record data.",
    };
  }

  const { classId, termId, records } = parsed.data;
  const supabase = await createClient();

  // Verify class is Daarul-Qur'an
  const { data: cls } = await supabase
    .from("classes")
    .select("id, academic_section")
    .eq("id", classId)
    .maybeSingle();

  if (!cls || cls.academic_section !== "daarul_quran") {
    return {
      success: false,
      error: "Hifz memorization records are only supported for Daarul-Qur'an classes.",
    };
  }

  // Permission check: Form Master of this class OR authorized Admin (never subject teacher)
  if (profile.role === "admin") {
    if (!canAdminAccessAcademicSection(profile.section_scope, "daarul_quran")) {
      return {
        success: false,
        error: "Forbidden: Daarul-Qur'an is outside your administrative section scope.",
      };
    }
  } else if (profile.role === "teacher") {
    const { data: fm } = await supabase
      .from("class_teachers")
      .select("id")
      .eq("class_id", classId)
      .eq("term_id", termId)
      .eq("teacher_id", user.id)
      .maybeSingle();
    if (!fm) {
      return {
        success: false,
        error: "Unauthorized: only the Circle Form Master or an administrator can edit Hifz records.",
      };
    }
  } else {
    return { success: false, error: "Unauthorized." };
  }

  const nowIso = new Date().toISOString();
  const rows = records.map((r) => ({
    student_id: r.studentId,
    term_id: termId,
    progress_unit: r.progressUnit,
    hifz_start_rub: r.progressUnit === "hizb" ? (r.hifzStartRub ?? 0) : null,
    hifz_end_rub: r.progressUnit === "hizb" ? (r.hifzEndRub ?? 0) : null,
    term_target_rub: r.progressUnit === "hizb" ? (r.termTargetRub ?? null) : null,
    next_term_target_rub: r.progressUnit === "hizb" ? (r.nextTermTargetRub ?? null) : null,
    surah_start_count: r.progressUnit === "surah" ? (r.surahStartCount ?? 0) : null,
    surah_end_count: r.progressUnit === "surah" ? (r.surahEndCount ?? 0) : null,
    term_target_surah: r.progressUnit === "surah" ? (r.termTargetSurah ?? null) : null,
    next_term_target_surah: r.progressUnit === "surah" ? (r.nextTermTargetSurah ?? null) : null,
    portion_from: r.portionFrom || null,
    portion_to: r.portionTo || null,
    revision_from: r.revisionFrom || null,
    revision_to: r.revisionTo || null,
    retention: r.retention ?? null,
    muroja_consistency: r.murojaConsistency ?? null,
    fluency: r.fluency ?? null,
    adab: r.adab ?? null,
    hifz_remark: r.hifzRemark || null,
    resumption_test_result: r.resumptionTestResult || null,
    resumption_test_rating: r.resumptionTestRating ?? null,
    updated_at: nowIso,
    updated_by: user.id,
  }));

  const { error } = await supabase
    .from("hifz_term_records")
    .upsert(rows, { onConflict: "student_id,term_id" });

  if (error) {
    const friendly =
      /row-level security/i.test(error.message)
        ? "These Hifz records are already submitted and locked (or outside your edit permission). Please refresh the page, or ask an administrator to reopen them if edits are needed."
        : error.message;
    return { success: false, error: friendly };
  }

  revalidateHifzViews(classId);
  return { success: true, data: { savedCount: rows.length } };
}

/**
 * Submit & lock all active students' Hifz records for a Daarul-Qur'an class & term.
 */
export async function submitClassHifzRecordsAction(input: {
  classId: string;
  termId: string;
}): Promise<HifzActionResult<{ submittedCount: number }>> {
  await requireAuth();
  const supabase = await createClient();

  const { data, error } = await supabase.rpc("submit_class_hifz_records", {
    p_class_id: input.classId,
    p_term_id: input.termId,
  });

  if (error) {
    const friendly =
      /row-level security/i.test(error.message)
        ? "These Hifz records are already submitted and locked (or outside your edit permission). Please refresh the page, or ask an administrator to reopen them if edits are needed."
        : error.message;
    return { success: false, error: friendly };
  }

  revalidateHifzViews(input.classId);
  const payload = (data ?? {}) as { submitted_count?: number };
  return {
    success: true,
    data: { submittedCount: payload.submitted_count ?? 0 },
  };
}

/**
 * Admin reopen of Hifz records for a Daarul-Qur'an class & term.
 */
export async function reopenClassHifzRecordsAction(input: {
  classId: string;
  termId: string;
}): Promise<HifzActionResult> {
  await requireRole(["admin"]);
  const supabase = await createClient();

  const { error } = await supabase.rpc("reopen_class_hifz_records", {
    p_class_id: input.classId,
    p_term_id: input.termId,
  });

  if (error) {
    const friendly =
      /row-level security/i.test(error.message)
        ? "These Hifz records are already submitted and locked (or outside your edit permission). Please refresh the page, or ask an administrator to reopen them if edits are needed."
        : error.message;
    return { success: false, error: friendly };
  }

  revalidateHifzViews(input.classId);
  return { success: true };
}
