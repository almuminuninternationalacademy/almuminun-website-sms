"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAuth, requireRole } from "@/lib/auth/session";
import { getGradeAndRemark } from "@/lib/reports/engine";
import { canAdminAccessAcademicSection } from "@/lib/parents/schema";
import {
  getTodayNigeriaDate,
  validateAttendanceDate,
} from "@/lib/academic/school-days";
import {
  attendanceBatchSchema,
  scoreBatchSchema,
  submitScoresSchema,
  reopenAssignmentSchema,
  formTeacherRemarkSchema,
  adminCommentSchema,
  enrollmentToggleSchema,
  type AttendanceBatchInput,
  type ScoreBatchInput,
  type SubmitScoresInput,
  type ReopenAssignmentInput,
  type FormTeacherRemarkInput,
  type AdminCommentInput,
  type EnrollmentToggleInput,
} from "./schema";

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

/**
 * Upsert daily class attendance for a student roster
 */
export async function upsertAttendanceAction(
  rawInput: AttendanceBatchInput
): Promise<ActionResult> {
  try {
    const { user, profile } = await requireAuth();
    const parse = attendanceBatchSchema.safeParse(rawInput);
    if (!parse.success) {
      return { success: false, error: parse.error.issues[0]?.message ?? "Invalid input" };
    }
    const input = parse.data;
    const supabase = await createClient();

    // Verify caller is the assigned Form Master for this class & term, or an admin
    if (profile.role !== "admin") {
      const { data: fmCheck } = await supabase
        .from("class_teachers")
        .select("id")
        .eq("teacher_id", user.id)
        .eq("class_id", input.classId)
        .eq("term_id", input.termId)
        .single();

      if (!fmCheck) {
        return {
          success: false,
          error: "Unauthorized: only the assigned Form Master or an administrator can record attendance.",
        };
      }
    }

    // Verify attendance date lies within the term's Mon-Sat window (starts_on -> min(today, ends_on))
    const { data: termRow, error: termErr } = await supabase
      .from("terms")
      .select("starts_on, ends_on, sessions(created_at)")
      .eq("id", input.termId)
      .single();

    if (termErr || !termRow) {
      return { success: false, error: "Term not found." };
    }

    const sessionMeta = Array.isArray(termRow.sessions)
      ? termRow.sessions[0]
      : termRow.sessions;
    const today = getTodayNigeriaDate();
    const effectiveStartsOn =
      termRow.starts_on ??
      (sessionMeta?.created_at ? getTodayNigeriaDate(new Date(sessionMeta.created_at)) : null);

    const dateCheck = validateAttendanceDate(
      input.date,
      { starts_on: effectiveStartsOn, ends_on: termRow.ends_on ?? null },
      today
    );

    if (!dateCheck.valid) {
      return { success: false, error: dateCheck.reason };
    }

    if (input.records.length === 0) {
      return { success: true };
    }

    const payload = input.records.map((r) => ({
      student_id: r.studentId,
      class_id: input.classId,
      term_id: input.termId,
      date: input.date,
      status: r.status,
      recorded_by: user.id,
    }));

    const { error: upsertErr } = await supabase
      .from("attendance")
      .upsert(payload, { onConflict: "student_id, date" });

    if (upsertErr) {
      return { success: false, error: upsertErr.message };
    }

    revalidatePath("/portal/teacher/attendance");
    revalidatePath("/portal/parent");
    revalidatePath("/portal/admin/reports");
    return { success: true };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to record attendance" };
  }
}

/**
 * Save draft scores (CA1, CA2, Exam, Remark) without submitting
 */
