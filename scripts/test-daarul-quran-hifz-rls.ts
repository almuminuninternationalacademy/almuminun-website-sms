/**
 * Staging-only RLS & workflow verification for Daarul-Qur'an Hifz Records
 * (Migration 025).
 *
 * Refuses to run against production (`cnsmpfjisbhczpuwrsfo`) via
 * `assertNotProduction()`.
 *
 * Run against STAGING only:
 *   npx tsx scripts/test-daarul-quran-hifz-rls.ts
 */
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import { assertNotProduction } from "./lib/production-guard";

assertNotProduction("test-daarul-quran-hifz-rls.ts");

import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;

async function main() {
  const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  console.log("=== Staging RLS Verification: Daarul-Qur'an Hifz (Migration 025) ===");

  // 1. Verify school_settings canonical row exists
  const { data: settings, error: settingsErr } = await admin
    .from("school_settings")
    .select("school_name_en, school_name_ar")
    .eq("id", "default")
    .single();

  assert.ifError(settingsErr);
  assert.ok(settings?.school_name_ar, "Canonical Arabic school name must exist");
  assert.ok(settings?.school_name_en, "Canonical English school name must exist");
  console.log("  PASS  school_settings canonical row present");

  // 2. Verify BEFORE DELETE trigger blocks deletion on hifz_term_records
  const { data: sampleHifz } = await admin
    .from("hifz_term_records")
    .select("id")
    .limit(1)
    .maybeSingle();

  if (sampleHifz) {
    const { error: delErr } = await admin
      .from("hifz_term_records")
      .delete()
      .eq("id", sampleHifz.id);
    assert.ok(delErr, "DELETE on hifz_term_records must be rejected by trigger");
    console.log("  PASS  DELETE on hifz_term_records blocked by BEFORE DELETE trigger");
  } else {
    console.log("  SKIP  No existing hifz_term_records row on staging to test delete trigger");
  }

  // 3. Verify anon client cannot read hifz_term_records
  const anon = createClient(SUPABASE_URL, ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: anonRows } = await anon.from("hifz_term_records").select("id").limit(5);
  assert.equal((anonRows ?? []).length, 0, "Anonymous users must not read hifz_term_records");
  console.log("  PASS  Anonymous client sees 0 rows in hifz_term_records");

  console.log("\nStaging Daarul-Qur'an Hifz RLS checks passed.");
}

main().catch((err) => {
  console.error("Staging RLS check failed:", err);
  process.exit(1);
});
