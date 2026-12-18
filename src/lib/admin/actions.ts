"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";
import { requireRole } from "@/lib/auth/session";
import { canAdminAccessAcademicSection } from "@/lib/parents/schema";
import { isDevStudentDeleteEnabled } from "./feature-flags";
import { getTodayNigeriaDate } from "@/lib/academic/school-days";
import {
  sessionSchema,
  updateTermDatesSchema,
  classSchema,
  subjectSchema,
  updateSubjectNameSchema,
  sectionOfferingSchema,
  teacherProvisionSchema,
  promoteTeacherToAdminSchema,
  formMasterAssignmentSchema,
  subjectTeacherAssignmentSchema,
  studentOnboardingSchema,
  bulkStudentRowSchema,
  updateStudentNameSchema,
  deleteStudentSchema,
  type SessionInput,
  type UpdateTermDatesInput,
  type ClassInput,
  type SubjectInput,
  type UpdateSubjectNameInput,
  type SectionOfferingInput,
  type TeacherProvisionInput,
  type PromoteTeacherToAdminInput,
  type FormMasterAssignmentInput,
  type SubjectTeacherAssignmentInput,
  type StudentOnboardingInput,
  type BulkStudentRow,
  type UpdateStudentNameInput,
  type DeleteStudentInput,
} from "./schema";

export interface ActionResult<T = unknown> {
  error?: string;
  success?: boolean;
  data?: T;
}

// ----------------------------------------------------
// 1. Session & Active Term Actions
// ----------------------------------------------------

export async function createSessionAction(input: SessionInput): Promise<ActionResult> {
  await requireRole(["admin"]);
  const parsed = sessionSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid session data" };
  }

  const { label, makeCurrent, activeTerm } = parsed.data;
  const supabase = await createClient();

  // Insert session
  const { data: newSession, error: sessionError } = await supabase
    .from("sessions")
    .insert({ label, is_current: false })
    .select("id")
    .single();

  if (sessionError || !newSession) {
    return { error: sessionError?.message || "Failed to create academic session" };
  }

  // Create the 3 standard terms for this session (starts_on defaults to creation date; ends_on stays Pending)
  const createdDate = getTodayNigeriaDate();
  const termNames: Array<"first" | "second" | "third"> = ["first", "second", "third"];
  const termInserts = termNames.map((name) => ({
    session_id: newSession.id,
    name,
    is_current: false,
    starts_on: createdDate,
    ends_on: null,
  }));

  const { data: insertedTerms, error: termsError } = await supabase
    .from("terms")
    .insert(termInserts)
    .select("id, name");

  if (termsError || !insertedTerms) {
    return { error: termsError?.message || "Failed to create terms for session" };
  }

  // If user requested to activate this session immediately
  if (makeCurrent) {
    const targetTerm = insertedTerms.find((t) => t.name === activeTerm);
    if (targetTerm) {
      const { error: activateError } = await supabase.rpc("set_active_session_and_term", {
        p_session_id: newSession.id,
        p_term_id: targetTerm.id,
      });
      if (activateError) {
        return { error: activateError.message };
      }
    }
  }

  revalidatePath("/portal/admin");
  return { success: true };
}

export async function setActiveSessionAndTermAction(
  sessionId: string,
  termId: string
): Promise<ActionResult> {
  await requireRole(["admin"]);
  const supabase = await createClient();

  const { error } = await supabase.rpc("set_active_session_and_term", {
    p_session_id: sessionId,
    p_term_id: termId,
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/portal");
  return { success: true };
}

export async function updateTermDatesAction(
  input: UpdateTermDatesInput
): Promise<ActionResult> {
  await requireRole(["admin"]);
  const parsed = updateTermDatesSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid term date input" };
  }

  const { termId, startsOn, endsOn, nextTermBegins } = parsed.data;
  const supabase = await createClient();

  let { error } = await supabase
    .from("terms")
    .update({
      starts_on: startsOn,
      ends_on: endsOn,
      next_term_begins: nextTermBegins,
    })
    .eq("id", termId);

  if (error && error.message.includes("next_term_begins")) {
    if (nextTermBegins !== null) {
      return {
        error:
          "Next Term Resumption Date requires Migration 027 to be applied first. Start/End dates can still be saved.",
      };
    }
    const retry = await supabase
      .from("terms")
      .update({
        starts_on: startsOn,
        ends_on: endsOn,
      })
      .eq("id", termId);
    error = retry.error;
  }

  if (error) {
    return { error: error.message || "Failed to update term dates" };
  }

  revalidatePath("/portal/admin/sessions");
  revalidatePath("/portal/teacher/attendance");
  revalidatePath("/portal/admin/reports");
  revalidatePath("/portal/parent");
  return { success: true };
}

// ----------------------------------------------------
// 2. Subject Catalog & Section Offerings Actions
// ----------------------------------------------------

export async function seedDefaultCatalogAction(): Promise<ActionResult> {
  await requireRole(["admin"]);
  const supabase = await createClient();

  const { data, error } = await supabase.rpc("seed_default_catalog_and_offerings");
  if (error) {
    return { error: error.message };
  }

  revalidatePath("/portal/admin/subjects");
  return { success: true, data };
}

export async function createSubjectAction(input: SubjectInput): Promise<ActionResult> {
  const { user } = await requireRole(["admin"]);
  const parsed = subjectSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid subject details" };
  }

  const { name, abbreviation, nameAr } = parsed.data;
  const supabase = await createClient();

  let { error } = await supabase.from("subjects").insert({
    name,
    abbreviation: abbreviation.toUpperCase(),
    name_ar: nameAr && nameAr.length > 0 ? nameAr : null,
    created_by: user.id,
  });

  if (error && error.message.includes("name_ar")) {
    const retry = await supabase.from("subjects").insert({
      name,
      abbreviation: abbreviation.toUpperCase(),
      created_by: user.id,
    });
    error = retry.error;
  }

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/portal/admin/subjects");
  return { success: true };
}

