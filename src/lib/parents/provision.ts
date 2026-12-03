import * as crypto from "crypto";
import { createClient as createDirectClient, type AuthUser, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { normalizeNigerianPhone } from "@/lib/auth/phone";
import { generateTemporaryPassword } from "@/lib/auth/password";
import {
  PLACEHOLDER_EMAIL_DOMAIN,
  getSafeParentEmail,
  isPlaceholderParentEmail,
} from "./schema";

export function createServiceRoleClient(): SupabaseClient<Database> | null {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) return null;
  return createDirectClient<Database>(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

/**
 * Paginates all Supabase Auth users (perPage: 1000) to avoid the default 50-user cap.
 */
export async function listAllAuthUsers(
  adminClient: SupabaseClient<Database>
): Promise<{ users: AuthUser[]; error?: string }> {
  const perPage = 1_000;
  const allUsers: AuthUser[] = [];
  for (let page = 1; ; page += 1) {
    const { data, error } = await adminClient.auth.admin.listUsers({ page, perPage });
    if (error) {
      return { users: [], error: error.message };
    }
    allUsers.push(...data.users);
    if (data.users.length < perPage || page * perPage >= data.total) {
      break;
    }
  }
  return { users: allUsers };
}

export interface ProvisionParentInput {
  fullName: string;
  phone: string;
  email?: string | null;
  createdBy?: string | null;
  /** Optional pre-fetched auth user list to avoid repeated listUsers calls during bulk import */
  cachedAuthUsers?: AuthUser[];
}

export interface ExistingParentSummary {
  id: string;
  fullName: string;
  phone: string | null;
  displayEmail: string | null;
  isPlaceholderEmail: boolean;
  role: "parent" | "teacher" | "admin";
  jobTitle?: string | null;
  isStaff: boolean;
}

export interface ProvisionParentSuccess {
  parentId: string;
  isNew: boolean;
  isStaff: boolean;
  temporaryPassword?: string | null;
  normalizedPhone: string;
  displayEmail: string | null;
  isPlaceholderEmail: boolean;
  matchedBy?: "phone" | "email";
  existingParent?: ExistingParentSummary;
}

export interface ProvisionParentResult {
  success: boolean;
  error?: string;
  roleConflict?: boolean;
  data?: ProvisionParentSuccess;
}

/**
 * Server-only shared parent account provisioning service.
 * Used by online applicant conversion, manual admin creation, and bulk parent CSV import.
 *
 * Guarantees:
 * - Phone is required and normalized to canonical Nigerian 11-digit format (0XXXXXXXXXX).
 * - Email is optional; phone-only parents receive an internal non-routable placeholder email
 *   (`p-<uuid>@parents.almuminun.invalid`) with `profiles.login_email_is_placeholder = true`.
 * - Duplicate detection checks normalized phone OR email BEFORE creating anything.
 * - Role conflicts (phone/email belonging to teacher or admin) are refused cleanly.
 * - Full rollback (auth user deletion) if profile upsert fails.
 */
export async function provisionParentAccount(
  input: ProvisionParentInput
): Promise<ProvisionParentResult> {
  const adminClient = createServiceRoleClient();
  if (!adminClient) {
    return { success: false, error: "Server service configuration missing." };
  }

  const trimmedName = input.fullName.trim();
  if (trimmedName.length < 2) {
    return { success: false, error: "Parent full name must be at least 2 characters." };
  }

  const normalizedPhone = normalizeNigerianPhone(input.phone);
  if (!normalizedPhone) {
    return {
      success: false,
      error: "A valid Nigerian phone number is required (e.g. 08031234567 or +2348031234567).",
    };
  }

  const rawEmail = (input.email ?? "").trim().toLowerCase();
  const hasRealEmail = rawEmail.length > 0;
  if (hasRealEmail) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
      return { success: false, error: "Invalid email address format." };
    }
    if (isPlaceholderParentEmail(rawEmail)) {
      return { success: false, error: "Reserved internal email domain cannot be used." };
    }
  }

  // 1. Check existing profile by normalized phone (parent OR staff-parent)
  const { data: phoneMatches, error: phoneErr } = await adminClient
    .from("profiles")
    .select("id, full_name, role, job_title, phone, login_email_is_placeholder")
    .eq("phone", normalizedPhone);

  let phoneProfiles: Array<{
    id: string;
    full_name: string;
    role: string;
    job_title?: string | null;
    phone: string | null;
    login_email_is_placeholder?: boolean;
  }> = phoneMatches ?? [];

  // Fallback if migration 018 hasn't added login_email_is_placeholder yet
  if (phoneErr && phoneErr.message.includes("login_email_is_placeholder")) {
    const fallback = await adminClient
      .from("profiles")
      .select("id, full_name, role, job_title, phone")
      .eq("phone", normalizedPhone);
    if (fallback.error) {
      return { success: false, error: `Failed to check existing phone: ${fallback.error.message}` };
    }
    phoneProfiles = fallback.data ?? [];
  } else if (phoneErr) {
    return { success: false, error: `Failed to check existing phone: ${phoneErr.message}` };
  }

  const matchedByPhone = phoneProfiles[0];
  if (matchedByPhone) {
    if (
      matchedByPhone.role !== "parent" &&
      matchedByPhone.role !== "teacher" &&
      matchedByPhone.role !== "admin"
    ) {
      return {
        success: false,
        roleConflict: true,
        error: `Phone number ${normalizedPhone} belongs to an unsupported account role (${matchedByPhone.role}).`,
      };
    }

    const isStaff = matchedByPhone.role !== "parent";
    const { data: existingAuth } = await adminClient.auth.admin.getUserById(matchedByPhone.id);
    const authEmail = existingAuth?.user?.email ?? null;
    const isPlaceholder =
      !isStaff &&
      isPlaceholderParentEmail(authEmail, matchedByPhone.login_email_is_placeholder);
    const safeEmail = isStaff ? authEmail : getSafeParentEmail(authEmail, isPlaceholder);

    return {
      success: true,
      data: {
        parentId: matchedByPhone.id,
        isNew: false,
        isStaff,
        temporaryPassword: null,
        normalizedPhone,
        displayEmail: safeEmail,
        isPlaceholderEmail: isPlaceholder,
        matchedBy: "phone",
        existingParent: {
          id: matchedByPhone.id,
          fullName: matchedByPhone.full_name,
          phone: matchedByPhone.phone,
          displayEmail: safeEmail,
          isPlaceholderEmail: isPlaceholder,
          role: matchedByPhone.role as "parent" | "teacher" | "admin",
          jobTitle: matchedByPhone.job_title ?? null,
          isStaff,
        },
      },
    };
  }

  // 2. Check existing user by email in auth.users (parent OR staff-parent)
  if (hasRealEmail) {
    let authUsers = input.cachedAuthUsers;
    if (!authUsers) {
      const listed = await listAllAuthUsers(adminClient);
      if (listed.error) {
        return { success: false, error: `Auth service check failed: ${listed.error}` };
      }
      authUsers = listed.users;
    }

    const existingAuthUser = authUsers.find(
      (u) => u.email?.toLowerCase() === rawEmail
    );

    if (existingAuthUser) {
      const { data: existingProfile, error: profErr } = await adminClient
        .from("profiles")
        .select("id, full_name, role, job_title, phone")
        .eq("id", existingAuthUser.id)
        .maybeSingle();

      if (profErr) {
        return { success: false, error: `Failed to verify existing user profile: ${profErr.message}` };
      }

      const existingRole =
        existingProfile?.role ??
        (existingAuthUser.app_metadata?.role as string | undefined) ??
        "parent";

      if (
        existingRole !== "parent" &&
        existingRole !== "teacher" &&
        existingRole !== "admin"
      ) {
        return {
          success: false,
          roleConflict: true,
          error: `Email ${rawEmail} belongs to an unsupported account role (${existingRole}).`,
        };
      }

      const isStaff = existingRole !== "parent";

      // Ensure parent profile row exists for legacy auth-only parent (never mutate staff role)
      if (!existingProfile && !isStaff) {
        const { error: upsertErr } = await adminClient.from("profiles").upsert(
          {
            id: existingAuthUser.id,
            full_name: trimmedName,
            phone: normalizedPhone,
            role: "parent",
          },
          { onConflict: "id" }
        );
        if (upsertErr) {
          return { success: false, error: `Failed to initialize existing parent profile: ${upsertErr.message}` };
        }
      }

      return {
        success: true,
        data: {
          parentId: existingAuthUser.id,
          isNew: false,
          isStaff,
          temporaryPassword: null,
          normalizedPhone: existingProfile?.phone ?? normalizedPhone,
          displayEmail: rawEmail,
          isPlaceholderEmail: false,
          matchedBy: "email",
          existingParent: {
            id: existingAuthUser.id,
            fullName: existingProfile?.full_name ?? trimmedName,
            phone: existingProfile?.phone ?? normalizedPhone,
            displayEmail: rawEmail,
            isPlaceholderEmail: false,
            role: existingRole as "parent" | "teacher" | "admin",
            jobTitle: existingProfile?.job_title ?? null,
            isStaff,
          },
        },
      };
    }
  }

  // 3. Provision new parent auth user + profile with explicit rollback on failure
  const isPlaceholderEmail = !hasRealEmail;
  const authEmail = hasRealEmail
    ? rawEmail
    : `p-${crypto.randomUUID()}@${PLACEHOLDER_EMAIL_DOMAIN}`;
  const temporaryPassword = generateTemporaryPassword();

  const { data: newAuthData, error: createAuthError } =
    await adminClient.auth.admin.createUser({
      email: authEmail,
      password: temporaryPassword,
      email_confirm: true,
      app_metadata: {
        role: "parent",
        must_change_password: true,
        login_email_is_placeholder: isPlaceholderEmail,
      },
      user_metadata: {
        role: "parent",
        full_name: trimmedName,
        phone: normalizedPhone,
      },
    });

  if (createAuthError || !newAuthData.user) {
    return {
      success: false,
      error: `Parent account creation failed: ${createAuthError?.message || "Auth error"}`,
    };
  }

  const parentId = newAuthData.user.id;

  // Upsert profiles row (handles any auth.users insert trigger cleanly)
  let { error: profileUpsertErr } = await adminClient.from("profiles").upsert(
    {
      id: parentId,
      full_name: trimmedName,
      phone: normalizedPhone,
      role: "parent",
      must_change_password: true,
      login_email_is_placeholder: isPlaceholderEmail,
    },
    { onConflict: "id" }
  );

  // Graceful fallback if migration 018 column is not yet present in DB
  if (profileUpsertErr && profileUpsertErr.message.includes("login_email_is_placeholder")) {
    const retry = await adminClient.from("profiles").upsert(
      {
        id: parentId,
        full_name: trimmedName,
        phone: normalizedPhone,
        role: "parent",
        must_change_password: true,
      },
      { onConflict: "id" }
    );
    profileUpsertErr = retry.error;
  }

  if (profileUpsertErr) {
    // Explicit rollback of created auth user so no orphan auth user remains
    await adminClient.auth.admin.deleteUser(parentId);
    return {
      success: false,
      error: `Failed to initialize parent profile: ${profileUpsertErr.message}`,
    };
  }

  // Keep optional caller cache in sync for bulk imports
  if (input.cachedAuthUsers) {
    input.cachedAuthUsers.push(newAuthData.user);
  }

  return {
    success: true,
    data: {
      parentId,
      isNew: true,
      isStaff: false,
      temporaryPassword,
      normalizedPhone,
      displayEmail: hasRealEmail ? rawEmail : null,
      isPlaceholderEmail,
    },
  };
}