export async function saveScoresDraftAction(
  rawInput: ScoreBatchInput,
  options?: { skipRevalidate?: boolean }
): Promise<ActionResult> {
  try {
    const parse = scoreBatchSchema.safeParse(rawInput);
    if (!parse.success) {
      return { success: false, error: parse.error.issues[0]?.message ?? "Invalid input" };
    }
    const input = parse.data;
    const supabase = await createClient();

    // Run auth + assignment lookup in parallel (getCurrentUser/getCurrentProfile are request-cached)
    const [{ user, profile }, { data: assignment, error: assignErr }] = await Promise.all([
      requireAuth(),
      supabase
        .from("teacher_subject_assignments")
        .select("id, teacher_id, section_subject_id, class_id, term_id, is_submitted")
        .eq("id", input.assignmentId)
        .single(),
    ]);

    if (assignErr || !assignment) {
      return { success: false, error: "Subject assignment not found." };
    }

    // Role check: must be assigned teacher or admin
    if (profile.role !== "admin" && assignment.teacher_id !== user.id) {
      return {
        success: false,
        error: "Unauthorized: only the assigned subject teacher or an administrator can edit scores.",
      };
    }

    if (assignment.is_submitted) {
      return {
        success: false,
        error: "Scores have already been submitted and locked. Contact an administrator to reopen.",
      };
    }

    // Check publish status
    const { data: cts } = await supabase
      .from("class_term_status")
      .select("status")
      .eq("class_id", assignment.class_id)
      .eq("term_id", assignment.term_id)
      .single();

    if (cts?.status === "published") {
      return {
        success: false,
        error: "This term has been published. Scores cannot be edited.",
      };
    }

    if (input.scores.length === 0) {
      return { success: true };
    }

    const payload = input.scores.map((s) => {
      const computedTotal =
        s.ca1 !== null && s.ca2 !== null && s.exam !== null
          ? s.ca1 + s.ca2 + s.exam
          : null;
      const derivedRemark =
        computedTotal !== null ? getGradeAndRemark(computedTotal).remark : null;

      return {
        student_id: s.studentId,
        section_subject_id: assignment.section_subject_id,
        term_id: assignment.term_id,
        ca1: s.ca1,
        ca2: s.ca2,
        exam: s.exam,
        remark: derivedRemark,
        recorded_by: user.id,
        updated_at: new Date().toISOString(),
      };
    });

    const { error: upsertErr } = await supabase
      .from("subject_scores")
      .upsert(payload, { onConflict: "student_id, section_subject_id, term_id" });

    if (upsertErr) {
      return { success: false, error: upsertErr.message };
    }

    if (!options?.skipRevalidate) {
      revalidatePath("/portal/teacher/scores");
    }
    return { success: true };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to save draft scores" };
  }
}

/**
 * Submit final scores for a subject assignment (locks editing, checks completeness)
 */
export async function submitScoresAction(
  rawInput: SubmitScoresInput
): Promise<ActionResult> {
  try {
    await requireAuth();
    const parse = submitScoresSchema.safeParse(rawInput);
    if (!parse.success) {
      return { success: false, error: parse.error.issues[0]?.message ?? "Invalid input" };
    }
    const input = parse.data;
    const supabase = await createClient();

    const { error: rpcErr } = await supabase.rpc("submit_subject_scores", {
      p_assignment_id: input.assignmentId,
    });

    if (rpcErr) {
      return { success: false, error: rpcErr.message };
    }

    revalidatePath("/portal/teacher/scores");
    revalidatePath("/portal/admin/reports");
    return { success: true };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to submit scores" };
  }
}

/**
 * Reopen a submitted subject assignment (Admin only)
 */
export async function reopenSubjectAssignmentAction(
  rawInput: ReopenAssignmentInput
): Promise<ActionResult> {
  try {
    const { profile } = await requireRole(["admin"]);
    const parse = reopenAssignmentSchema.safeParse(rawInput);
    if (!parse.success) {
      return { success: false, error: parse.error.issues[0]?.message ?? "Invalid input" };
    }
    const input = parse.data;
    const supabase = await createClient();

    // Enforce section scope for section-scoped admins
    const { data: existing, error: fetchErr } = await supabase
      .from("teacher_subject_assignments")
      .select("id, classes(academic_section)")
      .eq("id", input.assignmentId)
      .maybeSingle();

    if (fetchErr || !existing) {
      return { success: false, error: "Subject assignment not found." };
    }

    const cls = Array.isArray(existing.classes) ? existing.classes[0] : existing.classes;
    if (cls && !canAdminAccessAcademicSection(profile.section_scope, cls.academic_section)) {
      return {
        success: false,
        error: "Forbidden: this assignment is outside your administrative section scope.",
      };
    }

    const { error: rpcErr } = await supabase.rpc("reopen_subject_assignment", {
      p_assignment_id: input.assignmentId,
    });

    if (rpcErr) {
      return { success: false, error: rpcErr.message };
    }

    revalidatePath("/portal/teacher/scores");
    revalidatePath("/portal/admin/reports");
    revalidatePath("/portal/admin/teachers");
    revalidatePath("/portal/admin/staff", "layout");
    return { success: true };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to reopen assignment" };
  }
}

/**
 * Save Form Master term remark for a student
 */