export async function updateSubjectNameAction(
  input: UpdateSubjectNameInput
): Promise<ActionResult> {
  await requireRole(["admin"]);
  const parsed = updateSubjectNameSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid subject name" };
  }

  const { subjectId, name, nameAr } = parsed.data;
  const supabase = await createClient();

  const updatePayload: { name: string; name_ar?: string | null } = { name };
  if (nameAr !== undefined) {
    updatePayload.name_ar = nameAr.length > 0 ? nameAr : null;
  }

  let { error } = await supabase
    .from("subjects")
    .update(updatePayload)
    .eq("id", subjectId);

  if (error && error.message.includes("name_ar")) {
    const retry = await supabase
      .from("subjects")
      .update({ name })
      .eq("id", subjectId);
    error = retry.error;
  }

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/portal/admin/subjects");
  revalidatePath("/portal/teacher/scores");
  revalidatePath("/portal/admin/reports", "layout");
  return { success: true };
}

export async function addSectionOfferingAction(input: SectionOfferingInput): Promise<ActionResult> {
  const { user, profile } = await requireRole(["admin"]);
  const parsed = sectionOfferingSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid section offering" };
  }

  const { academicSection, subjectId } = parsed.data;

  // Enforce section scope
  if (profile.section_scope === "primary" && academicSection !== "primary") {
    return { error: "You only have administrative permissions for the Primary section." };
  }
  if (profile.section_scope === "secondary" && academicSection !== "jss" && academicSection !== "sss") {
    return { error: "You only have administrative permissions for the Secondary section." };
  }
  if (profile.section_scope === "daarul_quran" && academicSection !== "daarul_quran") {
    return { error: "You only have administrative permissions for the Daarul-Qur'an section." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("section_subjects").insert({
    academic_section: academicSection,
    subject_id: subjectId,
    code: "", // Populated automatically by trigger_set_section_subject_code
    selected_by: user.id,
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/portal/admin/subjects");
  return { success: true };
}

export async function toggleSectionOfferingAction(
  sectionSubjectId: string,
  isActive: boolean
): Promise<ActionResult> {
  await requireRole(["admin"]);
  const supabase = await createClient();

  const { error } = await supabase
    .from("section_subjects")
    .update({ is_active: isActive })
    .eq("id", sectionSubjectId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/portal/admin/subjects");
  return { success: true };
}

// ----------------------------------------------------
// 3. Class Management Actions
// ----------------------------------------------------

export async function createClassAction(input: ClassInput): Promise<ActionResult> {
  await requireRole(["admin"]);
  const parsed = classSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid class data" };
  }

  const { name, academicSection, sessionId } = parsed.data;
  const supabase = await createClient();

  const { error } = await supabase.from("classes").insert({
    name,
    academic_section: academicSection,
    session_id: sessionId,
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/portal/admin/classes");
  return { success: true };
}

// ----------------------------------------------------
// 4. Teacher Management & Assignment Actions
// ----------------------------------------------------

export async function provisionTeacherAction(input: TeacherProvisionInput): Promise<ActionResult> {
  await requireRole(["admin"]);
  const parsed = teacherProvisionSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid staff details" };
  }

  const { fullName, email, password, phone, role = "teacher", jobTitle, sectionScope } = parsed.data;

  const formattedSectionScope = sectionScope === "all" ? null : sectionScope || null;
  const formattedJobTitle = jobTitle?.trim() || (role === "admin" ? "Administrator" : "Subject Teacher");

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

  if (serviceKey && supabaseUrl) {
    const { createClient: createDirectClient } = await import("@supabase/supabase-js");
    const adminClient = createDirectClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: userData, error: createError } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: fullName,
        role: role,
        job_title: formattedJobTitle,
        section_scope: formattedSectionScope,
        phone: phone || null,
      },
    });

    if (createError) {
      return { error: createError.message };
    }

    if (!userData.user) {
      return { error: "Failed to create staff account" };
    }
  } else {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          role: role,
          job_title: formattedJobTitle,
          section_scope: formattedSectionScope,
          phone: phone || null,
        },
      },
    });

    if (error) {
      return { error: error.message };
    }

    if (!data.user) {
      return { error: "Failed to create staff account" };
    }
  }

  revalidatePath("/portal/admin/teachers");
  return { success: true };
}

