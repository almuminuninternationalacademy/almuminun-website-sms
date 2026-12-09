import assert from "node:assert/strict";
import { isDevStudentDeleteEnabled } from "../src/lib/admin/feature-flags";
import {
  PRODUCTION_SUPABASE_PROJECT_REF,
  extractProjectRef,
  isProductionSupabaseUrl,
} from "./lib/production-guard";

function run() {
  console.log("Running offline production-guard & feature-flag unit tests...\n");

  const origUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const origFlag = process.env.ENABLE_DEV_STUDENT_DELETE;

  try {
    // 1. Production URL detection
    assert.equal(
      isProductionSupabaseUrl(`https://${PRODUCTION_SUPABASE_PROJECT_REF}.supabase.co`),
      true
    );
    assert.equal(isProductionSupabaseUrl("https://staging-example.supabase.co"), false);
    assert.equal(isProductionSupabaseUrl(undefined), false);
    assert.equal(
      extractProjectRef("https://staging-example.supabase.co"),
      "staging-example"
    );
    console.log("  [PASS] production-guard URL detection & project-ref extraction");

    // 2. ENABLE_DEV_STUDENT_DELETE behavior
    process.env.NEXT_PUBLIC_SUPABASE_URL = `https://${PRODUCTION_SUPABASE_PROJECT_REF}.supabase.co`;
    delete process.env.ENABLE_DEV_STUDENT_DELETE;
    assert.equal(isDevStudentDeleteEnabled(), false, "Off by default on production");

    process.env.ENABLE_DEV_STUDENT_DELETE = "true";
    assert.equal(
      isDevStudentDeleteEnabled(),
      false,
      "Always forced OFF on production even if ENABLE_DEV_STUDENT_DELETE=true"
    );

    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://staging-example.supabase.co";
    delete process.env.ENABLE_DEV_STUDENT_DELETE;
    assert.equal(isDevStudentDeleteEnabled(), false, "Off by default on staging");

    process.env.ENABLE_DEV_STUDENT_DELETE = "false";
    assert.equal(isDevStudentDeleteEnabled(), false, "Off when explicitly false on staging");

    process.env.ENABLE_DEV_STUDENT_DELETE = "true";
    assert.equal(
      isDevStudentDeleteEnabled(),
      true,
      "Enabled on non-production only when ENABLE_DEV_STUDENT_DELETE=true"
    );
    console.log("  [PASS] isDevStudentDeleteEnabled enforces OFF-by-default and production hard-block");
  } finally {
    if (origUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = origUrl;
    if (origFlag === undefined) delete process.env.ENABLE_DEV_STUDENT_DELETE;
    else process.env.ENABLE_DEV_STUDENT_DELETE = origFlag;
  }

  console.log("\nAll production-guard unit tests passed!");
}

run();
