/**
 * Staging-only RLS & storage access verification for Migration 029
 * (`report-signatures` private bucket, `report_signatories`, `report_signature_layout`).
 *
 * Refuses to run against production (`cnsmpfjisbhczpuwrsfo`) via `assertNotProduction()`.
 * Run against STAGING only:
 *   npx tsx scripts/test-report-signatures-rls.ts
 */
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import { assertNotProduction } from "./lib/production-guard";

assertNotProduction("test-report-signatures-rls.ts");

import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;

async function main() {
  const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const anon = createClient(SUPABASE_URL, ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  console.log("=== Staging RLS Verification: Report Signatures (Migration 029) ===");

  // 1. Anon cannot read report_signatories, report_signature_layout, or download from private bucket
  const { data: anonSigs } = await anon.from("report_signatories").select("id");
  assert.equal((anonSigs ?? []).length, 0, "Anon must not read report_signatories");

  const { data: anonLayouts } = await anon.from("report_signature_layout").select("section_key");
  assert.equal((anonLayouts ?? []).length, 0, "Anon must not read report_signature_layout");

  const { error: anonDlErr } = await anon.storage
    .from("report-signatures")
    .download("v1/signature_principal.png");
  assert.ok(anonDlErr, "Anon must be denied direct download from report-signatures bucket");
  console.log("  PASS  Anonymous user denied on tables & private storage bucket");

  // 2. Verify BEFORE DELETE trigger blocks deletion on report_signatories
  const { data: sample } = await admin.from("report_signatories").select("id").limit(1).maybeSingle();
  if (sample) {
    const { error: delErr } = await admin.from("report_signatories").delete().eq("id", sample.id);
    assert.ok(delErr, "DELETE on report_signatories must be rejected");
    console.log("  PASS  DELETE on report_signatories blocked by trigger");
  }

  console.log("\nStaging Report Signatures RLS checks passed.");
}

main().catch((err) => {
  console.error("Staging RLS check failed:", err);
  process.exit(1);
});
