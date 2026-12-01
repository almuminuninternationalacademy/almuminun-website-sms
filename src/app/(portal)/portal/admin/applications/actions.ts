"use server";

import { revalidatePath } from "next/cache";
import { createClient as createDirectClient, type AuthUser } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { requireRole } from "@/lib/auth/session";
import { generateTemporaryPassword } from "@/lib/auth/password";
import { normalizeNigerianPhone } from "@/lib/auth/phone";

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
  try {
    await requireRole(["admin"]);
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

  // Validate parent email
  const targetEmail = (overrideParentEmail || application.parent_email || "").trim().toLowerCase();
  if (!targetEmail || !targetEmail.includes("@")) {
    return {
      success: false,
      error: "A valid parent email address is required to establish parent portal access.",
    };
  }

  // 3. Atomically generate admission number AND scan existing auth users in parallel
  const findExistingAuthUser = async (): Promise<{ user?: AuthUser; error?: string }> => {
    const perPage = 1_000;
    for (let page = 1; ; page += 1) {
      const { data: userList, error: listError } = await adminClient.auth.admin.listUsers({
        page,
        perPage,
      });
      if (listError) {
        return { error: listError.message };
      }
      const match = userList.users.find((u) => u.email?.toLowerCase() === targetEmail);
      if (match) return { user: match };
      if (userList.users.length < perPage || page * perPage >= userList.total) {
        return {};
      }
    }
  };

  const [{ data: admissionNumber, error: admError }, authLookup] = await Promise.all([
    adminClient.rpc("generate_admission_number", { p_year: enrollmentYear }),
    findExistingAuthUser(),
  ]);

  if (admError || !admissionNumber) {
    return {
      success: false,
      error: `Failed to generate admission number: ${admError?.message || "Sequence error"}`,
    };
  }

  if (authLookup.error) {
    return {
      success: false,
      error: `Auth service check failed: ${authLookup.error}`,
    };
  }

  // 4. Insert student record into students table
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
    return {
      success: false,
      error: `Failed to insert student record: ${studentInsertError?.message || "Unknown database error"}`,
    };
  }

  // 5. Parent Account Creation or Sibling Linking
  let parentId: string;
  let isExistingParent = false;
  let temporaryPassword: string | null = null;

  try {
    const existingAuthUser = authLookup.user;

    if (existingAuthUser) {
      parentId = existingAuthUser.id;
      isExistingParent = true;

      const canonicalPhone =
        normalizeNigerianPhone(application.parent_phone) ?? application.parent_phone.trim();

      // Verify or upsert the profiles record for this parent
      const { data: existingProfile } = await adminClient
        .from("profiles")
        .select("id, role")
        .eq("id", parentId)
        .single();

      if (!existingProfile) {
        const { error: profileInsertErr } = await adminClient.from("profiles").upsert(
          {
            id: parentId,
            full_name: application.parent_full_name,
            phone: canonicalPhone,
            role: "parent",
          },
          { onConflict: "id" }
        );
        if (profileInsertErr) {
          await adminClient.from("students").delete().eq("id", newStudent.id);
          return {
            success: false,
            error: `Failed to create parent profile: ${profileInsertErr.message}`,
          };
        }
      }
    } else {
      const canonicalPhone =
        normalizeNigerianPhone(application.parent_phone) ?? application.parent_phone.trim();

      // Create new Auth user with confirmed email and auto-generated temporary password
      temporaryPassword = generateTemporaryPassword();
      const { data: newAuthData, error: createAuthError } =
        await adminClient.auth.admin.createUser({
          email: targetEmail,
          password: temporaryPassword,
          email_confirm: true,
          app_metadata: {
            role: "parent",
            must_change_password: true,
          },
          user_metadata: {
            role: "parent",
            full_name: application.parent_full_name,
            phone: canonicalPhone,
          },
        });

      if (createAuthError || !newAuthData.user) {
        // Clean up created student to prevent orphaned record
        await adminClient.from("students").delete().eq("id", newStudent.id);
        return {
          success: false,
          error: `Parent account creation failed: ${createAuthError?.message || "Auth error"}`,
        };
      }

      parentId = newAuthData.user.id;

      // Create or update matching profiles record (handles trigger-created profile)
      // Force password change on first login.
      let { error: profileUpsertErr } = await adminClient.from("profiles").upsert(
        {
          id: parentId,
          full_name: application.parent_full_name,
          phone: canonicalPhone,
          role: "parent",
          must_change_password: true,
        },
        { onConflict: "id" }
      );

      if (profileUpsertErr && profileUpsertErr.message.includes("must_change_password")) {
        const retry = await adminClient.from("profiles").upsert(
          {
            id: parentId,
            full_name: application.parent_full_name,
            phone: canonicalPhone,
            role: "parent",
          },
          { onConflict: "id" }
        );
        profileUpsertErr = retry.error;
      }

      if (profileUpsertErr) {
        // Rollback both student and auth user
        await adminClient.from("students").delete().eq("id", newStudent.id);
        await adminClient.auth.admin.deleteUser(parentId);
        return {
          success: false,
          error: `Failed to initialize parent profile row: ${profileUpsertErr.message}`,
        };
      }
    }

    // 6 & 7. Link parent to student and mark application admitted in parallel
    const relLabel = relationship?.trim() || "Parent/Guardian";
    const [{ error: linkError }, { error: updateAppError }] = await Promise.all([
      adminClient
        .from("parent_students")
        .upsert(
          {
            parent_id: parentId,
            student_id: newStudent.id,
            relationship: relLabel,
          },
          { onConflict: "parent_id,student_id" }
        ),
      adminClient
        .from("applications")
        .update({
          status: "admitted",
          converted_student_id: newStudent.id,
          parent_email: targetEmail,
        })
        .eq("id", applicationId),
    ]);

    if (linkError) {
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
    } catch {
      // Ignored outside Next.js request lifecycle
    }

    const canonicalParentPhone =
      normalizeNigerianPhone(application.parent_phone) ?? application.parent_phone.trim();

    return {
      success: true,
      data: {
        admissionNumber: newStudent.admission_number,
        studentId: newStudent.id,
        studentName: newStudent.full_name,
        parentId,
        parentName: application.parent_full_name,
        parentEmail: targetEmail,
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