export async function saveFormTeacherRemarkAction(
  rawInput: FormTeacherRemarkInput
): Promise<ActionResult> {
  try {
    const { user, profile } = await requireAuth();
    const parse = formTeacherRemarkSchema.safeParse(rawInput);
    if (!parse.success) {
      return { success: false, error: parse.error.issues[0]?.message ?? "Invalid input" };
    }
    const input = parse.data;
    const supabase = await createClient();

    // Verify role / Form Master
    if (profile.role !== "admin") {
      const { data: fmCheck } = await supabase
        .from("class_teachers")
        .select("id")
        .eq("teacher_id", user.id)
        .eq("class_id", input.classId)
        .eq("term_id", input.termId)
        .single();

      if (!fmCheck) {
        return {
          success: false,
          error: "Unauthorized: only the assigned Form Master or an administrator can add term remarks.",
        };
      }
    }

    // Check published status
    const { data: cts } = await supabase
      .from("class_term_status")
      .select("status")
      .eq("class_id", input.classId)
      .eq("term_id", input.termId)
      .single();

    if (cts?.status === "published") {
      return {
        success: false,
        error: "This term has already been published. Remarks are locked.",
      };
    }

    const { error: upsertErr } = await supabase
      .from("class_term_remarks")
      .upsert(
        {
          student_id: input.studentId,
          class_id: input.classId,
          term_id: input.termId,
          form_teacher_remark: input.remark,
        },
        { onConflict: "student_id, term_id" }
      );

    if (upsertErr) {
      return { success: false, error: upsertErr.message };
    }

    revalidatePath("/portal/teacher/remarks");
    return { success: true };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to save remark" };
  }
}

/**
 * Save Section Head / Administrator comment for a student
 */
export async function saveAdminCommentAction(
  rawInput: AdminCommentInput
): Promise<ActionResult> {
  try {
    await requireRole(["admin"]);
    const parse = adminCommentSchema.safeParse(rawInput);
    if (!parse.success) {
      return { success: false, error: parse.error.issues[0]?.message ?? "Invalid input" };
    }
    const input = parse.data;
    const supabase = await createClient();

    // Check published status
    const { data: cts } = await supabase
      .from("class_term_status")
      .select("status")
      .eq("class_id", input.classId)
      .eq("term_id", input.termId)
      .single();

    if (cts?.status === "published") {
      return {
        success: false,
        error: "This term has already been published. Comments are locked.",
      };
    }

    const { error: upsertErr } = await supabase
      .from("class_term_remarks")
      .upsert(
        {
          student_id: input.studentId,
          class_id: input.classId,
          term_id: input.termId,
          admin_comment: input.comment,
        },
        { onConflict: "student_id, term_id" }
      );

    if (upsertErr) {
      return { success: false, error: upsertErr.message };
    }

    revalidatePath("/portal/admin/reports");
    revalidatePath("/portal/admin/remarks");
    return { success: true };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to save comment" };
  }
}

/**
 * Toggle student subject enrollment is_active flag (Form Master only)
 */
export async function toggleStudentEnrollmentAction(
  rawInput: EnrollmentToggleInput
): Promise<ActionResult> {
  try {
    const { user, profile } = await requireAuth();
    const parse = enrollmentToggleSchema.safeParse(rawInput);
    if (!parse.success) {
      return { success: false, error: parse.error.issues[0]?.message ?? "Invalid input" };
    }
    const input = parse.data;
    const supabase = await createClient();

    // Check Form Master or Admin
    if (profile.role !== "admin") {
      const { data: fmCheck } = await supabase
        .from("class_teachers")
        .select("id")
        .eq("teacher_id", user.id)
        .eq("class_id", input.classId)
        .eq("term_id", input.termId)
        .single();

      if (!fmCheck) {
        return {
          success: false,
          error: "Unauthorized: only the assigned Form Master can modify subject enrollments.",
        };
      }
    }

    // A subject without an assigned Subject Teacher for this class & term cannot be enrolled
    if (input.isActive) {
      const { data: assignedTeacher } = await supabase
        .from("teacher_subject_assignments")
        .select("id")
        .eq("class_id", input.classId)
        .eq("section_subject_id", input.sectionSubjectId)
        .eq("term_id", input.termId)
        .maybeSingle();

      if (!assignedTeacher) {
        return {
          success: false,
          error:
            "Cannot enroll student: no Subject Teacher is assigned to this subject for this class and term.",
        };
      }
    }

    const { error: upsertErr } = await supabase
      .from("student_subject_enrollments")
      .upsert(
        {
          student_id: input.studentId,
          section_subject_id: input.sectionSubjectId,
          class_id: input.classId,
          term_id: input.termId,
          is_active: input.isActive,
        },
        { onConflict: "student_id, section_subject_id, term_id" }
      );

    if (upsertErr) {
      return { success: false, error: upsertErr.message };
    }

    revalidatePath("/portal/teacher/enrollments");
    revalidatePath("/portal/teacher/scores");
    return { success: true };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to toggle enrollment" };
  }
}
