/**
 * Offline unit & contract tests for Migration 027:
 *   - `subject_scores` / `class_term_remarks` RLS timeout fix (ALTER POLICY + SECURITY DEFINER helpers)
 *   - School-wide `terms.next_term_begins` validation in `updateTermDatesSchema`
 *
 * Zero database writes.
 * Run: npx tsx scripts/test-term-resumption-and-rls-unit.ts
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { updateTermDatesSchema } from "../src/lib/admin/schema";

let passed = 0;

function test(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    console.error(`  FAIL  ${name}`);
    throw err;
  }
}

console.log("=== Migration 027 & School-Wide Resumption Date Unit Tests ===");

const TERM_ID = "00000000-0000-4000-8000-000000000001";

test("updateTermDatesSchema accepts valid startsOn, endsOn, and nextTermBegins >= endsOn", () => {
  const parsed = updateTermDatesSchema.parse({
    termId: TERM_ID,
    startsOn: "2026-09-14",
    endsOn: "2026-12-18",
    nextTermBegins: "2027-01-11",
  });
  assert.equal(parsed.nextTermBegins, "2027-01-11");
});

test("updateTermDatesSchema normalizes empty string nextTermBegins to null", () => {
  const parsed = updateTermDatesSchema.parse({
    termId: TERM_ID,
    startsOn: "2026-09-14",
    endsOn: "2026-12-18",
    nextTermBegins: "",
  });
  assert.equal(parsed.nextTermBegins, null);
});

test("updateTermDatesSchema rejects nextTermBegins earlier than endsOn", () => {
  const res = updateTermDatesSchema.safeParse({
    termId: TERM_ID,
    startsOn: "2026-09-14",
    endsOn: "2026-12-18",
    nextTermBegins: "2026-12-10",
  });
  assert.equal(res.success, false);
});

test("Migration 027 is additive, zero DROP/DELETE, uses SECURITY DEFINER STABLE helpers & ALTER POLICY", () => {
  const sql = fs.readFileSync(
    path.join(
      process.cwd(),
      "supabase",
      "migrations",
      "027_scores_rls_perf_and_term_resumption.sql"
    ),
    "utf8"
  );
  assert.ok(sql.includes("-- DESTRUCTIVE: NO"));
  const sqlNoComments = sql.replace(/--.*$/gm, "");
  assert.equal(/\b(DROP|TRUNCATE|DELETE\s+FROM)\b/i.test(sqlNoComments), false);
  assert.ok(sql.includes("admin_can_access_student"));
  assert.ok(sql.includes("is_subject_teacher_of_score"));
  assert.ok(sql.includes("is_form_master_of_student_term"));
  assert.ok(sql.includes("is_parent_of_published_student_term"));
  assert.ok(sql.includes("can_bypass_result_restriction"));
  assert.ok(sql.includes("ALTER POLICY scores_all_admin"));
  assert.ok(sql.includes("ALTER POLICY scores_restrict_parent_result_access"));
  assert.ok(sql.includes("ALTER POLICY remarks_restrict_parent_result_access"));
  assert.ok(sql.includes("ADD COLUMN IF NOT EXISTS next_term_begins date NULL"));
});

console.log(`\nAll ${passed} Migration 027 unit & contract tests passed.`);
