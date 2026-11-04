"use server";

import { redirect } from "next/navigation";
import type { AuthUser, SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";
import { loginSchema, initialAdminSetupSchema, type LoginInput, type InitialAdminSetupInput } from "./schema";
import { checkInitialSetupRequired } from "./session";

export interface AuthActionResult {
  error?: string;
  success?: boolean;
  redirectTo?: string;
  requiresEmailConfirmation?: boolean;
  message?: string;
}

/**
 * Supabase's admin user listing is paginated.  Parent accounts must be found
 * regardless of where they appear in that list; otherwise a valid, converted
 * parent can be incorrectly denied access after the school has enough users.
 */
async function findAuthUserByEmail(
  adminClient: SupabaseClient<Database>,
  email: string
): Promise<{ user: AuthUser | null; error: Error | null }> {
  const normalizedEmail = email.trim().toLowerCase();
  const perPage = 1_000;

  for (let page = 1; ; page += 1) {
    const { data, error } = await adminClient.auth.admin.listUsers({ page, perPage });

    if (error) {
      return { user: null, error };
    }

    const user = data.users.find(
      (candidate) => candidate.email?.toLowerCase() === normalizedEmail
    );
    if (user) {
      return { user, error: null };
    }

    if (data.users.length < perPage || page * perPage >= data.total) {
      return { user: null, error: null };
    }
  }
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

  // Determine redirection based on role
  // First check app_metadata (fastest)
  const roleFromJwt = data.user.app_metadata?.role as string | undefined;

  let targetRole = roleFromJwt;

  // Fallback to querying profile if not in JWT
  if (!targetRole) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", data.user.id)
      .single();
    targetRole = profile?.role;
  }

  if (targetRole === "admin") {
    return { success: true, redirectTo: "/portal/admin" };
  } else if (targetRole === "teacher") {
    return { success: true, redirectTo: "/portal/teacher" };
  } else if (targetRole === "parent") {
    return { success: true, redirectTo: "/portal/parent" };
  }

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

  // Create user in Supabase Auth with metadata for handle_new_user trigger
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

  // If email confirmation is enabled on Supabase project, data.session will be null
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

  // If email confirmation is disabled, user is signed in immediately
  return { success: true, redirectTo: "/portal/admin" };
}

export async function signOutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function sendParentOtpAction(email: string): Promise<AuthActionResult & { message?: string }> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes("@")) {
    return { error: "Please enter a valid email address." };
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return { error: "Server authentication service configuration missing." };
  }

  const { createClient: createDirectClient } = await import("@supabase/supabase-js");
  const adminClient = createDirectClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Verify that an account exists for this parent email
  const { user: existingUser } = await findAuthUserByEmail(adminClient, cleanEmail);

  if (!existingUser) {
    return {
      error: "No account found for this email — please contact the school office.",
    };
  }

  // Verify matching profile
  const { data: profile } = await adminClient
    .from("profiles")
    .select("role")
    .eq("id", existingUser.id)
    .single();

  if (!profile || profile.role !== "parent") {
    return {
      error: "No account found for this email — please contact the school office.",
    };
  }

  // Trigger Supabase OTP with shouldCreateUser: false
  const supabase = await createClient();

  // The default Supabase magic-link flow returns its session in the browser URL
  // fragment. It must therefore land on a browser route, not a server route.
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3000");

  const { error } = await supabase.auth.signInWithOtp({
    email: cleanEmail,
    options: {
      shouldCreateUser: false,
      emailRedirectTo: `${siteUrl}/auth/callback?next=/portal/parent`,
    },
  });

  if (error) {
    return {
      error: "No account found for this email — please contact the school office.",
    };
  }

  return {
    success: true,
    message: "A sign-in link or verification code has been dispatched to your email. Check your inbox.",
  };
}

export async function verifyParentOtpAction(
  email: string,
  token: string
): Promise<AuthActionResult> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanToken = token.trim();

  if (!cleanEmail || !cleanToken) {
    return { error: "Please enter both your email address and verification code." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({
    email: cleanEmail,
    token: cleanToken,
    type: "email",
  });

  if (error || !data.user) {
    return { error: error?.message || "Invalid or expired verification code." };
  }

  return {
    success: true,
    redirectTo: "/portal/parent",
  };
}
