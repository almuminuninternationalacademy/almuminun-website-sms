/**
 * Offline unit & contract tests for Migration 026 (Form Master read policy on
 * teacher_subject_assignments & profiles) and subject name whitespace trimming.
 *
 * Zero database writes.
 * Run: npx tsx scripts/test-form-master-rls-unit.ts
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { subjectSchema, updateSubjectNameSchema } from "../src/lib/admin/schema";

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

console.log("=== Migration 026 & Subject Whitespace Trimming Unit Tests ===");

test("subjectSchema trims leading/trailing whitespace on name, abbreviation, and nameAr", () => {
  const parsed = subjectSchema.parse({
    name: "  Phonics  ",
    abbreviation: "  pho ",
    nameAr: "  الصوتيات  ",
  });
  assert.equal(parsed.name, "Phonics");
  assert.equal(parsed.abbreviation, "PHO");
  assert.equal(parsed.nameAr, "الصوتيات");
});

test("subjectSchema rejects whitespace-only subject names or abbreviations", () => {
  const badName = subjectSchema.safeParse({ name: "   ", abbreviation: "PHO" });
  assert.equal(badName.success, false);

  const badAbbr = subjectSchema.safeParse({ name: "Phonics", abbreviation: "   " });
  assert.equal(badAbbr.success, false);
});

test("updateSubjectNameSchema trims whitespace and rejects whitespace-only names", () => {
  const id = "00000000-0000-4000-8000-000000000001";
  const ok = updateSubjectNameSchema.parse({
    subjectId: id,
    name: "  Basic Digital Literacy  ",
    nameAr: "  محو الأمية الرقمية  ",
  });
  assert.equal(ok.name, "Basic Digital Literacy");
  assert.equal(ok.nameAr, "محو الأمية الرقمية");

  const bad = updateSubjectNameSchema.safeParse({
    subjectId: id,
    name: "   ",
  });
  assert.equal(bad.success, false);
});

test("Migration 026 is additive, idempotent (DO/pg_policies), SECURITY DEFINER STABLE, and SELECT-only", () => {
  const sql = fs.readFileSync(
    path.join(
      process.cwd(),
      "supabase",
      "migrations",
      "026_form_master_read_class_assignments.sql"
    ),
    "utf8"
  );

  assert.ok(sql.includes("-- DESTRUCTIVE: NO"));
  assert.equal(/\b(DROP|TRUNCATE|DELETE\s+FROM)\b/i.test(sql), false);
  assert.ok(sql.includes("CREATE OR REPLACE FUNCTION public.is_form_master_of("));
  assert.ok(sql.includes("STABLE"));
  assert.ok(sql.includes("SECURITY DEFINER"));
  assert.ok(sql.includes("SET search_path = public"));
  assert.ok(sql.includes("FROM pg_policies"));
  assert.ok(sql.includes("teacher_subject_assignments_select_form_master"));
  assert.ok(sql.includes("FOR SELECT"));
  // Ensure no write policies are added for Form Masters
  assert.equal(/FOR\s+(INSERT|UPDATE|DELETE|ALL)\b/i.test(sql), false);
  assert.ok(sql.includes("profiles_select_form_master_class_teachers"));
  assert.ok(sql.includes("is_teacher_in_form_masters_class"));
});

console.log(`\nAll ${passed} Form Master RLS & subject-trimming unit tests passed.`);
