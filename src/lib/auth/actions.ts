"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { WORKSPACE_COOKIE } from "@/lib/portal/workspaces";
import {
  GENERIC_INVALID_CREDENTIALS_MESSAGE,
  GENERIC_PASSWORD_RESET_MESSAGE,
  loginSchema,
  parentLoginSchema,
  initialAdminSetupSchema,
  forgotPasswordSchema,
  forgotPasswordIdentifierSchema,
  resetPasswordSchema,
  changePasswordSchema,
  type LoginInput,
  type ParentLoginInput,
  type InitialAdminSetupInput,
  type ForgotPasswordInput,
  type ForgotPasswordIdentifierInput,
  type ResetPasswordInput,
  type ChangePasswordInput,
} from "./schema";
import { detectParentIdentifier } from "./phone";
import { checkRateLimit } from "./rate-limit";
import { checkInitialSetupRequired, requireAuth } from "./session";
import { isPlaceholderParentEmail } from "@/lib/parents/schema";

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

/**
 * Resolves a parent-capable account's auth email from a canonical Nigerian phone number
 * strictly server-side using the service role key. Never returns the email to clients.
 * Eligible accounts: role === 'parent', OR staff (teacher/admin) with ≥1 linked child in parent_students.
 */
async function resolveParentEmailByPhone(normalizedPhone: string): Promise<string | null> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) return null;

  const { createClient: createDirectClient } = await import("@supabase/supabase-js");
  const adminClient = createDirectClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: profile } = await adminClient
    .from("profiles")
    .select("id, role")
    .eq("phone", normalizedPhone)
    .maybeSingle();

  if (!profile?.id) return null;

  if (profile.role !== "parent") {
    if (profile.role !== "teacher" && profile.role !== "admin") {
      return null;
    }
    const { count } = await adminClient
      .from("parent_students")
      .select("id", { count: "exact", head: true })
      .eq("parent_id", profile.id);
    if (!count || count <= 0) {
      return null;
    }
  }

  const { data: userData } = await adminClient.auth.admin.getUserById(profile.id);
  const email = userData?.user?.email?.trim().toLowerCase();
  return email || null;
}

async function resolvePostLoginRedirect(
  supabase: Awaited<ReturnType<typeof createClient>>,
  user: { id: string; app_metadata?: Record<string, unknown> }
): Promise<AuthActionResult> {
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, must_change_password")
    .eq("id", user.id)
    .single();

  const mustChange = Boolean(
    profile?.must_change_password ||
    (user.app_metadata?.must_change_password === true &&
      profile?.must_change_password !== false)
  );

  if (mustChange) {
    return { success: true, redirectTo: "/change-password" };
  }

  const targetRole =
    profile?.role || (user.app_metadata?.role as string | undefined);

  if (targetRole === "parent") {
    return { success: true, redirectTo: "/portal/parent" };
  }

  // Staff (admin / teacher) land on /portal, which evaluates getUserWorkspaces
  // and the last-active workspace cookie to route to their primary or remembered tab.
  return { success: true, redirectTo: "/portal" };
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

  // Staff login entry point always lands in the staff workspace (clear any prior 'parent' cookie)
  try {
    const cookieStore = await cookies();
    if (cookieStore.get(WORKSPACE_COOKIE)?.value === "parent") {
      cookieStore.delete(WORKSPACE_COOKIE);
    }
  } catch {
    // Safe outside Next.js request lifecycle
  }

  return resolvePostLoginRedirect(supabase, data.user);
}

/**
 * Parent portal login supporting either email or Nigerian phone number + password.
 * Phone -> email resolution happens strictly server-side; unknown phone numbers,
 * staff without linked children, and wrong passwords all return the exact same
 * generic error (no enumeration leak).
 */
