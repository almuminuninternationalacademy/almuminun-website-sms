import { config } from "dotenv";
import { assertNotProduction } from "./lib/production-guard";
config({ path: ".env.local" });
assertNotProduction("scripts/test-parent-phone-auth.ts");

import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types";
import {
  normalizeNigerianPhone,
  detectParentIdentifier,
} from "../src/lib/auth/phone";
import { checkRateLimit, resetRateLimitStore } from "../src/lib/auth/rate-limit";
import {
  GENERIC_INVALID_CREDENTIALS_MESSAGE,
  GENERIC_PASSWORD_RESET_MESSAGE,
  loginSchema,
  parentLoginSchema,
  forgotPasswordIdentifierSchema,
} from "../src/lib/auth/schema";
import {
  parentLoginAction,
  requestPasswordResetAction,
} from "../src/lib/auth/actions";
import { generateTemporaryPassword } from "../src/lib/auth/password";

let passed = 0;
let failed = 0;

function assert(condition: boolean, label: string) {
  if (condition) {
    console.log(`  ✅ PASS: ${label}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${label}`);
    failed++;
  }
}

async function main() {
  console.log("==================================================");
  console.log("   PARENT PHONE-NUMBER LOGIN & RESET TEST SUITE   ");
  console.log("==================================================");

  // ------------------------------------------------------------------
  // 1. Phone Normalization & Identifier Auto-Detection
  // ------------------------------------------------------------------
  assert(
    normalizeNigerianPhone("08031234567") === "08031234567",
    "Normalizes local 11-digit format (08031234567)"
  );
  assert(
    normalizeNigerianPhone("+2348031234567") === "08031234567",
    "Normalizes +234 international format (+2348031234567 -> 08031234567)"
  );
  assert(
    normalizeNigerianPhone("234 803-123-4567") === "08031234567",
    "Normalizes 234 format with spaces and hyphens"
  );
  assert(
    normalizeNigerianPhone("+23408031234567") === "08031234567",
    "Normalizes +2340... typo format (+23408031234567 -> 08031234567)"
  );
  assert(
    normalizeNigerianPhone("12345") === null &&
      normalizeNigerianPhone("01012345678") === null,
    "Rejects invalid/non-Nigerian phone numbers"
  );

  const emailDetected = detectParentIdentifier("  Parent@Example.COM ");
  assert(
    emailDetected.kind === "email" && emailDetected.value === "parent@example.com",
    "detectParentIdentifier detects and lowercases email"
  );
  const phoneDetected = detectParentIdentifier("+2348031234567");
  assert(
    phoneDetected.kind === "phone" && phoneDetected.value === "08031234567",
    "detectParentIdentifier detects and normalizes Nigerian phone"
  );
  assert(
    detectParentIdentifier("not-an-identifier").kind === "invalid",
    "detectParentIdentifier rejects invalid identifier"
  );

  // ------------------------------------------------------------------
  // 2. Schema Scoping (Parent vs Staff/Admin)
  // ------------------------------------------------------------------
  assert(
    parentLoginSchema.safeParse({
      identifier: "parent@example.com",
      password: "Password1",
    }).success,
    "parentLoginSchema accepts email + password"
  );
  assert(
    parentLoginSchema.safeParse({
      identifier: "+2348031234567",
      password: "Password1",
    }).success,
    "parentLoginSchema accepts Nigerian phone + password"
  );
  assert(
    !parentLoginSchema.safeParse({
      identifier: "invalid-id",
      password: "Password1",
    }).success,
    "parentLoginSchema rejects invalid identifier"
  );
  assert(
    !loginSchema.safeParse({
      email: "08031234567",
      password: "Password1",
    }).success,
    "Staff/Admin loginSchema remains strictly email-only (rejects phone)"
  );
  assert(
    forgotPasswordIdentifierSchema.safeParse({ identifier: "08031234567" }).success &&
      forgotPasswordIdentifierSchema.safeParse({ identifier: "parent@example.com" }).success,
    "forgotPasswordIdentifierSchema accepts both email and phone"
  );

  // ------------------------------------------------------------------
  // 3. Rate Limiter & No Enumeration Leakage
  // ------------------------------------------------------------------
  resetRateLimitStore();
  for (let i = 0; i < 8; i++) {
    checkRateLimit("test-key", 8, 60_000);
  }
  assert(
    !checkRateLimit("test-key", 8, 60_000).allowed,
    "Rate limiter blocks after max attempts in window"
  );
  resetRateLimitStore();

  const nonexistentPhoneLogin = await parentLoginAction({
    identifier: "08090000001",
    password: "WrongPassword1",
  });
  assert(
    nonexistentPhoneLogin.error === GENERIC_INVALID_CREDENTIALS_MESSAGE,
    "Nonexistent phone login returns generic invalid credentials error (no enumeration leak)"
  );

  const resetPhoneUnknown = await requestPasswordResetAction({
    identifier: "+2348090000001",
  });
  assert(
    resetPhoneUnknown.success === true &&
      resetPhoneUnknown.message === GENERIC_PASSWORD_RESET_MESSAGE,
    "Forgot password with unknown phone returns generic non-leaking message"
  );

  // ------------------------------------------------------------------
  // 4. Static Security, Migration & UI Checks
  // ------------------------------------------------------------------
  const authActionsSrc = fs.readFileSync(
    path.join(process.cwd(), "src/lib/auth/actions.ts"),
    "utf8"
  );
  assert(
    authActionsSrc.includes("export async function parentLoginAction") &&
      !authActionsSrc.includes("export async function resolveParentEmailByPhone"),
    "parentLoginAction is exported and resolveParentEmailByPhone stays strictly private server-side"
  );

  const migrationSrc = fs.readFileSync(
    path.join(
      process.cwd(),
      "supabase/migrations/014_parent_phone_unique_index.sql"
    ),
    "utf8"
  );
  assert(
    migrationSrc.includes("profiles_parent_phone_unique_idx") &&
      migrationSrc.includes("WHERE role = 'parent' AND phone IS NOT NULL"),
    "Migration 014 adds partial unique index on profiles(phone) scoped to parent role"
  );

  const settingsSrc = fs.readFileSync(
    path.join(process.cwd(), "src/components/portal/settings-panel.tsx"),
    "utf8"
  );
  assert(
    settingsSrc.includes("profile.phone") && settingsSrc.includes("Phone Number"),
    "SettingsPanel surfaces parent phone number in Profile Summary"
  );

  // ------------------------------------------------------------------
  // 5. Live Supabase Integration Checks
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

    const suffix = Date.now();
    const sandboxEmail = `sandbox-parent-phone-${suffix}@example.com`;
    const sandboxPhone = `0809${String(suffix).slice(-7)}`;
    const sandboxIntlPhone = `+234${sandboxPhone.slice(1)}`;
    const sandboxPassword = generateTemporaryPassword();
    let createdParentId: string | null = null;

    try {
      const { data: created, error: createErr } =
        await adminClient.auth.admin.createUser({
          email: sandboxEmail,
          password: sandboxPassword,
          email_confirm: true,
          app_metadata: { role: "parent" },
          user_metadata: {
            role: "parent",
            full_name: "Sandbox Phone Parent",
            phone: sandboxPhone,
          },
        });

      assert(!createErr && !!created.user, "Created sandbox parent user");

      if (created.user) {
        createdParentId = created.user.id;
        await adminClient.from("profiles").upsert(
          {
            id: createdParentId,
            role: "parent",
            full_name: "Sandbox Phone Parent",
            phone: sandboxPhone,
          },
          { onConflict: "id" }
        );

        // Email + password login
        const emailSignIn = await anonClient.auth.signInWithPassword({
          email: sandboxEmail,
          password: sandboxPassword,
        });
        assert(
          !emailSignIn.error && !!emailSignIn.data.session,
          "Parent login succeeds with email + password"
        );

        // Phone -> email server-side resolution (+234 format) + password login
        const normalizedFromIntl = normalizeNigerianPhone(sandboxIntlPhone);
        const { data: matchedProfile } = await adminClient
          .from("profiles")
          .select("id")
          .eq("role", "parent")
          .eq("phone", normalizedFromIntl!)
          .maybeSingle();

        assert(
          matchedProfile?.id === createdParentId,
          "Normalized +234 phone resolves to exact parent profile"
        );

        const { data: resolvedAuthUser } = await adminClient.auth.admin.getUserById(
          matchedProfile!.id
        );
        const phoneSignIn = await anonClient.auth.signInWithPassword({
          email: resolvedAuthUser.user!.email!,
          password: sandboxPassword,
        });
        assert(
          !phoneSignIn.error && !!phoneSignIn.data.session,
          "Parent login succeeds with normalized phone + password"
        );

        // Wrong password fails generically
        const wrongPwdSignIn = await anonClient.auth.signInWithPassword({
          email: resolvedAuthUser.user!.email!,
          password: "DefinitelyWrongPassword99",
        });
        assert(
          Boolean(wrongPwdSignIn.error),
          "Wrong password fails authentication via resolved email"
        );

        // Forgot password via phone succeeds generically
        const resetByPhone = await requestPasswordResetAction({
          identifier: sandboxIntlPhone,
        });
        assert(
          resetByPhone.success === true &&
            resetByPhone.message === GENERIC_PASSWORD_RESET_MESSAGE,
          "Forgot password via phone returns generic non-leaking response"
        );
      }
    } finally {
      if (createdParentId) {
        await adminClient.from("profiles").delete().eq("id", createdParentId);
        await adminClient.auth.admin.deleteUser(createdParentId);
      }
    }
  } else {
    console.log("  ℹ️  Skipping live Supabase checks (missing env vars)");
  }

  console.log("\n==================================================");
  console.log(`TEST SUMMARY: ${passed} passed, ${failed} failed`);
  console.log("==================================================");

  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error("Unhandled error:", err);
  process.exit(1);
});