export const provisionStaffAction = provisionTeacherAction;

/**
 * Promote an already-provisioned teacher to an Administrator with a job title
 * and section scope (preserving their existing login credentials and teaching assignments).
 */
export async function promoteTeacherToAdminAction(
  input: PromoteTeacherToAdminInput
): Promise<ActionResult> {
  await requireRole(["admin"]);
  const parsed = promoteTeacherToAdminSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid administrator appointment details" };
  }

  const { teacherId, jobTitle, sectionScope } = parsed.data;
  const formattedSectionScope = sectionScope === "all" ? null : sectionScope;

  const supabase = await createClient();
  const { data: targetProfile, error: lookupError } = await supabase
    .from("profiles")
    .select("id, full_name, role")
    .eq("id", teacherId)
    .single();

  if (lookupError || !targetProfile) {
    return { error: "Selected teacher account was not found." };
  }

  if (targetProfile.role === "admin") {
    return { error: `${targetProfile.full_name} is already an Administrator.` };
  }

  if (targetProfile.role !== "teacher") {
    return { error: "Only provisioned teacher accounts can be appointed as Administrators." };
  }

  const { error: updateError } = await supabase
    .from("profiles")
    .update({
      role: "admin",
      job_title: jobTitle,
      section_scope: formattedSectionScope,
    })
    .eq("id", teacherId)
    .eq("role", "teacher");

  if (updateError) {
    return { error: updateError.message || "Failed to appoint administrator." };
  }

  // Keep auth user_metadata in sync (best-effort)
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (serviceKey && supabaseUrl) {
    try {
      const { createClient: createDirectClient } = await import("@supabase/supabase-js");
      const adminClient = createDirectClient(supabaseUrl, serviceKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      await adminClient.auth.admin.updateUserById(teacherId, {
        user_metadata: {
          role: "admin",
          job_title: jobTitle,
          section_scope: formattedSectionScope,
        },
      });
    } catch {
      // profiles table is the authoritative source of truth
    }
  }

  revalidatePath("/portal/admin/teachers");
  revalidatePath(`/portal/admin/staff/${teacherId}`);
  return { success: true };
}

export async function assignFormMasterAction(input: FormMasterAssignmentInput): Promise<ActionResult> {
  const { profile } = await requireRole(["admin"]);
  const parsed = formMasterAssignmentSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid assignment details" };
  }

  const { teacherId, classId, termId } = parsed.data;
  const supabase = await createClient();

  // Enforce section scope for section-scoped admins
  const { data: targetClass, error: classErr } = await supabase
    .from("classes")
    .select("academic_section")
    .eq("id", classId)
    .maybeSingle();

  if (classErr || !targetClass) {
    return { error: "Selected class not found." };
  }

  if (!canAdminAccessAcademicSection(profile.section_scope, targetClass.academic_section)) {
    return { error: "Forbidden: this class is outside your administrative section scope." };
  }

  // class_teachers has UNIQUE(class_id, term_id)
  const { error } = await supabase
    .from("class_teachers")
    .upsert(
      { teacher_id: teacherId, class_id: classId, term_id: termId },
      { onConflict: "class_id,term_id" }
    );

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/portal/admin/teachers");
  revalidatePath("/portal/admin/staff", "layout");
  return { success: true };
}

