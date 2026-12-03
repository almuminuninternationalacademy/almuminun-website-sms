"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth/session";
import { normalizeNigerianPhone } from "@/lib/auth/phone";
import { generateTemporaryPassword } from "@/lib/auth/password";
import {
  canAdminAccessAcademicSection,
  createParentWithLinksSchema,
  getSafeParentEmail,
  isPlaceholderParentEmail,
  linkStudentsToParentSchema,
  unlinkStudentSchema,
  updateLinkRelationshipSchema,
  updateParentDetailsSchema,
  type CreateParentWithLinksInput,
  type ParentRelationship,
  type UpdateParentDetailsInput,
} from "./schema";
import {
  createServiceRoleClient,
  listAllAuthUsers,
  provisionParentAccount,
  type ExistingParentSummary,
} from "./provision";

export interface ParentActionResult<T = unknown> {
  success: boolean;
  error?: string;
  data?: T;
}

function revalidateParentViews(parentId?: string, studentIds?: string[]) {
  try {
    revalidatePath("/portal/admin/parents");
    if (parentId) {
      revalidatePath(`/portal/admin/parents/${parentId}`);
    }
    revalidatePath("/portal/admin/students");
    revalidatePath("/portal/admin/classes");
    revalidatePath("/portal/parent");
    for (const sid of studentIds ?? []) {
      revalidatePath(`/portal/parent/${sid}`);
    }
  } catch {
    // Safe outside Next.js request context (e.g. automated test scripts)
  }
}

/**
 * Validates that every studentId exists and is within the calling admin's section scope.
 */
async function validateStudentsInAdminScope(
  sectionScope: "primary" | "secondary" | "daarul_quran" | null,
  studentIds: string[]
): Promise<{
  ok: boolean;
  error?: string;
  students?: Array<{ id: string; full_name: string; admission_number: string; class_name: string }>;
}> {
  const adminClient = createServiceRoleClient();
  if (!adminClient) {
    return { ok: false, error: "Server service configuration missing." };
  }

  const { data: rows, error } = await adminClient
    .from("students")
    .select("id, full_name, admission_number, classes(name, academic_section)")
    .in("id", studentIds);

  if (error) {
    return { ok: false, error: `Failed to verify students: ${error.message}` };
  }

  const foundById = new Map((rows ?? []).map((r) => [r.id, r]));
  const verified: Array<{
    id: string;
    full_name: string;
    admission_number: string;
    class_name: string;
  }> = [];

  for (const sid of studentIds) {
    const row = foundById.get(sid);
    if (!row) {
      return { ok: false, error: "One or more selected students could not be found." };
    }
    const cls = Array.isArray(row.classes) ? row.classes[0] : row.classes;
    const section = cls?.academic_section ?? null;

    if (!canAdminAccessAcademicSection(sectionScope, section)) {
      return {
        ok: false,
        error: `Access denied: ${row.full_name} (${row.admission_number}) belongs to a section outside your administrative scope.`,
      };
    }

    verified.push({
      id: row.id,
      full_name: row.full_name,
      admission_number: row.admission_number,
      class_name: cls?.name ?? "Unassigned",
    });
  }

  return { ok: true, students: verified };
}

/**
 * Validates that the target profile exists and has an eligible role for ward linking
 * (pure parent OR staff member who is also a parent).
 */
async function verifyLinkableParentProfile(
  parentId: string
): Promise<{ ok: boolean; error?: string; role?: "parent" | "teacher" | "admin" }> {
  const adminClient = createServiceRoleClient();
  if (!adminClient) {
    return { ok: false, error: "Server service configuration missing." };
  }
  const { data: target, error } = await adminClient
    .from("profiles")
    .select("id, role")
    .eq("id", parentId)
    .maybeSingle();

  if (error || !target) {
    return { ok: false, error: "Target account not found." };
  }
  if (target.role !== "parent" && target.role !== "teacher" && target.role !== "admin") {
    return { ok: false, error: "Target account cannot be linked as a parent." };
  }
  return { ok: true, role: target.role };
}

/**
 * Validates that the target profile is a pure parent account (role === 'parent').
 * Staff-parents must manage password/access from Staff Management.
 */
async function verifyPureParentProfile(parentId: string): Promise<{ ok: boolean; error?: string }> {
  const check = await verifyLinkableParentProfile(parentId);
  if (!check.ok) return check;
  if (check.role !== "parent") {
    return {
      ok: false,
      error: "This is a staff account. Manage password and access from Staff Management.",
    };
  }
  return { ok: true };
}

/**
 * A2: Idempotent upsert of one or more student links onto an existing parent.
 * Enforces section scope in BOTH this server action AND Postgres RLS.
 */
