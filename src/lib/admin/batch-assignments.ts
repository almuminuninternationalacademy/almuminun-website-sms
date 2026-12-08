"use server";

import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";
import { requireRole } from "@/lib/auth/session";
import {
  batchSubjectAssignmentSchema,
  type BatchSubjectAssignmentInput,
} from "@/lib/admin/schema";
import { canAdminAccessAcademicSection } from "@/lib/parents/schema";

type AdminSectionScope = Database["public"]["Enums"]["admin_section_scope"];

export interface SubjectConflictItem {
  sectionSubjectId: string;
  assignmentId: string;
  subjectCode: string;
  subjectName: string;
  currentTeacherId: string;
  currentTeacherName: string;
  draftScoreStudentCount: number;
}

export interface SubjectBlockedItem {
  sectionSubjectId: string;
  subjectCode: string;
  subjectName: string;
  reason: "submitted" | "published";
  currentTeacherName: string | null;
  message: string;
}

export interface BatchAssignmentResult {
  success?: boolean;
  error?: string;
  mode?: "check" | "overwrite" | "unassigned_only";
  unassignedIds?: string[];
  alreadyAssignedSameTeacherIds?: string[];
  conflicts?: SubjectConflictItem[];
  blocked?: SubjectBlockedItem[];
  assignedCount?: number;
  reassignedCount?: number;
  skippedSameTeacherCount?: number;
  skippedConflictCount?: number;
  reassignedFromNames?: string[];
}

export interface BatchAssignExecutionContext {
  supabase: SupabaseClient<Database>;
  adminSectionScope: AdminSectionScope | null;
  /** Internal test hook: forces a mid-batch failure after the first write to verify atomicity/rollback. */
  simulateFailureAfterFirstWrite?: boolean;
  /** Skip Next.js revalidatePath when called from standalone test scripts. */
  skipRevalidate?: boolean;
}

/**
 * Core batch assignment engine shared by the Server Action and automated tests.
 * Validates section scope, active section_subjects membership, published class-term lock,
 * and submitted-subject lock before performing any writes.
 */
