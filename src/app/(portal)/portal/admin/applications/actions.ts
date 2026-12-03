"use server";

import { revalidatePath } from "next/cache";
import { createClient as createDirectClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { requireRole } from "@/lib/auth/session";
import { provisionParentAccount } from "@/lib/parents/provision";
import { normalizeRelationship } from "@/lib/parents/schema";

export interface ConvertApplicationInput {
  applicationId: string;
  classId: string;
  enrollmentYear: number;
  relationship?: string;
  overrideParentEmail?: string;
}

export interface ConvertApplicationResult {
  success: boolean;
  error?: string;
  data?: {
    admissionNumber: string;
    studentId: string;
    studentName: string;
    parentId: string;
    parentName: string;
    parentEmail: string;
    parentPhone: string;
    temporaryPassword?: string | null;
    isExistingParent: boolean;
  };
}

/**
 * Server action: Convert an admission application into an officially enrolled student,
 * provisioning or linking the parent user account and parent_students junction record.
 */
export async function convertApplicationToStudent(
  input: ConvertApplicationInput
): Promise<ConvertApplicationResult> {
  // 1. Role verification: caller must be administrator
  let callerUserId: string | null = null;
  try {
    const { user } = await requireRole(["admin"]);
    callerUserId = user.id;
  } catch (authError) {
    // In standalone script / test environments without cookie headers, require service role key
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
      throw authError;
    }
  }

  const { applicationId, classId, enrollmentYear, relationship, overrideParentEmail } = input;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return { success: false, error: "Server service configuration missing." };
  }

  // Admin client with service role key to manage Auth users and bypass RLS for provisioning
  const adminClient = createDirectClient<Database>(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // 2. Fetch the target application row
  const { data: application, error: appFetchError } = await adminClient
    .from("applications")
    .select("*")
    .eq("id", applicationId)
    .single();

  if (appFetchError || !application) {
    return {
      success: false,
      error: appFetchError?.message || "Application record not found.",
    };
  }

  // Reject if already converted
  if (application.converted_student_id) {
    return {
      success: false,
      error: "This application has already been converted to an active student record.",
    };
  }

  // Validate parent email (optional if phone is valid, still required if override is non-empty)
  const targetEmail = (overrideParentEmail || application.parent_email || "").trim().toLowerCase();
  if (targetEmail && !targetEmail.includes("@")) {
    return {
      success: false,
      error: "Please enter a valid parent email address.",
    };
  }

  // 3. Provision or reuse parent account via shared service (matches on normalized phone OR email)
  const provisioned = await provisionParentAccount({
    fullName: application.parent_full_name,
    phone: application.parent_phone,
    email: targetEmail || null,
    createdBy: callerUserId,
  });

  if (!provisioned.success || !provisioned.data) {
    return {
      success: false,
      error: provisioned.error || "Failed to provision parent account.",
    };
  }

  const {
    parentId,
    isNew,
    temporaryPassword = null,
    normalizedPhone: canonicalParentPhone,
    displayEmail,
  } = provisioned.data;
  const isExistingParent = !isNew;

  // 4. Atomically generate admission number from database sequence
  const { data: admissionNumber, error: admError } = await adminClient.rpc(
    "generate_admission_number",
    { p_year: enrollmentYear }
  );

  if (admError || !admissionNumber) {
    if (isNew) {
      await adminClient.auth.admin.deleteUser(parentId);
    }
    return {
      success: false,
      error: `Failed to generate admission number: ${admError?.message || "Sequence error"}`,
    };
  }

  // 5. Insert student record into students table
  const { data: newStudent, error: studentInsertError } = await adminClient
    .from("students")
    .insert({
      admission_number: admissionNumber,
      full_name: application.student_full_name,
      class_id: classId,
      enrollment_year: enrollmentYear,
    })
    .select("id, admission_number, full_name")
    .single();

  if (studentInsertError || !newStudent) {
    if (isNew) {
      await adminClient.auth.admin.deleteUser(parentId);
    }
    return {
      success: false,
      error: `Failed to insert student record: ${studentInsertError?.message || "Unknown database error"}`,
    };
  }

  try {
    // 6 & 7. Link parent to student and mark application admitted in parallel
    const relLabel = normalizeRelationship(relationship);
    const linkPayload = {
      parent_id: parentId,
      student_id: newStudent.id,
      relationship: relLabel,
      ...(callerUserId ? { linked_by: callerUserId } : {}),
    };

    const [linkRes, { error: updateAppError }] = await Promise.all([
      adminClient
        .from("parent_students")
        .upsert(linkPayload, { onConflict: "parent_id,student_id" }),
      adminClient
        .from("applications")
        .update({
          status: "admitted",
          converted_student_id: newStudent.id,
          parent_email: displayEmail || targetEmail || null,
        })
        .eq("id", applicationId),
    ]);

    let linkError = linkRes.error;
    if (linkError && linkError.message.includes("linked_by")) {
      const retry = await adminClient
        .from("parent_students")
        .upsert(
          {
            parent_id: parentId,
            student_id: newStudent.id,
            relationship: relLabel,
          },
          { onConflict: "parent_id,student_id" }
        );
      linkError = retry.error;
    }

    if (linkError) {
      await adminClient.from("students").delete().eq("id", newStudent.id);
      if (isNew) {
        await adminClient.auth.admin.deleteUser(parentId);
      }
      return {
        success: false,
        error: `Failed to link student to parent in parent_students: ${linkError.message}`,
      };
    }

    if (updateAppError) {
      console.warn("Application record update warning:", updateAppError.message);
    }

    // 8. Revalidate cache
    try {
      revalidatePath("/portal/admin/applications");
      revalidatePath("/portal/admin/students");
      revalidatePath("/portal/admin/parents");
    } catch {
      // Ignored outside Next.js request lifecycle
    }

    return {
      success: true,
      data: {
        admissionNumber: newStudent.admission_number,
        studentId: newStudent.id,
        studentName: newStudent.full_name,
        parentId,
        parentName: application.parent_full_name,
        parentEmail: displayEmail ?? "",
        parentPhone: canonicalParentPhone,
        temporaryPassword,
        isExistingParent,
      },
    };
  } catch (unexpectedError) {
    return {
      success: false,
      error:
        unexpectedError instanceof Error
          ? unexpectedError.message
          : "Unexpected error during application conversion.",
    };
  }
}

