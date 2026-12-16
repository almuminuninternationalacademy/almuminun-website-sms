"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth/session";
import {
  bulkGraduateStudentsSchema,
  canManageStudentStatus,
  changeStudentStatusSchema,
  type BulkGraduateStudentsInput,
  type ChangeStudentStatusInput,
  type StudentStatus,
} from "./status";

export interface StudentStatusActionResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface StudentStatusHistoryItem {
  id: string;
  studentId: string;
  oldStatus: StudentStatus;
  newStatus: StudentStatus;
  reason: string;
  changedByName: string;
  changedAt: string;
}

function revalidateStudentStatusViews(studentIds: string[] = []) {
  revalidatePath("/portal/admin");
  revalidatePath("/portal/admin/students");
  revalidatePath("/portal/admin/classes", "layout");
  revalidatePath("/portal/admin/reports", "layout");
  revalidatePath("/portal/admin/restrictions");
  revalidatePath("/portal/admin/parents", "layout");
  revalidatePath("/portal/admin/staff", "layout");
  revalidatePath("/portal/teacher", "layout");
  revalidatePath("/portal/parent");
  for (const id of studentIds) {
    revalidatePath(`/portal/parent/${id}`);
  }
}

/**
 * Change a student's status (`active` | `withdrawn` | `transferred` | `graduated`).
 * Enforced for Director & Administration Officer both here and in Postgres RPC/trigger.
 * Never deletes records and never alters `class_id`.
 */
export async function changeStudentStatusAction(
  rawInput: ChangeStudentStatusInput
): Promise<StudentStatusActionResult<{ oldStatus: string; newStatus: string }>> {
  const { profile } = await requireRole(["admin"]);

  if (!canManageStudentStatus(profile)) {
    return {
      success: false,
      error:
        "Forbidden: only the Director or Administration Officer can change student status.",
    };
  }

  const parsed = changeStudentStatusSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid student status change input.",
    };
  }

  const { studentId, newStatus, reason } = parsed.data;
  const supabase = await createClient();

  const { data, error } = await supabase.rpc("change_student_status", {
    p_student_id: studentId,
    p_new_status: newStatus,
    p_reason: reason,
  });

  if (error) {
    return { success: false, error: error.message };
  }

  revalidateStudentStatusViews([studentId]);
  const payload = (data ?? {}) as { old_status?: string; new_status?: string };
  return {
    success: true,
    data: {
      oldStatus: payload.old_status ?? "active",
      newStatus: payload.new_status ?? newStatus,
    },
  };
}

/**
 * Bulk mark active students in a graduating class as `graduated`.
 * Enforced for Director & Administration Officer both here and in Postgres RPC/trigger.
 */
export async function bulkGraduateStudentsAction(
  rawInput: BulkGraduateStudentsInput
): Promise<
  StudentStatusActionResult<{ graduatedCount: number; skippedCount: number }>
> {
  const { profile } = await requireRole(["admin"]);

  if (!canManageStudentStatus(profile)) {
    return {
      success: false,
      error:
        "Forbidden: only the Director or Administration Officer can graduate students.",
    };
  }

  const parsed = bulkGraduateStudentsSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid bulk graduation input.",
    };
  }

  const uniqueIds = Array.from(new Set(parsed.data.studentIds));
  const supabase = await createClient();

  const { data, error } = await supabase.rpc("bulk_graduate_students", {
    p_student_ids: uniqueIds,
    p_reason: parsed.data.reason,
  });

  if (error) {
    return { success: false, error: error.message };
  }

  revalidateStudentStatusViews(uniqueIds);
  const payload = (data ?? {}) as {
    graduated_count?: number;
    skipped_count?: number;
  };
  return {
    success: true,
    data: {
      graduatedCount: payload.graduated_count ?? 0,
      skippedCount: payload.skipped_count ?? 0,
    },
  };
}

/**
 * Fetch immutable status transition history for a student (section-scoped via RLS).
 */
export async function getStudentStatusHistoryAction(
  studentId: string
): Promise<StudentStatusActionResult<StudentStatusHistoryItem[]>> {
  await requireRole(["admin"]);
  const supabase = await createClient();

  const { data: rows, error } = await supabase
    .from("student_status_history")
    .select("id, student_id, old_status, new_status, reason, changed_by, changed_at")
    .eq("student_id", studentId)
    .order("changed_at", { ascending: false });

  if (error) {
    if (error.code === "42P01" || error.message.includes("student_status_history")) {
      return { success: true, data: [] };
    }
    return { success: false, error: error.message };
  }

  const actorIds = Array.from(
    new Set((rows ?? []).map((r) => r.changed_by).filter((id): id is string => Boolean(id)))
  );
  const actorMap = new Map<string, string>();
  if (actorIds.length > 0) {
    const { data: actors } = await supabase
      .from("profiles")
      .select("id, full_name, job_title")
      .in("id", actorIds);
    for (const a of actors ?? []) {
      actorMap.set(
        a.id,
        a.job_title ? `${a.full_name} (${a.job_title})` : a.full_name
      );
    }
  }

  const items: StudentStatusHistoryItem[] = (rows ?? []).map((r) => ({
    id: r.id,
    studentId: r.student_id,
    oldStatus: r.old_status as StudentStatus,
    newStatus: r.new_status as StudentStatus,
    reason: r.reason,
    changedByName: r.changed_by ? actorMap.get(r.changed_by) ?? "Administrator" : "System",
    changedAt: r.changed_at,
  }));

  return { success: true, data: items };
}
