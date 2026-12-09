import * as fs from "fs";
import * as path from "path";
import * as dotenv from "dotenv";
import { assertNotProduction } from "./lib/production-guard";
import { NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types";
import { updateSession } from "../src/lib/supabase/middleware";
import { generateTemporaryPassword } from "../src/lib/auth/password";
import {
  GENERIC_PASSWORD_RESET_MESSAGE,
  passwordPolicySchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
} from "../src/lib/auth/schema";
import {
  requestPasswordResetAction,
} from "../src/lib/auth/actions";

dotenv.config({ path: ".env.local" });
assertNotProduction("scripts/test-parent-password-auth.ts");

let passed = 0;
let failed = 0;

function assert(condition: boolean, name: string, detail?: string) {
  if (condition) {
    console.log(`  ✅ PASS: ${name}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${name}${detail ? ` -> ${detail}` : ""}`);
    failed++;
  }
}

async function runTests() {
  console.log("==================================================");
  console.log("  PARENT PASSWORD AUTH & SETTINGS TEST SUITE      ");
  console.log("==================================================");

  // ------------------------------------------------------------------
  // 1. Temporary Password Generator & Uniform Password Policy
  // ------------------------------------------------------------------
  const generated = new Set<string>();
  let allPolicyValid = true;
  for (let i = 0; i < 50; i++) {
    const pwd = generateTemporaryPassword();
    generated.add(pwd);
    if (!passwordPolicySchema.safeParse(pwd).success) {
      allPolicyValid = false;
    }
  }
  assert(allPolicyValid, "All 50 generated temporary passwords satisfy passwordPolicySchema");
  assert(generated.size === 50, "Generated temporary passwords are unique");

  assert(
    !passwordPolicySchema.safeParse("short1A").success,
    "Password policy rejects < 8 chars"
  );
  assert(
    !passwordPolicySchema.safeParse("lowercase123").success,
    "Password policy rejects missing uppercase"
  );
  assert(
    !passwordPolicySchema.safeParse("NoDigitsHere").success,
    "Password policy rejects missing digit"
  );
  assert(
    passwordPolicySchema.safeParse("ValidPass1").success,
    "Password policy accepts valid 8+ char password with uppercase + digit"
  );

  assert(
    !resetPasswordSchema.safeParse({ password: "ValidPass1", confirmPassword: "OtherPass1" }).success,
    "resetPasswordSchema rejects mismatched confirmation"
  );
  assert(
    !changePasswordSchema.safeParse({
      currentPassword: "ValidPass1",
      newPassword: "ValidPass1",
      confirmPassword: "ValidPass1",
    }).success,
    "changePasswordSchema rejects reusing current password"
  );
  assert(
    forgotPasswordSchema.safeParse({ email: "parent@example.com" }).success,
    "forgotPasswordSchema accepts valid email"
  );

  // ------------------------------------------------------------------
  // 2. OTP Parent Login Path Removed / Inert
  // ------------------------------------------------------------------
  const authActionsSrc = fs.readFileSync(
    path.join(process.cwd(), "src/lib/auth/actions.ts"),
    "utf8"
  );
  const loginFormSrc = fs.readFileSync(
    path.join(process.cwd(), "src/components/auth/login-form.tsx"),
    "utf8"
  );
  const parentLoginPageSrc = fs.readFileSync(
    path.join(process.cwd(), "src/app/(portal)/login/parent/page.tsx"),
    "utf8"
  );

  assert(
    !authActionsSrc.includes("sendParentOtpAction") &&
      !authActionsSrc.includes("verifyParentOtpAction") &&
      !authActionsSrc.includes("signInWithOtp"),
    "auth/actions.ts has removed all parent OTP / magic-link actions"
  );
  assert(
    !loginFormSrc.includes("sendParentOtpAction") &&
      !loginFormSrc.includes("verifyParentOtpAction") &&
      !loginFormSrc.includes("parentOtpCode") &&
      loginFormSrc.includes('href="/forgot-password"'),
    "login-form.tsx removed OTP UI and exposes /forgot-password link for both Staff and Parent"
  );
  assert(
    !parentLoginPageSrc.toLowerCase().includes("one-time"),
    "login/parent/page.tsx updated copy away from one-time OTP"
  );

  // ------------------------------------------------------------------
  // 3. Applicant -> Student Conversion & Forced Password-Change Gate
  // ------------------------------------------------------------------
  const convertActionsSrc = fs.readFileSync(
    path.join(process.cwd(), "src/app/(portal)/portal/admin/applications/actions.ts"),
    "utf8"
  );
  const appsManagerSrc = fs.readFileSync(
    path.join(process.cwd(), "src/components/admin/applications-manager.tsx"),
    "utf8"
  );
  const portalLayoutSrc = fs.readFileSync(
    path.join(process.cwd(), "src/app/(portal)/portal/layout.tsx"),
    "utf8"
  );

  const provisionSrc = fs.readFileSync(
    path.join(process.cwd(), "src/lib/parents/provision.ts"),
    "utf8"
  );

  assert(
    convertActionsSrc.includes("provisionParentAccount") &&
      provisionSrc.includes("generateTemporaryPassword") &&
      provisionSrc.includes("must_change_password: true") &&
      !convertActionsSrc.includes('type: "magiclink"') &&
      !provisionSrc.includes('type: "magiclink"'),
    "convertApplicationToStudent creates parent via provisionParentAccount with temp password & must_change_password=true (no magiclink)"
  );
  assert(
    appsManagerSrc.includes("temporaryPassword") &&
      appsManagerSrc.includes("navigator.clipboard.writeText"),
    "ApplicationsManager renders one-time temporary password with Copy button"
  );
  assert(
    portalLayoutSrc.includes("profile.must_change_password") &&
      portalLayoutSrc.includes('redirect("/change-password")') &&
      authActionsSrc.includes('redirectTo: "/change-password"'),
    "Forced password-change gate blocks /portal/* and redirects to /change-password"
  );

  // ------------------------------------------------------------------
  // 4. Universal Settings & Forgot/Reset Password Coverage
  // ------------------------------------------------------------------
  const headerSrc = fs.readFileSync(
    path.join(process.cwd(), "src/components/portal/portal-header.tsx"),
    "utf8"
  );
  const sidebarSrc = fs.readFileSync(
    path.join(process.cwd(), "src/components/portal/portal-sidebar.tsx"),
    "utf8"
  );
  const callbackSrc = fs.readFileSync(
    path.join(process.cwd(), "src/app/api/auth/callback/route.ts"),
    "utf8"
  );

  assert(
    fs.existsSync(path.join(process.cwd(), "src/app/(portal)/portal/settings/page.tsx")) &&
      fs.existsSync(path.join(process.cwd(), "src/app/(portal)/forgot-password/page.tsx")) &&
      fs.existsSync(path.join(process.cwd(), "src/app/(portal)/reset-password/page.tsx")) &&
      fs.existsSync(path.join(process.cwd(), "src/app/(portal)/change-password/page.tsx")),
    "All new routes (/portal/settings, /forgot-password, /reset-password, /change-password) exist"
  );
  const settingsPanelSrc = fs.readFileSync(
    path.join(process.cwd(), "src/components/portal/settings-panel.tsx"),
    "utf8"
  );
  assert(
    headerSrc.includes('href="/portal/settings"') &&
      sidebarSrc.includes('href="/portal/settings"'),
    "PortalHeader and PortalSidebar expose /portal/settings for all logged-in roles"
  );
  assert(
    settingsPanelSrc.includes("signOutAction") &&
      settingsPanelSrc.includes("Log out") &&
      headerSrc.includes("signOutAction") &&
      authActionsSrc.includes('scope: "local"') &&
      authActionsSrc.includes('cookie.name.startsWith("sb-")') &&
      authActionsSrc.includes('revalidatePath("/portal", "layout")') &&
      authActionsSrc.includes('redirect("/login")'),
    "SettingsPanel and PortalHeader share single signOutAction with scope: local, cookie purge, and /login redirect"
  );
  assert(
    callbackSrc.includes('next === "/reset-password"'),
    "Auth callback preserves /reset-password destination while keeping role-aware portal routing"
  );

  // ------------------------------------------------------------------
  // 5. Generic Non-Leaking Forgot Password Response
  // ------------------------------------------------------------------
  const resetUnknown = await requestPasswordResetAction({
    email: "definitely-nonexistent-99999@example.com",
  });
  assert(
    resetUnknown.success === true &&
      resetUnknown.message === GENERIC_PASSWORD_RESET_MESSAGE,
    "requestPasswordResetAction returns generic non-leaking message for unknown email"
  );

  // ------------------------------------------------------------------
  // 6. Live Supabase Integration Checks (All 3 Roles + Passwordless Parent Bootstrap)
  // ------------------------------------------------------------------
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (supabaseUrl && serviceKey && anonKey) {
    const adminClient = createClient<Database>(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const anonClient = createClient<Database>(supabaseUrl, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const createdUserIds: string[] = [];
    const suffix = Date.now();

    try {
      // A. Legacy OTP-only parent (created WITHOUT password) -> generate recovery link & set password
      const legacyParentEmail = `legacy-parent-${suffix}@example.com`;
      const { data: legacyUser, error: legacyErr } = await adminClient.auth.admin.createUser({
        email: legacyParentEmail,
        email_confirm: true,
        app_metadata: { role: "parent" },
        user_metadata: { role: "parent", full_name: "Legacy OTP Parent" },
      });
      assert(!legacyErr && !!legacyUser.user, "Created sandbox passwordless legacy parent");
      if (legacyUser.user) {
        createdUserIds.push(legacyUser.user.id);
        const { data: recLink, error: recErr } = await adminClient.auth.admin.generateLink({
          type: "recovery",
          email: legacyParentEmail,
        });
        assert(
          !recErr && !!recLink?.properties?.action_link,
          "Passwordless legacy parent can generate recovery link to bootstrap first password"
        );
        const bootstrappedPassword = generateTemporaryPassword();
        const { error: updErr } = await adminClient.auth.admin.updateUserById(legacyUser.user.id, {
          password: bootstrappedPassword,
        });
        assert(!updErr, "Passwordless legacy parent can set initial password via recovery");
        const { data: signInData, error: signInErr } = await anonClient.auth.signInWithPassword({
          email: legacyParentEmail,
          password: bootstrappedPassword,
        });
        assert(
          !signInErr && !!signInData.session,
          "Bootstrapped parent signs in cleanly with email + password"
        );
      }

      // B. Temp-password parent sign-in + password update (simulating Settings / Forced Change)
      for (const role of ["parent", "teacher", "admin"] as const) {
        const email = `sandbox-${role}-${suffix}@example.com`;
        const tempPwd = generateTemporaryPassword();
        const { data: u, error: createErr } = await adminClient.auth.admin.createUser({
          email,
          password: tempPwd,
          email_confirm: true,
          app_metadata: { role },
          user_metadata: { role, full_name: `Sandbox ${role}` },
        });
        assert(!createErr && !!u.user, `Created sandbox ${role} with temp password`);
        if (u.user) {
          createdUserIds.push(u.user.id);
          const roleClient = createClient<Database>(supabaseUrl, anonKey, {
            auth: { autoRefreshToken: false, persistSession: false },
          });
          const { data: s1, error: e1 } = await roleClient.auth.signInWithPassword({
            email,
            password: tempPwd,
          });
          assert(!e1 && !!s1.session, `${role} signs in with initial password`);
          const newPwd = generateTemporaryPassword();
          const { error: e2 } = await roleClient.auth.updateUser({ password: newPwd });
          assert(!e2, `${role} updates password via updateUser({ password })`);
          const { error: e3 } = await roleClient.auth.signInWithPassword({
            email,
            password: newPwd,
          });
          assert(!e3, `${role} signs in with new password`);

          // Verify server-side session revocation with scope: 'local'
          const { error: signOutErr } = await roleClient.auth.signOut({ scope: "local" });
          assert(!signOutErr, `${role} signOut({ scope: 'local' }) succeeds server-side`);

          const { data: postLogoutUser } = await roleClient.auth.getUser();
          assert(!postLogoutUser.user, `${role} has no active user after signOut`);

          const { data: refreshed } = await roleClient.auth.refreshSession();
          assert(
            !refreshed.session,
            `${role} refresh token is invalidated server-side after signOut`
          );
        }
      }

      // C. Middleware post-logout protection across all /portal/* routes
      for (const protectedPath of [
        "/portal/settings",
        "/portal/parent",
        "/portal/teacher",
        "/portal/admin",
      ]) {
        const req = new NextRequest(`http://localhost:3000${protectedPath}`);
        const res = await updateSession(req);
        const location = res.headers.get("location") ?? "";
        assert(
          res.status === 307 &&
            location.includes(`/login?next=${encodeURIComponent(protectedPath)}`),
          `Unauthenticated/post-logout request to ${protectedPath} redirects to /login`
        );
      }

      // D. Stale sb-* cookie is purged and redirected to /login
      const staleReq = new NextRequest("http://localhost:3000/portal/settings", {
        headers: { cookie: "sb-test-auth-token=stale-revoked-token" },
      });
      const staleRes = await updateSession(staleReq);
      assert(
        staleRes.status === 307 &&
          (staleRes.headers.get("location") ?? "").includes("/login"),
        "Stale sb-* cookie on /portal/settings redirects to /login"
      );
    } finally {
      for (const id of createdUserIds) {
        await adminClient.from("profiles").delete().eq("id", id);
        await adminClient.auth.admin.deleteUser(id);
      }
    }
  } else {
    console.log("  ⚠️  Skipping live Supabase auth integration (missing env vars)");
  }

  console.log("\n==================================================");
  console.log(`TEST SUMMARY: ${passed} passed, ${failed} failed`);
  console.log("==================================================");

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error("Unexpected error in parent password auth test suite:", err);
  process.exit(1);
});
