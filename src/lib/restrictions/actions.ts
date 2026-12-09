"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth/session";
import {
  bulkCreateRestrictionsSchema,
  canManageResultRestrictions,
  createRestrictionSchema,
  liftRestrictionSchema,
  type BulkCreateRestrictionsInput,
  type CreateRestrictionInput,
  type LiftRestrictionInput,
} from "./schema";

export interface RestrictionActionResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

function revalidateRestrictionViews(studentIds: string[] = []) {
  revalidatePath("/portal/admin/restrictions");
  revalidatePath("/portal/admin/students");
  revalidatePath("/portal/admin/classes", "layout");
  revalidatePath("/portal/admin/parents", "layout");
  revalidatePath("/portal/parent");
  for (const id of studentIds) {
    revalidatePath(`/portal/parent/${id}`);
  }
}

/**
 * Restrict a single student's Parent Portal access to a specific term's results.
 * Authorized for Director and Administration Officer only (enforced here AND in RLS).
 */
export async function restrictStudentResultAction(
  rawInput: CreateRestrictionInput
): Promise<RestrictionActionResult<{ id: string }>> {
  const { user, profile } = await requireRole(["admin"]);

  if (!canManageResultRestrictions(profile)) {
    return {
      success: false,
      error:
        "Forbidden: only the Director or Administration Officer can restrict result access.",
    };
  }

  const parsed = createRestrictionSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid restriction input.",
    };
  }

  const { studentId, termId, reason, source } = parsed.data;
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("result_restrictions")
    .insert({
      student_id: studentId,
      term_id: termId,
      reason,
      status: "active",
      source,
      restricted_by: user.id,
    })
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") {
      return {
        success: false,
        error: "This student already has an active result restriction for the selected term.",
      };
    }
    return { success: false, error: error.message };
  }

  revalidateRestrictionViews([studentId]);
  return { success: true, data: { id: data.id } };
}

/**
 * Bulk restrict multiple students for a specific term with a shared reason.
 * Skips students who already have an active restriction for that term so
 * existing records are never duplicated or overwritten.
 */
export async function bulkRestrictStudentsAction(
  rawInput: BulkCreateRestrictionsInput
): Promise<
  RestrictionActionResult<{
    restrictedCount: number;
    skippedCount: number;
  }>
> {
  const { user, profile } = await requireRole(["admin"]);

  if (!canManageResultRestrictions(profile)) {
    return {
      success: false,
      error:
        "Forbidden: only the Director or Administration Officer can restrict result access.",
    };
  }

  const parsed = bulkCreateRestrictionsSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid bulk restriction input.",
    };
  }

  const uniqueStudentIds = Array.from(new Set(parsed.data.studentIds));
  const { termId, reason, source } = parsed.data;
  const supabase = await createClient();

  // Identify students already actively restricted for this term so we skip them cleanly
  const { data: existingRows, error: existingErr } = await supabase
    .from("result_restrictions")
    .select("student_id")
    .eq("term_id", termId)
    .eq("status", "active")
    .in("student_id", uniqueStudentIds);

  if (existingErr) {
    return { success: false, error: existingErr.message };
  }

  const alreadyRestricted = new Set((existingRows ?? []).map((r) => r.student_id));
  const toInsert = uniqueStudentIds.filter((id) => !alreadyRestricted.has(id));

  if (toInsert.length === 0) {
    return {
      success: false,
      error: "All selected students already have an active restriction for this term.",
    };
  }

  const payload = toInsert.map((studentId) => ({
    student_id: studentId,
    term_id: termId,
    reason,
    status: "active",
    source,
    restricted_by: user.id,
  }));

  const { error: insertErr } = await supabase
    .from("result_restrictions")
    .insert(payload);

  if (insertErr) {
    return { success: false, error: insertErr.message };
  }

  revalidateRestrictionViews(toInsert);
  return {
    success: true,
    data: {
      restrictedCount: toInsert.length,
      skippedCount: alreadyRestricted.size,
    },
  };
}

/**
 * Lift an active result restriction (transitions status -> 'lifted'; never deletes).
 * Authorized for Director and Administration Officer only (enforced here AND in RLS).
 */
export async function liftStudentRestrictionAction(
  rawInput: LiftRestrictionInput
): Promise<RestrictionActionResult> {
  const { user, profile } = await requireRole(["admin"]);

  if (!canManageResultRestrictions(profile)) {
    return {
      success: false,
      error:
        "Forbidden: only the Director or Administration Officer can lift result restrictions.",
    };
  }

  const parsed = liftRestrictionSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid lift input.",
    };
  }

  const { restrictionId, liftNote } = parsed.data;
  const supabase = await createClient();

  const { data: updated, error } = await supabase
    .from("result_restrictions")
    .update({
      status: "lifted",
      lifted_by: user.id,
      lifted_at: new Date().toISOString(),
      lift_note: liftNote && liftNote.length > 0 ? liftNote : null,
    })
    .eq("id", restrictionId)
    .eq("status", "active")
    .select("id, student_id")
    .maybeSingle();

  if (error) {
    return { success: false, error: error.message };
  }

  if (!updated) {
    return {
      success: false,
      error: "Active restriction not found or has already been lifted.",
    };
  }

  revalidateRestrictionViews([updated.student_id]);
  return { success: true };
}
