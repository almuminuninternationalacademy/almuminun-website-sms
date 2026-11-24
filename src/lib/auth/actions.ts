"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { WORKSPACE_COOKIE } from "@/lib/portal/workspaces";
import {
  GENERIC_PASSWORD_RESET_MESSAGE,
  loginSchema,
  initialAdminSetupSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
  type LoginInput,
  type InitialAdminSetupInput,
  type ForgotPasswordInput,
  type ResetPasswordInput,
  type ChangePasswordInput,
} from "./schema";
import { checkInitialSetupRequired, requireAuth } from "./session";

export interface AuthActionResult {
  error?: string;
  success?: boolean;
  redirectTo?: string;
  requiresEmailConfirmation?: boolean;
  message?: string;
}

async function clearMustChangePasswordFlag(userId: string): Promise<void> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceKey) {
    const { createClient: createDirectClient } = await import("@supabase/supabase-js");
    const adminClient = createDirectClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: userData } = await adminClient.auth.admin.getUserById(userId);
    if (userData?.user) {
      await adminClient.auth.admin.updateUserById(userId, {
        app_metadata: {
          ...(userData.user.app_metadata ?? {}),
          must_change_password: false,
        },
      });
    }
    await adminClient
      .from("profiles")
      .update({ must_change_password: false })
      .eq("id", userId);
    return;
  }

  const supabase = await createClient();
  await supabase
    .from("profiles")
    .update({ must_change_password: false })
    .eq("id", userId);
}

export async function loginAction(input: LoginInput): Promise<AuthActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid credentials" };
  }

  const { email, password } = parsed.data;
  const supabase = await createClient();

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    return { error: error?.message || "Invalid email or password" };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", data.user.id)
    .single();

  const mustChange = Boolean(
    profile?.must_change_password ||
      (data.user.app_metadata?.must_change_password === true &&
        profile?.must_change_password !== false)
  );

  if (mustChange) {
    return { success: true, redirectTo: "/change-password" };
  }

  const targetRole =
    profile?.role || (data.user.app_metadata?.role as string | undefined);

  if (targetRole === "parent") {
    return { success: true, redirectTo: "/portal/parent" };
  }

  // Staff (admin / teacher) land on /portal, which evaluates getUserWorkspaces
  // and the last-active workspace cookie to route to their primary or remembered tab.
  return { success: true, redirectTo: "/portal" };
}

export async function initialAdminSetupAction(
  input: InitialAdminSetupInput
): Promise<AuthActionResult> {
  const parsed = initialAdminSetupSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input data" };
  }

  const isSetupRequired = await checkInitialSetupRequired();
  if (!isSetupRequired) {
    return {
      error:
        "Initial administrator has already been provisioned. Please sign in with existing credentials.",
    };
  }

  const { email, password, fullName, jobTitle } = parsed.data;
  const supabase = await createClient();

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        job_title: jobTitle,
        role: "admin",
      },
    },
  });

  if (error) {
    return { error: error.message };
  }

  if (!data.user) {
    return { error: "Failed to create administrator account." };
  }

  if (!data.session) {
    return {
      success: true,
      requiresEmailConfirmation: true,
      message:
        "Administrator account created! A confirmation email has been sent to " +
        email +
        ". Please verify your email before logging in.",
      redirectTo: "/login",
    };
  }

  return { success: true, redirectTo: "/portal/admin" };
}

/**
 * Universal server-side logout action shared by PortalHeader and /portal/settings.
 * Uses `scope: "local"` so the current session/refresh token is revoked on
 * Supabase Auth without terminating the user's other active device sessions
 * (e.g. mobile app or another browser), clears all sb-* and workspace cookies,
 * invalidates the /portal layout cache, and redirects to /login.
 */
export async function signOutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });

  const cookieStore = await cookies();
  for (const cookie of cookieStore.getAll()) {
    if (cookie.name.startsWith("sb-") || cookie.name === WORKSPACE_COOKIE) {
      cookieStore.delete(cookie.name);
    }
  }

  revalidatePath("/portal", "layout");
  redirect("/login");
}

/**
 * Universal Forgot Password action for Admin, Teacher, and Parent accounts
 * (including legacy OTP-only parent accounts that have no password set yet).
 * Always returns a generic non-leaking response message.
 */
export async function requestPasswordResetAction(
  input: ForgotPasswordInput
): Promise<AuthActionResult> {
  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Please enter a valid email address." };
  }

  const cleanEmail = parsed.data.email.trim().toLowerCase();
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3000");

  try {
    const supabase = await createClient();
    await supabase.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo: `${siteUrl}/api/auth/callback?next=/reset-password`,
    });
  } catch {
    // Intentionally swallowed to preserve generic non-leaking response
  }

  return {
    success: true,
    message: GENERIC_PASSWORD_RESET_MESSAGE,
  };
}

/**
 * Completes a password reset from a verified Supabase recovery session (/reset-password).
 */
export async function resetPasswordAction(
  input: ResetPasswordInput
): Promise<AuthActionResult> {
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid password." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      error: "Your password reset link has expired or is invalid. Please request a new one.",
    };
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    return { error: error.message };
  }

  await clearMustChangePasswordFlag(user.id);

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  const role = profile?.role || (user.app_metadata?.role as string | undefined);
  return {
    success: true,
    redirectTo: role === "parent" ? "/portal/parent" : "/portal",
    message: "Your password has been updated. Redirecting to your portal...",
  };
}

/**
 * Completes a mandatory first-login password change (/change-password) for
 * newly converted parents provisioned with a temporary password.
 */
export async function completeForcedPasswordChangeAction(
  input: ResetPasswordInput
): Promise<AuthActionResult> {
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid password." };
  }

  const { user, profile } = await requireAuth();
  const supabase = await createClient();

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    return { error: error.message };
  }

  await clearMustChangePasswordFlag(user.id);

  return {
    success: true,
    redirectTo: profile.role === "parent" ? "/portal/parent" : "/portal",
    message: "Password updated successfully. Redirecting to your portal...",
  };
}

/**
 * Standard authenticated Change Password action for /portal/settings (all roles).
 */
export async function changePasswordAction(
  input: ChangePasswordInput
): Promise<AuthActionResult> {
  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid password input." };
  }

  const { user } = await requireAuth();
  if (!user.email) {
    return { error: "No email associated with this account." };
  }

  const supabase = await createClient();

  // Verify current password before applying the new one
  const { error: verifyError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: parsed.data.currentPassword,
  });

  if (verifyError) {
    return { error: "Current password is incorrect." };
  }

  const { error: updateError } = await supabase.auth.updateUser({
    password: parsed.data.newPassword,
  });

  if (updateError) {
    return { error: updateError.message };
  }

  await clearMustChangePasswordFlag(user.id);

  return {
    success: true,
    message: "Your password has been changed successfully.",
  };
}
