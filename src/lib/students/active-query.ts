import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { isActiveStudentStatus } from "./status";

type AppSupabaseClient = SupabaseClient<Database>;

export function isMissingStatusSchemaError(
  error: { code?: string; message?: string } | null | undefined
): boolean {
  if (!error) return false;
  const msg = error.message ?? "";
  return (
    error.code === "42703" ||
    error.code === "42P01" ||
    msg.includes("active_students") ||
    msg.includes("student_status_history") ||
    msg.includes("status")
  );
}

export function filterActiveStudents<T extends { status?: string | null }>(
  rows: readonly T[] | null | undefined
): T[] {
  return (rows ?? []).filter((r) => isActiveStudentStatus(r.status));
}

export interface ActiveStudentBasic {
  id: string;
  admission_number: string;
  full_name: string;
  class_id: string | null;
  enrollment_year: number;
}

/**
 * Shared active-students query backed by `public.active_students` view
 * (`status = 'active'`, `security_invoker = true`). Falls back cleanly to
 * `public.students` if migration 024 has not yet been applied.
 */
export async function fetchActiveStudentsForClass(
  supabase: AppSupabaseClient,
  classId: string
): Promise<ActiveStudentBasic[]> {
  const res = await supabase
    .from("active_students")
    .select("id, admission_number, full_name, class_id, enrollment_year")
    .eq("class_id", classId)
    .order("full_name", { ascending: true });

  if (isMissingStatusSchemaError(res.error)) {
    const fb = await supabase
      .from("students")
      .select("id, admission_number, full_name, class_id, enrollment_year")
      .eq("class_id", classId)
      .order("full_name", { ascending: true });
    return (fb.data ?? []) as ActiveStudentBasic[];
  }

  return (res.data ?? []) as ActiveStudentBasic[];
}

/**
 * Shared count helper backed by `public.active_students` view.
 */
export async function countActiveStudents(
  supabase: AppSupabaseClient,
  classId?: string
): Promise<number> {
  let query = supabase
    .from("active_students")
    .select("id", { count: "exact", head: true });
  if (classId) {
    query = query.eq("class_id", classId);
  }
  const res = await query;

  if (isMissingStatusSchemaError(res.error)) {
    let fbQuery = supabase
      .from("students")
      .select("id", { count: "exact", head: true });
    if (classId) {
      fbQuery = fbQuery.eq("class_id", classId);
    }
    const fb = await fbQuery;
    return fb.count ?? 0;
  }

  return res.count ?? 0;
}
