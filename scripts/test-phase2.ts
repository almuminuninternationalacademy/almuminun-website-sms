import { loginSchema, initialAdminSetupSchema } from "../src/lib/auth/schema";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types";
import * as dotenv from "dotenv";
import { assertNotProduction } from "./lib/production-guard";

dotenv.config({ path: ".env.local" });
assertNotProduction("scripts/test-phase2.ts");

async function runTests() {
  console.log("==================================================");
  console.log("       AL-MUMINUN PHASE 2 AUTOMATED TEST SUITE    ");
  console.log("==================================================");

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string) {
    if (condition) {
      console.log(`  ✅ PASS: ${testName}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${testName}`);
      failed++;
    }
  }

  // ----------------------------------------------------
  // TEST GROUP 1: Zod Schema Validation
  // ----------------------------------------------------
  console.log("\n[Group 1] Zod Auth Schemas Validation:");

  // Login Schema
  const validLogin = loginSchema.safeParse({
    email: "teacher@almuminun.edu",
    password: "securepassword123",
  });
  assert(validLogin.success, "loginSchema accepts valid email and password");

  const invalidEmail = loginSchema.safeParse({
    email: "not-an-email",
    password: "password123",
  });
  assert(!invalidEmail.success, "loginSchema rejects malformed email");

  const emptyPassword = loginSchema.safeParse({
    email: "teacher@almuminun.edu",
    password: "",
  });
  assert(!emptyPassword.success, "loginSchema rejects empty password");

  const shortPassword = loginSchema.safeParse({
    email: "teacher@almuminun.edu",
    password: "123",
  });
  assert(!shortPassword.success, "loginSchema rejects password shorter than 6 characters");

  // Initial Admin Setup Schema
  const validSetup = initialAdminSetupSchema.safeParse({
    fullName: "Alhaji Yusuf Director",
    email: "director@almuminun.edu",
    password: "SecurePassword123",
    jobTitle: "Director",
  });
  assert(validSetup.success, "initialAdminSetupSchema accepts valid admin setup payload");

  const weakPasswordNoUpper = initialAdminSetupSchema.safeParse({
    fullName: "Alhaji Yusuf Director",
    email: "director@almuminun.edu",
    password: "securepassword123", // no uppercase
    jobTitle: "Director",
  });
  assert(!weakPasswordNoUpper.success, "initialAdminSetupSchema rejects password without uppercase letter");

  const weakPasswordNoDigit = initialAdminSetupSchema.safeParse({
    fullName: "Alhaji Yusuf Director",
    email: "director@almuminun.edu",
    password: "SecurePassword", // no digit
    jobTitle: "Director",
  });
  assert(!weakPasswordNoDigit.success, "initialAdminSetupSchema rejects password without digit");

  const shortName = initialAdminSetupSchema.safeParse({
    fullName: "Al",
    email: "director@almuminun.edu",
    password: "SecurePassword123",
    jobTitle: "Director",
  });
  assert(!shortName.success, "initialAdminSetupSchema rejects names under 3 characters");

  // ----------------------------------------------------
  // TEST GROUP 2: Supabase Integration & RPCs
  // ----------------------------------------------------
  console.log("\n[Group 2] Supabase Auth & Function Integration:");

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    console.error("  ❌ Missing Supabase environment variables in .env.local");
    failed++;
  } else {
    const supabase = createClient<Database>(supabaseUrl, supabaseKey);

    // Test RPC: is_initial_setup_required
    const { data: isSetupRequired, error: rpcError } = await supabase.rpc(
      "is_initial_setup_required"
    );

    assert(
      !rpcError && typeof isSetupRequired === "boolean",
      "RPC is_initial_setup_required() returns boolean without error"
    );

    // Test public profiles query: anon should see 0 rows under RLS
    const { data: anonProfiles, error: anonError } = await supabase
      .from("profiles")
      .select("*");

    assert(
      !anonError && (anonProfiles?.length ?? 0) === 0,
      "Anonymous client cannot read profiles (RLS strictly enforced)"
    );
  }

  console.log("\n--------------------------------------------------");
  console.log(`Results: ${passed} Passed, ${failed} Failed`);
  console.log("--------------------------------------------------");

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