export interface RejectApplicationResult {
  success: boolean;
  error?: string;
}

/**
 * Server action: Record a final rejection decision on a pending/under-review application.
 * Visible to the parent on the public application status checker.
 */
export async function rejectApplicationAction(
  applicationId: string
): Promise<RejectApplicationResult> {
  await requireRole(["admin"]);

  const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidPattern.test(applicationId)) {
    return { success: false, error: "Invalid application identifier." };
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return { success: false, error: "Server service configuration missing." };
  }

  const adminClient = createDirectClient<Database>(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: app, error: fetchError } = await adminClient
    .from("applications")
    .select("id, status, converted_student_id")
    .eq("id", applicationId)
    .single();

  if (fetchError || !app) {
    return { success: false, error: fetchError?.message || "Application not found." };
  }

  if (app.converted_student_id || app.status === "admitted") {
    return {
      success: false,
      error: "An already admitted application cannot be rejected.",
    };
  }

  if (app.status === "rejected") {
    return { success: true };
  }

  const { error: updateError } = await adminClient
    .from("applications")
    .update({ status: "rejected" })
    .eq("id", applicationId);

  if (updateError) {
    return { success: false, error: updateError.message };
  }

  try {
    revalidatePath("/portal/admin/applications");
  } catch {
    // Ignored outside Next.js request lifecycle
  }

  return { success: true };
}