export async function linkStudentsToParentAction(
  parentId: string,
  links: Array<{ studentId: string; relationship: ParentRelationship }>
): Promise<ParentActionResult<{ linkedCount: number }>> {
  const { user, profile } = await requireRole(["admin"]);

  const parsed = linkStudentsToParentSchema.safeParse({ parentId, links });
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid link input." };
  }

  const [parentCheck, studentCheck] = await Promise.all([
    verifyLinkableParentProfile(parsed.data.parentId),
    validateStudentsInAdminScope(
      profile.section_scope,
      parsed.data.links.map((l) => l.studentId)
    ),
  ]);

  if (!parentCheck.ok) {
    return { success: false, error: parentCheck.error };
  }
  if (!studentCheck.ok) {
    return { success: false, error: studentCheck.error };
  }

  // Write via caller's RLS-enforced Supabase client so DB RLS also checks section_scope
  const supabase = await createClient();
  const payload = parsed.data.links.map((l) => ({
    parent_id: parsed.data.parentId,
    student_id: l.studentId,
    relationship: l.relationship,
    linked_by: user.id,
  }));

  let { error: upsertErr } = await supabase
    .from("parent_students")
    .upsert(payload, { onConflict: "parent_id,student_id" });

  // Graceful fallback if migration 018 linked_by column hasn't been pushed yet
  if (upsertErr && upsertErr.message.includes("linked_by")) {
    const fallbackPayload = parsed.data.links.map((l) => ({
      parent_id: parsed.data.parentId,
      student_id: l.studentId,
      relationship: l.relationship,
    }));
    const retry = await supabase
      .from("parent_students")
      .upsert(fallbackPayload, { onConflict: "parent_id,student_id" });
    upsertErr = retry.error;
  }

  if (upsertErr) {
    return { success: false, error: upsertErr.message };
  }

  revalidateParentViews(
    parsed.data.parentId,
    parsed.data.links.map((l) => l.studentId)
  );
  return { success: true, data: { linkedCount: parsed.data.links.length } };
}

/**
 * A2: Remove a parent ↔ student link. Enforces section scope in BOTH action and RLS.
 */
export async function unlinkStudentFromParentAction(
  parentId: string,
  studentId: string
): Promise<ParentActionResult> {
  const { profile } = await requireRole(["admin"]);

  const parsed = unlinkStudentSchema.safeParse({ parentId, studentId });
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid unlink input." };
  }

  const studentCheck = await validateStudentsInAdminScope(profile.section_scope, [
    parsed.data.studentId,
  ]);
  if (!studentCheck.ok) {
    return { success: false, error: studentCheck.error };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("parent_students")
    .delete()
    .eq("parent_id", parsed.data.parentId)
    .eq("student_id", parsed.data.studentId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidateParentViews(parsed.data.parentId, [parsed.data.studentId]);
  return { success: true };
}

/**
 * A2: Update relationship label (father | mother | guardian | parent) on an existing link.
 */
export async function updateLinkRelationshipAction(
  parentId: string,
  studentId: string,
  relationship: ParentRelationship
): Promise<ParentActionResult> {
  const { profile } = await requireRole(["admin"]);

  const parsed = updateLinkRelationshipSchema.safeParse({ parentId, studentId, relationship });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid relationship update.",
    };
  }

  const studentCheck = await validateStudentsInAdminScope(profile.section_scope, [
    parsed.data.studentId,
  ]);
  if (!studentCheck.ok) {
    return { success: false, error: studentCheck.error };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("parent_students")
    .update({ relationship: parsed.data.relationship })
    .eq("parent_id", parsed.data.parentId)
    .eq("student_id", parsed.data.studentId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidateParentViews(parsed.data.parentId, [parsed.data.studentId]);
  return { success: true };
}

export interface CreateParentWithLinksData {
  duplicate?: boolean;
  isStaff?: boolean;
  matchedBy?: "phone" | "email";
  existingParent?: ExistingParentSummary;
  parentId?: string;
  fullName?: string;
  phone?: string;
  displayEmail?: string | null;
  temporaryPassword?: string | null;
  linkedChildren?: Array<{
    studentId: string;
    fullName: string;
    admissionNumber: string;
    className: string;
    relationship: ParentRelationship;
  }>;
}

/**
 * A4: Create a standalone parent account and optionally link selected existing students.
 * If duplicate phone or email is detected, returns { duplicate: true, existingParent } without mutating.
 */
export async function createParentWithLinksAction(
  rawInput: CreateParentWithLinksInput
): Promise<ParentActionResult<CreateParentWithLinksData>> {
  const { user, profile } = await requireRole(["admin"]);

  const parsed = createParentWithLinksSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid parent input." };
  }

  const input = parsed.data;

  // Pre-validate selected students against admin's section scope BEFORE creating any auth user
  let verifiedStudents: Array<{
    id: string;
    full_name: string;
    admission_number: string;
    class_name: string;
  }> = [];

  if (input.links.length > 0) {
    const check = await validateStudentsInAdminScope(
      profile.section_scope,
      input.links.map((l) => l.studentId)
    );
    if (!check.ok) {
      return { success: false, error: check.error };
    }
    verifiedStudents = check.students ?? [];
  }

  const provisioned = await provisionParentAccount({
    fullName: input.fullName,
    phone: input.phone,
    email: input.email || null,
    createdBy: user.id,
  });

  if (!provisioned.success || !provisioned.data) {
    return { success: false, error: provisioned.error || "Failed to provision parent account." };
  }

  if (!provisioned.data.isNew) {
    return {
      success: true,
      data: {
        duplicate: true,
        isStaff: provisioned.data.isStaff,
        matchedBy: provisioned.data.matchedBy,
        existingParent: provisioned.data.existingParent,
      },
    };
  }

  const parentId = provisioned.data.parentId;
  const linkedChildren: NonNullable<CreateParentWithLinksData["linkedChildren"]> = [];

  if (input.links.length > 0) {
    const linkRes = await linkStudentsToParentAction(parentId, input.links);
    if (!linkRes.success) {
      return {
        success: false,
        error: `Parent account was created, but linking students failed: ${linkRes.error}`,
      };
    }

    const byId = new Map(verifiedStudents.map((s) => [s.id, s]));
    for (const l of input.links) {
      const s = byId.get(l.studentId);
      if (s) {
        linkedChildren.push({
          studentId: s.id,
          fullName: s.full_name,
          admissionNumber: s.admission_number,
          className: s.class_name,
          relationship: l.relationship,
        });
      }
    }
  }

  revalidateParentViews(
    parentId,
    input.links.map((l) => l.studentId)
  );

  return {
    success: true,
    data: {
      duplicate: false,
      parentId,
      fullName: input.fullName,
      phone: provisioned.data.normalizedPhone,
      displayEmail: provisioned.data.displayEmail,
      temporaryPassword: provisioned.data.temporaryPassword,
      linkedChildren,
    },
  };
}