export async function executeBatchSubjectAssignment(
  rawInput: BatchSubjectAssignmentInput,
  ctx: BatchAssignExecutionContext
): Promise<BatchAssignmentResult> {
  const parsed = batchSubjectAssignmentSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid batch assignment input." };
  }

  const { teacherId, classId, termId, mode } = parsed.data;
  const uniqueSubjectIds = Array.from(new Set(parsed.data.sectionSubjectIds));
  const { supabase, adminSectionScope } = ctx;

  // Round 1 (parallel): class, target teacher, class_term_status, requested section_subjects, existing assignments
  const [classRes, teacherRes, ctsRes, secSubRes, existingRes] = await Promise.all([
    supabase
      .from("classes")
      .select("id, name, academic_section")
      .eq("id", classId)
      .maybeSingle(),
    supabase
      .from("profiles")
      .select("id, full_name, role")
      .eq("id", teacherId)
      .maybeSingle(),
    supabase
      .from("class_term_status")
      .select("status")
      .eq("class_id", classId)
      .eq("term_id", termId)
      .maybeSingle(),
    supabase
      .from("section_subjects")
      .select("id, code, academic_section, is_active, subjects(name)")
      .in("id", uniqueSubjectIds),
    supabase
      .from("teacher_subject_assignments")
      .select(
        "id, teacher_id, section_subject_id, is_submitted, profiles:profiles!teacher_subject_assignments_teacher_id_fkey(full_name)"
      )
      .eq("class_id", classId)
      .eq("term_id", termId)
      .in("section_subject_id", uniqueSubjectIds),
  ]);

  const targetClass = classRes.data;
  if (!targetClass) {
    return { error: "Selected class not found." };
  }

  if (!canAdminAccessAcademicSection(adminSectionScope, targetClass.academic_section)) {
    return { error: "Forbidden: this class is outside your administrative section scope." };
  }

  const targetTeacher = teacherRes.data;
  if (!targetTeacher || (targetTeacher.role !== "teacher" && targetTeacher.role !== "admin")) {
    return { error: "Target teacher profile not found or is not a staff account." };
  }

  // Validate every requested section_subject_id belongs to the class's section and is active
  const secSubMap = new Map<
    string,
    { id: string; code: string; academicSection: string; isActive: boolean; subjectName: string }
  >();
  for (const row of secSubRes.data ?? []) {
    const subObj = Array.isArray(row.subjects) ? row.subjects[0] : row.subjects;
    secSubMap.set(row.id, {
      id: row.id,
      code: row.code,
      academicSection: row.academic_section,
      isActive: row.is_active,
      subjectName: subObj?.name ?? row.code,
    });
  }

  for (const subId of uniqueSubjectIds) {
    const sub = secSubMap.get(subId);
    if (!sub) {
      return { error: "One or more selected subjects could not be found." };
    }
    if (!sub.isActive) {
      return { error: `Subject ${sub.code} (${sub.subjectName}) is inactive and cannot be assigned.` };
    }
    if (sub.academicSection !== targetClass.academic_section) {
      return {
        error: `Cross-section assignment rejected: ${sub.code} (${sub.subjectName}) does not belong to ${targetClass.name}'s section (${targetClass.academic_section.toUpperCase()}).`,
      };
    }
  }

  // Published class-term -> BLOCKED for all modes
  if (ctsRes.data?.status === "published") {
    const blocked: SubjectBlockedItem[] = uniqueSubjectIds.map((subId) => {
      const sub = secSubMap.get(subId)!;
      return {
        sectionSubjectId: subId,
        subjectCode: sub.code,
        subjectName: sub.subjectName,
        reason: "published",
        currentTeacherName: null,
        message: "Results published — unpublish first to reassign.",
      };
    });
    return {
      success: false,
      error: "Results published — unpublish first to assign or reassign subjects.",
      mode,
      unassignedIds: [],
      alreadyAssignedSameTeacherIds: [],
      conflicts: [],
      blocked,
    };
  }

  // Classify each selected subject
  const existingBySubId = new Map<
    string,
    { id: string; teacherId: string; teacherName: string; isSubmitted: boolean }
  >();
  for (const row of existingRes.data ?? []) {
    const prof = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    existingBySubId.set(row.section_subject_id, {
      id: row.id,
      teacherId: row.teacher_id,
      teacherName: prof?.full_name ?? "Another Teacher",
      isSubmitted: row.is_submitted,
    });
  }

  const unassignedIds: string[] = [];
  const alreadyAssignedSameTeacherIds: string[] = [];
  const rawConflicts: Array<{
    sectionSubjectId: string;
    assignmentId: string;
    subjectCode: string;
    subjectName: string;
    currentTeacherId: string;
    currentTeacherName: string;
  }> = [];
  const blocked: SubjectBlockedItem[] = [];

  for (const subId of uniqueSubjectIds) {
    const sub = secSubMap.get(subId)!;
    const existing = existingBySubId.get(subId);
    if (!existing) {
      unassignedIds.push(subId);
    } else if (existing.teacherId === teacherId) {
      alreadyAssignedSameTeacherIds.push(subId);
    } else if (existing.isSubmitted) {
      blocked.push({
        sectionSubjectId: subId,
        subjectCode: sub.code,
        subjectName: sub.subjectName,
        reason: "submitted",
        currentTeacherName: existing.teacherName,
        message: `Scores submitted by ${existing.teacherName} — cannot reassign. Ask the Section Head to reopen it first.`,
      });
    } else {
      rawConflicts.push({
        sectionSubjectId: subId,
        assignmentId: existing.id,
        subjectCode: sub.code,
        subjectName: sub.subjectName,
        currentTeacherId: existing.teacherId,
        currentTeacherName: existing.teacherName,
      });
    }
  }

  // Compute existing draft score student counts for conflicting subjects in ONE batched query
  const draftCountBySubId = new Map<string, number>();
  if (rawConflicts.length > 0 && mode === "check") {
    const conflictSubIds = rawConflicts.map((c) => c.sectionSubjectId);
    const [studentsRes, scoresRes] = await Promise.all([
      supabase.from("students").select("id").eq("class_id", classId),
      supabase
        .from("subject_scores")
        .select("student_id, section_subject_id, ca1, ca2, exam")
        .eq("term_id", termId)
        .in("section_subject_id", conflictSubIds),
    ]);
    const classStudentIds = new Set((studentsRes.data ?? []).map((s) => s.id));
    const scoredStudentsPerSub = new Map<string, Set<string>>();
    for (const sc of scoresRes.data ?? []) {
      if (!classStudentIds.has(sc.student_id)) continue;
      if (sc.ca1 === null && sc.ca2 === null && sc.exam === null) continue;
      const set = scoredStudentsPerSub.get(sc.section_subject_id) ?? new Set<string>();
      set.add(sc.student_id);
      scoredStudentsPerSub.set(sc.section_subject_id, set);
    }
    for (const [subId, set] of scoredStudentsPerSub.entries()) {
      draftCountBySubId.set(subId, set.size);
    }
  }

  const conflicts: SubjectConflictItem[] = rawConflicts.map((c) => ({
    ...c,
    draftScoreStudentCount: draftCountBySubId.get(c.sectionSubjectId) ?? 0,
  }));

  // Mode: "check" -> dry-run only, write nothing
  if (mode === "check") {
    return {
      success: true,
      mode: "check",
      unassignedIds,
      alreadyAssignedSameTeacherIds,
      conflicts,
      blocked,
    };
  }

  // Mode: "overwrite" -> strictly reject if any submitted subject was sent
  if (mode === "overwrite" && blocked.length > 0) {
    const blockedList = blocked.map((b) => b.subjectCode).join(", ");
    return {
      success: false,
      error: `Cannot reassign submitted subject(s): ${blockedList}. Ask the Section Head to reopen them first.`,
      mode,
      conflicts,
      blocked,
    };
  }

  // Try atomic Postgres RPC first (unless testing fallback/failure simulation)
  if (!ctx.simulateFailureAfterFirstWrite) {
    const { data: rpcData, error: rpcErr } = await supabase.rpc(
      "batch_assign_subject_teachers",
      {
        p_teacher_id: teacherId,
        p_class_id: classId,
        p_term_id: termId,
        p_section_subject_ids: uniqueSubjectIds,
        p_mode: mode,
      }
    );

    if (!rpcErr && rpcData && typeof rpcData === "object") {
      const payload = rpcData as {
        assignedCount?: number;
        reassignedCount?: number;
        skippedSameTeacherCount?: number;
        skippedConflictCount?: number;
      };
      const reassignedFromNames = Array.from(
        new Set(rawConflicts.map((c) => c.currentTeacherName))
      );

      if (!ctx.skipRevalidate) {
        try {
          revalidatePath("/portal/admin/teachers");
          revalidatePath("/portal/admin/staff", "layout");
          revalidatePath("/portal/teacher/enrollments");
        } catch {
          // Safe in non-Next script environments
        }
      }

      return {
        success: true,
        mode,
        assignedCount: payload.assignedCount ?? 0,
        reassignedCount: payload.reassignedCount ?? 0,
        skippedSameTeacherCount: payload.skippedSameTeacherCount ?? 0,
        skippedConflictCount: payload.skippedConflictCount ?? 0,
        reassignedFromNames: mode === "overwrite" ? reassignedFromNames : [],
      };
    }

    // If RPC exists and returned a real business/DB error (not function-missing), surface it
    const isRpcMissing =
      rpcErr &&
      (rpcErr.code === "42883" ||
        rpcErr.code === "PGRST202" ||
        rpcErr.message.includes("batch_assign_subject_teachers"));
    if (rpcErr && !isRpcMissing) {
      return { success: false, error: rpcErr.message };
    }
  }

  // Fallback atomic batch with explicit rollback (used when migration 019 hasn't been applied yet)
  const insertedIds: string[] = [];
  const updatedSnapshots: Array<{ id: string; previousTeacherId: string }> = [];

  try {
    // 1. Insert unassigned subjects
    for (let i = 0; i < unassignedIds.length; i++) {
      const subId = unassignedIds[i];
      if (ctx.simulateFailureAfterFirstWrite && i === 1) {
        throw new Error("Simulated mid-batch failure for atomicity verification.");
      }

      const { data: inserted, error: insErr } = await supabase
        .from("teacher_subject_assignments")
        .insert({
          teacher_id: teacherId,
          section_subject_id: subId,
          class_id: classId,
          term_id: termId,
        })
        .select("id")
        .single();

      if (insErr || !inserted) {
        throw new Error(insErr?.message ?? "Failed to insert subject assignment.");
      }
      insertedIds.push(inserted.id);
    }

    // 2. Overwrite draft conflicts via IN-PLACE UPDATE teacher_id (preserves row id & draft scores)
    if (mode === "overwrite") {
      for (const conflict of rawConflicts) {
        if (ctx.simulateFailureAfterFirstWrite && insertedIds.length > 0) {
          throw new Error("Simulated mid-batch failure for atomicity verification.");
        }

        const { error: updErr } = await supabase
          .from("teacher_subject_assignments")
          .update({ teacher_id: teacherId })
          .eq("id", conflict.assignmentId)
          .eq("is_submitted", false);

        if (updErr) {
          throw new Error(updErr.message);
        }
        updatedSnapshots.push({
          id: conflict.assignmentId,
          previousTeacherId: conflict.currentTeacherId,
        });
      }
    }
  } catch (err: unknown) {
    // Roll back every write made so far so the batch is all-or-nothing
    if (insertedIds.length > 0) {
      await supabase
        .from("teacher_subject_assignments")
        .delete()
        .in("id", insertedIds);
    }
    for (const snap of updatedSnapshots) {
      await supabase
        .from("teacher_subject_assignments")
        .update({ teacher_id: snap.previousTeacherId })
        .eq("id", snap.id);
    }
    return {
      success: false,
      error: err instanceof Error ? err.message : "Batch assignment failed; no changes were saved.",
    };
  }

  if (!ctx.skipRevalidate) {
    try {
      revalidatePath("/portal/admin/teachers");
      revalidatePath("/portal/admin/staff", "layout");
      revalidatePath("/portal/teacher/enrollments");
    } catch {
      // Safe in non-Next script environments
    }
  }

  const reassignedFromNames =
    mode === "overwrite"
      ? Array.from(new Set(rawConflicts.map((c) => c.currentTeacherName)))
      : [];

  return {
    success: true,
    mode,
    assignedCount: insertedIds.length,
    reassignedCount: updatedSnapshots.length,
    skippedSameTeacherCount: alreadyAssignedSameTeacherIds.length,
    skippedConflictCount:
      mode === "unassigned_only" ? rawConflicts.length + blocked.length : 0,
    reassignedFromNames,
  };
}

/**
 * Next.js Server Action for multi-subject assignment with conflict check and overwrite handling.
 */
export async function assignSubjectsToTeacherAction(
  input: BatchSubjectAssignmentInput
): Promise<BatchAssignmentResult> {
  const { profile } = await requireRole(["admin"]);
  const supabase = await createClient();

  return executeBatchSubjectAssignment(input, {
    supabase,
    adminSectionScope: profile.section_scope,
  });
}
