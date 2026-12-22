"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { canAdminAccessAcademicSection } from "@/lib/parents/schema";
import {
  updateStudentProfileSchema,
  type UpdateStudentProfileInput,
} from "@/lib/students/profile";

export interface StudentProfileActionResult {
  success?: boolean;
  error?: string;
}

/**
 * Updates editable profile/demographic fields on a single student record.
 * Strictly admin-only (scoped by section) and NEVER updates `admission_number`.
 */
export async function updateStudentProfileAction(
  input: UpdateStudentProfileInput
): Promise<StudentProfileActionResult> {
  const { profile } = await requireRole(["admin"]);

  const parsed = updateStudentProfileSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid student profile data.",
    };
  }

  const supabase = await createClient();

  // Verify student exists and is inside the admin's section scope.
  const { data: existing, error: fetchErr } = await supabase
    .from("students")
    .select("id, class_id, classes(academic_section)")
    .eq("id", parsed.data.studentId)
    .maybeSingle();

  if (fetchErr || !existing) {
    return { error: "Student record not found." };
  }

  const cls = Array.isArray(existing.classes)
    ? existing.classes[0]
    : existing.classes;
  if (
    cls?.academic_section &&
    !canAdminAccessAcademicSection(profile.section_scope, cls.academic_section)
  ) {
    return {
      error: "Forbidden: this student is outside your administrative section scope.",
    };
  }

  // Narrow UPDATE on a single student row (typed payload for Migration 030 columns).
  const payload = {
    date_of_birth: parsed.data.dateOfBirth,
    gender: parsed.data.gender,
    program: parsed.data.program,
    guardian_phone: parsed.data.guardianPhone,
    address: parsed.data.address,
    legacy_admission_number: parsed.data.legacyAdmissionNumber,
    notes: parsed.data.notes,
  };

  const { error: updateErr } = await supabase
    .from("students")
    .update(payload as unknown as Record<string, never>)
    .eq("id", parsed.data.studentId);

  if (updateErr) {
    if (
      updateErr.code === "42703" ||
      /does not exist/i.test(updateErr.message)
    ) {
      return {
        error:
          "Profile fields are not enabled in the database yet. Please apply Migration 030 first.",
      };
    }
    return { error: updateErr.message || "Failed to update student profile." };
  }

  revalidatePath(`/portal/students/${parsed.data.studentId}`);
  revalidatePath("/portal/admin/students");
  if (existing.class_id) {
    revalidatePath(`/portal/admin/classes/${existing.class_id}`);
  }
  return { success: true };
}