/**
 * A4: Edit parent full name, phone, and optional real email.
 * Adding a real email to a phone-only parent replaces the internal placeholder email
 * in auth.users and clears profiles.login_email_is_placeholder.
 */
export async function updateParentDetailsAction(
  rawInput: UpdateParentDetailsInput
): Promise<ParentActionResult<{ displayEmail: string | null; phone: string }>> {
  await requireRole(["admin"]);

  const parsed = updateParentDetailsSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid details." };
  }

  const { parentId, fullName, phone, email } = parsed.data;
  const normalizedPhone = normalizeNigerianPhone(phone);
  if (!normalizedPhone) {
    return { success: false, error: "Invalid Nigerian phone number." };
  }

  const adminClient = createServiceRoleClient();
  if (!adminClient) {
    return { success: false, error: "Server service configuration missing." };
  }

  const parentCheck = await verifyPureParentProfile(parentId);
  if (!parentCheck.ok) {
    return { success: false, error: parentCheck.error };
  }

  // Phone uniqueness / conflict check (excluding self)
  const { data: phoneConflicts } = await adminClient
    .from("profiles")
    .select("id, full_name, role")
    .eq("phone", normalizedPhone)
    .neq("id", parentId);

  if (phoneConflicts && phoneConflicts.length > 0) {
    const conflict = phoneConflicts[0];
    return {
      success: false,
      error: `Phone number ${normalizedPhone} is already used by ${conflict.full_name} (${conflict.role}).`,
    };
  }

  const { data: currentAuthRes, error: currentAuthErr } =
    await adminClient.auth.admin.getUserById(parentId);
  if (currentAuthErr || !currentAuthRes.user) {
    return { success: false, error: "Parent auth record not found." };
  }

  const currentAuthUser = currentAuthRes.user;
  const currentAuthEmail = currentAuthUser.email?.toLowerCase() ?? "";
  const trimmedNewEmail = (email ?? "").trim().toLowerCase();

  let finalAuthEmail = currentAuthEmail;
  let nextIsPlaceholder = isPlaceholderParentEmail(currentAuthEmail);

  if (trimmedNewEmail && trimmedNewEmail !== currentAuthEmail) {
    // Check email uniqueness / conflict across auth.users
    const listed = await listAllAuthUsers(adminClient);
    if (listed.error) {
      return { success: false, error: `Auth lookup failed: ${listed.error}` };
    }
    const emailConflict = listed.users.find(
      (u) => u.id !== parentId && u.email?.toLowerCase() === trimmedNewEmail
    );
    if (emailConflict) {
      return {
        success: false,
        error: `Email address ${trimmedNewEmail} is already registered to another account.`,
      };
    }
    finalAuthEmail = trimmedNewEmail;
    nextIsPlaceholder = false;
  }

  const { error: authUpdateErr } = await adminClient.auth.admin.updateUserById(parentId, {
    ...(finalAuthEmail !== currentAuthEmail ? { email: finalAuthEmail, email_confirm: true } : {}),
    app_metadata: {
      ...(currentAuthUser.app_metadata ?? {}),
      login_email_is_placeholder: nextIsPlaceholder,
    },
    user_metadata: {
      ...(currentAuthUser.user_metadata ?? {}),
      full_name: fullName,
      phone: normalizedPhone,
    },
  });

  if (authUpdateErr) {
    return { success: false, error: `Failed to update parent auth record: ${authUpdateErr.message}` };
  }

  let { error: profileUpdateErr } = await adminClient
    .from("profiles")
    .update({
      full_name: fullName,
      phone: normalizedPhone,
      login_email_is_placeholder: nextIsPlaceholder,
    })
    .eq("id", parentId);

  if (profileUpdateErr && profileUpdateErr.message.includes("login_email_is_placeholder")) {
    const retry = await adminClient
      .from("profiles")
      .update({ full_name: fullName, phone: normalizedPhone })
      .eq("id", parentId);
    profileUpdateErr = retry.error;
  }

  if (profileUpdateErr) {
    return { success: false, error: `Failed to update parent profile: ${profileUpdateErr.message}` };
  }

  revalidateParentViews(parentId);
  return {
    success: true,
    data: {
      phone: normalizedPhone,
      displayEmail: getSafeParentEmail(finalAuthEmail, nextIsPlaceholder),
    },
  };
}