export async function removeFormMasterAction(classTeacherId: string): Promise<ActionResult> {
  const { profile } = await requireRole(["admin"]);
  const supabase = await createClient();

  const { data: existing, error: fetchErr } = await supabase
    .from("class_teachers")
    .select("id, classes(academic_section)")
    .eq("id", classTeacherId)
    .maybeSingle();

  if (fetchErr || !existing) {
    return { error: "Form Master assignment not found." };
  }

  const cls = Array.isArray(existing.classes) ? existing.classes[0] : existing.classes;
  if (cls && !canAdminAccessAcademicSection(profile.section_scope, cls.academic_section)) {
    return { error: "Forbidden: this assignment is outside your administrative section scope." };
  }

  const { error } = await supabase.from("class_teachers").delete().eq("id", classTeacherId);
  if (error) {
    return { error: error.message };
  }

  revalidatePath("/portal/admin/teachers");
  revalidatePath("/portal/admin/staff", "layout");
  return { success: true };
}

export async function assignSubjectTeacherAction(
  input: SubjectTeacherAssignmentInput
): Promise<ActionResult> {
  const { profile } = await requireRole(["admin"]);
  const parsed = subjectTeacherAssignmentSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid subject assignment" };
  }

  const { teacherId, sectionSubjectId, classId, termId } = parsed.data;
  const supabase = await createClient();

  const { data: targetClass, error: classErr } = await supabase
    .from("classes")
    .select("academic_section")
    .eq("id", classId)
    .maybeSingle();

  if (classErr || !targetClass) {
    return { error: "Selected class not found." };
  }

  if (!canAdminAccessAcademicSection(profile.section_scope, targetClass.academic_section)) {
    return { error: "Forbidden: this class is outside your administrative section scope." };
  }

  // teacher_subject_assignments has UNIQUE(section_subject_id, class_id, term_id)
  const { error } = await supabase
    .from("teacher_subject_assignments")
    .upsert(
      {
        teacher_id: teacherId,
        section_subject_id: sectionSubjectId,
        class_id: classId,
        term_id: termId,
      },
      { onConflict: "section_subject_id,class_id,term_id" }
    );

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/portal/admin/teachers");
  revalidatePath("/portal/admin/staff", "layout");
  revalidatePath("/portal/teacher/enrollments");
  return { success: true };
}

export async function removeSubjectTeacherAction(assignmentId: string): Promise<ActionResult> {
  const { profile } = await requireRole(["admin"]);
  const supabase = await createClient();

  const { data: existing, error: fetchErr } = await supabase
    .from("teacher_subject_assignments")
    .select("id, classes(academic_section)")
    .eq("id", assignmentId)
    .maybeSingle();

  if (fetchErr || !existing) {
    return { error: "Subject assignment not found." };
  }

  const cls = Array.isArray(existing.classes) ? existing.classes[0] : existing.classes;
  if (cls && !canAdminAccessAcademicSection(profile.section_scope, cls.academic_section)) {
    return { error: "Forbidden: this assignment is outside your administrative section scope." };
  }

  const { error } = await supabase
    .from("teacher_subject_assignments")
    .delete()
    .eq("id", assignmentId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/portal/admin/teachers");
  revalidatePath("/portal/admin/staff", "layout");
  revalidatePath("/portal/teacher/enrollments");
  return { success: true };
}

// ----------------------------------------------------
// 5. Student Onboarding Actions
// ----------------------------------------------------

export async function enrollStudentAction(input: StudentOnboardingInput): Promise<ActionResult<{ admissionNumber: string }>> {
  await requireRole(["admin"]);
  const parsed = studentOnboardingSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid student enrollment data" };
  }

  const { fullName, classId, enrollmentYear } = parsed.data;
  const supabase = await createClient();

  // Atomically generate admission number from Postgres sequence counter
  const { data: admissionNumber, error: admError } = await supabase.rpc(
    "generate_admission_number",
    { p_year: enrollmentYear }
  );

  if (admError || !admissionNumber) {
    return { error: admError?.message || "Failed to generate admission number" };
  }

  // Insert student record (Trigger automatically auto-enrolls into active subjects)
  const { data: newStudent, error: insertError } = await supabase
    .from("students")
    .insert({
      admission_number: admissionNumber,
      full_name: fullName,
      class_id: classId,
      enrollment_year: enrollmentYear,
    })
    .select("id, admission_number")
    .single();

  if (insertError || !newStudent) {
    return { error: insertError?.message || "Failed to save student record" };
  }

  revalidatePath("/portal/admin/students");
  return { success: true, data: { admissionNumber: newStudent.admission_number } };
}