export async function parentLoginAction(input: ParentLoginInput): Promise<AuthActionResult> {
  const parsed = parentLoginSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? GENERIC_INVALID_CREDENTIALS_MESSAGE };
  }

  const detected = detectParentIdentifier(parsed.data.identifier);
  if (detected.kind === "invalid") {
    return { error: "Please enter a valid email address or Nigerian phone number (e.g. 08031234567)" };
  }

  const rate = checkRateLimit(`parent-login:${detected.value}`);
  if (!rate.allowed) {
    return {
      error: `Too many login attempts. Please wait ${rate.retryAfterSeconds} seconds and try again.`,
    };
  }

  const targetEmail =
    detected.kind === "email"
      ? detected.value
      : await resolveParentEmailByPhone(detected.value);

  if (!targetEmail) {
    return { error: GENERIC_INVALID_CREDENTIALS_MESSAGE };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: targetEmail,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    return { error: GENERIC_INVALID_CREDENTIALS_MESSAGE };
  }

  // Verify the signed-in user actually holds the Parent workspace:
  // role === 'parent', OR staff (teacher/admin) with ≥1 linked child in parent_students.
  const [{ data: profile }, { count: linkedCount }] = await Promise.all([
    supabase
      .from("profiles")
      .select("role, must_change_password")
      .eq("id", data.user.id)
      .single(),
    supabase
      .from("parent_students")
      .select("id", { count: "exact", head: true })
      .eq("parent_id", data.user.id),
  ]);

  const targetRole =
    profile?.role || (data.user.app_metadata?.role as string | undefined);
  const hasParentAccess = targetRole === "parent" || (linkedCount ?? 0) > 0;

  if (!hasParentAccess) {
    // Staff without linked children get the exact same generic error (no enumeration)
    await supabase.auth.signOut({ scope: "local" });
    return { error: GENERIC_INVALID_CREDENTIALS_MESSAGE };
  }

  // Parent login entry point lands in the Parent workspace (remembered via cookie)
  try {
    const cookieStore = await cookies();
    cookieStore.set(WORKSPACE_COOKIE, "parent", {
      path: "/",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 365,
    });
  } catch {
    // Safe outside Next.js request lifecycle
  }

  const mustChange = Boolean(
    profile?.must_change_password ||
    (data.user.app_metadata?.must_change_password === true &&
      profile?.must_change_password !== false)
  );

  if (mustChange) {
    return { success: true, redirectTo: "/change-password" };
  }

  return { success: true, redirectTo: "/portal/parent" };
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
 * (including parent lookup by Nigerian phone number and legacy OTP-only parent accounts).
 * Always returns a generic non-leaking response message.
 */
export async function requestPasswordResetAction(
  input: ForgotPasswordIdentifierInput | ForgotPasswordInput
): Promise<AuthActionResult> {
  const rawIdentifier = "identifier" in input ? input.identifier : input.email;
  const parsed =
    "identifier" in input
      ? forgotPasswordIdentifierSchema.safeParse(input)
      : forgotPasswordSchema.safeParse(input);

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Please enter a valid email address or Nigerian phone number.",
    };
  }

  const detected = detectParentIdentifier(rawIdentifier);
  if (detected.kind === "invalid") {
    return { error: "Please enter a valid email address or Nigerian phone number." };
  }

  const rate = checkRateLimit(`password-reset:${detected.value}`);
  if (!rate.allowed) {
    // Still return generic success message so rate-limiting cannot be used to probe existence
    return {
      success: true,
      message: GENERIC_PASSWORD_RESET_MESSAGE,
    };
  }

  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3000");

  try {
    const targetEmail =
      detected.kind === "email"
        ? detected.value
        : await resolveParentEmailByPhone(detected.value);

    if (targetEmail && !isPlaceholderParentEmail(targetEmail)) {
      const supabase = await createClient();
      await supabase.auth.resetPasswordForEmail(targetEmail, {
        redirectTo: `${siteUrl}/api/auth/callback?next=/reset-password`,
      });
    }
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