/**
 * A4 (TERMINAL): Admin-issued password reset for a parent account.
 * Generates a fresh temporary password, sets must_change_password = true, and returns it once.
 */
export async function resetParentPasswordAction(
  parentId: string
): Promise<ParentActionResult<{ temporaryPassword: string }>> {
  await requireRole(["admin"]);

  const parentCheck = await verifyPureParentProfile(parentId);
  if (!parentCheck.ok) {
    return { success: false, error: parentCheck.error };
  }

  const adminClient = createServiceRoleClient();
  if (!adminClient) {
    return { success: false, error: "Server service configuration missing." };
  }

  const { data: userRes, error: fetchErr } = await adminClient.auth.admin.getUserById(parentId);
  if (fetchErr || !userRes.user) {
    return { success: false, error: "Parent auth record not found." };
  }

  const temporaryPassword = generateTemporaryPassword();

  const { error: updateAuthErr } = await adminClient.auth.admin.updateUserById(parentId, {
    password: temporaryPassword,
    app_metadata: {
      ...(userRes.user.app_metadata ?? {}),
      must_change_password: true,
    },
  });

  if (updateAuthErr) {
    return { success: false, error: `Failed to reset password: ${updateAuthErr.message}` };
  }

  await adminClient
    .from("profiles")
    .update({ must_change_password: true })
    .eq("id", parentId);

  revalidateParentViews(parentId);
  return { success: true, data: { temporaryPassword } };
}

/**
 * A4: Disable (ban) or Enable (unban) a parent's login without deleting account or links.
 */
export async function toggleParentLoginStatusAction(
  parentId: string,
  disable: boolean
): Promise<ParentActionResult<{ disabled: boolean }>> {
  await requireRole(["admin"]);

  const parentCheck = await verifyPureParentProfile(parentId);
  if (!parentCheck.ok) {
    return { success: false, error: parentCheck.error };
  }

  const adminClient = createServiceRoleClient();
  if (!adminClient) {
    return { success: false, error: "Server service configuration missing." };
  }

  const { error } = await adminClient.auth.admin.updateUserById(parentId, {
    ban_duration: disable ? "876000h" : "none",
  });

  if (error) {
    return {
      success: false,
      error: `Failed to ${disable ? "disable" : "enable"} login: ${error.message}`,
    };
  }

  revalidateParentViews(parentId);
  return { success: true, data: { disabled: disable } };
}

export interface StudentSearchOption {
  id: string;
  fullName: string;
  admissionNumber: string;
  className: string;
  academicSection: string;
  existingParents: Array<{
    parentId: string;
    fullName: string;
    relationship: string;
  }>;
}