export async function bulkEnrollStudentsAction(
  rows: BulkStudentRow[],
  classMapByName: Record<string, string> // name -> classId
): Promise<ActionResult<{ insertedCount: number }>> {
  await requireRole(["admin"]);
  const supabase = await createClient();

  const validBatch: Array<{ full_name: string; class_id: string; enrollment_year: number }> = [];

  for (const row of rows) {
    const parsed = bulkStudentRowSchema.safeParse(row);
    if (!parsed.success) continue;

    const classId = classMapByName[row.className.trim()];
    if (!classId) continue;

    validBatch.push({
      full_name: row.fullName.trim(),
      class_id: classId,
      enrollment_year: row.enrollmentYear,
    });
  }

  if (validBatch.length === 0) {
    return { success: true, data: { insertedCount: 0 } };
  }

  // Chunk in batches of 50 for database throughput and execution safety
  let totalInserted = 0;
  const CHUNK_SIZE = 50;

  for (let i = 0; i < validBatch.length; i += CHUNK_SIZE) {
    const chunk = validBatch.slice(i, i + CHUNK_SIZE);
    const { data, error } = await supabase.rpc("bulk_enroll_students", {
      p_students: chunk,
    });

    if (error) {
      // Fallback to sequential insertion if batch RPC encounters issue
      for (const item of chunk) {
        const { data: admNo } = await supabase.rpc("generate_admission_number", {
          p_year: item.enrollment_year,
        });
        if (admNo) {
          const { error: insErr } = await supabase.from("students").insert({
            admission_number: admNo,
            full_name: item.full_name,
            class_id: item.class_id,
            enrollment_year: item.enrollment_year,
          });
          if (!insErr) totalInserted++;
        }
      }
    } else {
      const res = data as { inserted_count?: number } | null;
      totalInserted += res?.inserted_count ?? chunk.length;
    }
  }

  try {
    revalidatePath("/portal/admin/students");
  } catch {
    // In standalone script/test environments, revalidatePath can be safely caught
  }

  return { success: true, data: { insertedCount: totalInserted } };
}

/**
 * [DEV-ONLY] Allow admins to edit a student's full_name during development.
 * Admission number remains immutable. Remove/restrict before production cutover.
 */
export async function updateStudentNameAction(
  input: UpdateStudentNameInput
): Promise<ActionResult> {
  await requireRole(["admin"]);
  const parsed = updateStudentNameSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid student name" };
  }

  const { studentId, fullName } = parsed.data;
  const supabase = await createClient();

  const { error } = await supabase
    .from("students")
    .update({ full_name: fullName })
    .eq("id", studentId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/portal/admin/students");
  revalidatePath("/portal/admin/classes");
  revalidatePath("/portal/admin/reports");
  revalidatePath("/portal/teacher/scores");
  revalidatePath("/portal/teacher/attendance");
  revalidatePath("/portal/teacher/remarks");
  return { success: true };
}

/**
 * [DEV-ONLY] Allow admins to delete a student and dependent academic records
 * during development/testing. Gated behind ENABLE_DEV_STUDENT_DELETE (OFF by
 * default and unconditionally disabled against the production project).
 */
export async function deleteStudentAction(
  input: DeleteStudentInput
): Promise<ActionResult> {
  await requireRole(["admin"]);

  if (!isDevStudentDeleteEnabled()) {
    return {
      error:
        "Permanent student deletion is disabled in this environment (ENABLE_DEV_STUDENT_DELETE is off).",
    };
  }

  const parsed = deleteStudentSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid student ID" };
  }

  const { studentId } = parsed.data;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceKey) {
    return { error: "Server configuration missing for student deletion." };
  }

  const { createClient: createDirectClient } = await import("@supabase/supabase-js");
  const adminClient = createDirectClient<Database>(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Unlink any converted application row referencing this student
  const { error: appErr } = await adminClient
    .from("applications")
    .update({ converted_student_id: null })
    .eq("converted_student_id", studentId);
  if (appErr) {
    return { error: `Failed to unlink application: ${appErr.message}` };
  }

  // Delete dependent records that reference students(id) without ON DELETE CASCADE
  for (const table of [
    "subject_scores",
    "attendance",
    "class_term_remarks",
    "student_subject_enrollments",
    "parent_students",
  ] as const) {
    const { error: depErr } = await adminClient
      .from(table)
      .delete()
      .eq("student_id", studentId);
    if (depErr) {
      return { error: `Failed to clear ${table}: ${depErr.message}` };
    }
  }

  const { error: deleteErr } = await adminClient
    .from("students")
    .delete()
    .eq("id", studentId);

  if (deleteErr) {
    return { error: deleteErr.message };
  }

  revalidatePath("/portal/admin/students");
  revalidatePath("/portal/admin/classes");
  revalidatePath("/portal/admin/reports");
  revalidatePath("/portal/admin");
  return { success: true };
}