/**
 * Debounced student search scoped to the calling admin's sections,
 * including any already-linked parents so admins see "Mother already linked".
 */
export async function searchStudentsForLinkingAction(
  query: string
): Promise<ParentActionResult<StudentSearchOption[]>> {
  const { profile } = await requireRole(["admin"]);
  const supabase = await createClient();

  const trimmed = query.trim();
  let q = supabase
    .from("students")
    .select(
      `
      id,
      full_name,
      admission_number,
      classes (
        name,
        academic_section
      ),
      parent_students (
        parent_id,
        relationship,
        profiles:parent_id (
          full_name
        )
      )
    `
    )
    .order("full_name", { ascending: true })
    .limit(20);

  if (trimmed.length > 0) {
    const escaped = trimmed.replace(/[%_,]/g, "");
    q = q.or(`full_name.ilike.%${escaped}%,admission_number.ilike.%${escaped}%`);
  }

  const { data, error } = await q;
  if (error) {
    return { success: false, error: error.message };
  }

  const results: StudentSearchOption[] = [];
  for (const row of data ?? []) {
    const cls = Array.isArray(row.classes) ? row.classes[0] : row.classes;
    if (!canAdminAccessAcademicSection(profile.section_scope, cls?.academic_section ?? null)) {
      continue;
    }

    const links = (row.parent_students ?? []) as unknown as Array<{
      parent_id: string;
      relationship: string | null;
      profiles: { full_name: string } | Array<{ full_name: string }> | null;
    }>;

    results.push({
      id: row.id,
      fullName: row.full_name,
      admissionNumber: row.admission_number,
      className: cls?.name ?? "Unassigned",
      academicSection: cls?.academic_section ?? "",
      existingParents: links.map((l) => {
        const prof = Array.isArray(l.profiles) ? l.profiles[0] : l.profiles;
        return {
          parentId: l.parent_id,
          fullName: prof?.full_name ?? "Parent",
          relationship: l.relationship ?? "parent",
        };
      }),
    });
  }

  return { success: true, data: results };
}

export interface ParentSearchOption {
  id: string;
  fullName: string;
  phone: string | null;
  displayEmail: string | null;
  linkedCount: number;
}

/**
 * Search existing parent accounts by name or phone (for student-side "Link parent").
 */
export async function searchParentsForLinkingAction(
  query: string
): Promise<ParentActionResult<ParentSearchOption[]>> {
  await requireRole(["admin"]);
  const adminClient = createServiceRoleClient();
  if (!adminClient) {
    return { success: false, error: "Server service configuration missing." };
  }

  const trimmed = query.trim();
  const normalizedPhone = normalizeNigerianPhone(trimmed);

  let q = adminClient
    .from("profiles")
    .select("id, full_name, phone, login_email_is_placeholder, parent_students!parent_students_parent_id_fkey(id)")
    .eq("role", "parent")
    .order("full_name", { ascending: true })
    .limit(20);

  if (trimmed.length > 0) {
    const escaped = trimmed.replace(/[%_,]/g, "");
    if (normalizedPhone) {
      q = q.or(`full_name.ilike.%${escaped}%,phone.ilike.%${escaped}%,phone.eq.${normalizedPhone}`);
    } else {
      q = q.or(`full_name.ilike.%${escaped}%,phone.ilike.%${escaped}%`);
    }
  }

  const { data, error } = await q;
  let rows: Array<{
    id: string;
    full_name: string;
    phone: string | null;
    login_email_is_placeholder?: boolean;
    parent_students?: Array<{ id: string }>;
  }> = (data as typeof rows) ?? [];

  if (error) {
    // Fallback query without login_email_is_placeholder or explicit FK hint
    let fb = adminClient
      .from("profiles")
      .select("id, full_name, phone")
      .eq("role", "parent")
      .order("full_name", { ascending: true })
      .limit(20);
    if (trimmed.length > 0) {
      const escaped = trimmed.replace(/[%_,]/g, "");
      fb = fb.or(`full_name.ilike.%${escaped}%,phone.ilike.%${escaped}%`);
    }
    const retry = await fb;
    if (retry.error) {
      return { success: false, error: retry.error.message };
    }
    rows = retry.data ?? [];
  }

  const results: ParentSearchOption[] = rows.map((r) => ({
    id: r.id,
    fullName: r.full_name,
    phone: r.phone,
    displayEmail: null,
    linkedCount: Array.isArray(r.parent_students) ? r.parent_students.length : 0,
  }));

  return { success: true, data: results };
}
