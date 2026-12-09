import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  MAX_LIFT_NOTE_LENGTH,
  MAX_RESTRICTION_REASON_LENGTH,
  bulkCreateRestrictionsSchema,
  canManageResultRestrictions,
  createRestrictionSchema,
  formatTermDisplayName,
  getRestrictionReasonTemplates,
  getSchoolContactPhones,
  liftRestrictionSchema,
} from "../src/lib/restrictions/schema";

function run() {
  console.log("Running offline Result Access Restriction unit & contract tests...\n");

  // 1. Role & job-title authorization checks
  assert.equal(
    canManageResultRestrictions({ role: "admin", job_title: "Director" }),
    true,
    "Director can manage restrictions"
  );
  assert.equal(
    canManageResultRestrictions({ role: "admin", job_title: "Administration Officer" }),
    true,
    "Administration Officer can manage restrictions"
  );
  assert.equal(
    canManageResultRestrictions({ role: "admin", job_title: "  director  " }),
    true,
    "Job title matching is trimmed & case-insensitive"
  );
  assert.equal(
    canManageResultRestrictions({ role: "admin", job_title: "Principal" }),
    false,
    "Principal is read-only"
  );
  assert.equal(
    canManageResultRestrictions({ role: "admin", job_title: "Head Mistress" }),
    false,
    "Head Mistress / Head of Primary is read-only"
  );
  assert.equal(
    canManageResultRestrictions({ role: "admin", job_title: "Head of Primary" }),
    false,
    "Head of Primary is read-only"
  );
  assert.equal(
    canManageResultRestrictions({ role: "admin", job_title: null }),
    false,
    "Admin without authorized job_title cannot manage"
  );
  assert.equal(
    canManageResultRestrictions({ role: "teacher", job_title: "Director" }),
    false,
    "Teachers can never manage restrictions"
  );
  assert.equal(
    canManageResultRestrictions({ role: "parent", job_title: null }),
    false,
    "Parents can never manage restrictions"
  );
  console.log("  [PASS] Role/job_title write authorization (Director & Administration Officer only)");

  // 2. Zod schema validation
  const validUuid1 = "11111111-1111-4111-8111-111111111111";
  const validUuid2 = "22222222-2222-4222-8222-222222222222";

  const okCreate = createRestrictionSchema.safeParse({
    studentId: validUuid1,
    termId: validUuid2,
    reason: "Outstanding school fees for First Term (2026/2027). Please contact the school office.",
  });
  assert.equal(okCreate.success, true);
  if (okCreate.success) {
    assert.equal(okCreate.data.source, "manual", "Defaults source to manual");
  }

  assert.equal(
    createRestrictionSchema.safeParse({
      studentId: validUuid1,
      termId: validUuid2,
      reason: "   ",
    }).success,
    false,
    "Rejects blank reason"
  );
  assert.equal(
    createRestrictionSchema.safeParse({
      studentId: validUuid1,
      termId: validUuid2,
      reason: "x".repeat(MAX_RESTRICTION_REASON_LENGTH + 1),
    }).success,
    false,
    "Rejects reason exceeding max length"
  );

  assert.equal(
    bulkCreateRestrictionsSchema.safeParse({
      studentIds: [],
      termId: validUuid2,
      reason: "Outstanding school fees for First Term.",
    }).success,
    false,
    "Rejects empty bulk studentIds"
  );
  assert.equal(
    bulkCreateRestrictionsSchema.safeParse({
      studentIds: [validUuid1],
      termId: validUuid2,
      reason: "Outstanding school fees for First Term.",
      source: "payment_automation",
    }).success,
    true,
    "Accepts payment_automation source for future-proofing"
  );

  assert.equal(
    liftRestrictionSchema.safeParse({
      restrictionId: validUuid1,
      liftNote: "x".repeat(MAX_LIFT_NOTE_LENGTH + 1),
    }).success,
    false,
    "Rejects overly long lift note"
  );
  assert.equal(
    liftRestrictionSchema.safeParse({
      restrictionId: validUuid1,
    }).success,
    true,
    "Accepts optional liftNote"
  );
  console.log("  [PASS] Zod schemas enforce lengths, UUIDs, and future-proof source values");

  // 3. Templates & school contact numbers
  const termLabel = formatTermDisplayName("first", "2026/2027");
  assert.equal(termLabel, "First Term (2026/2027)");
  const templates = getRestrictionReasonTemplates(termLabel);
  assert.ok(templates.length >= 3);
  assert.ok(templates[0].includes("First Term (2026/2027)"));
  const phones = getSchoolContactPhones();
  assert.ok(phones.length >= 4, "Exposes real school contact phone numbers");
  assert.ok(phones.every((p) => p.href.startsWith("tel:0")));
  console.log("  [PASS] Templates and school contact numbers formatted correctly");

  // 4. Migration 022 additive & no-delete contract check
  const migPath = path.join(
    process.cwd(),
    "supabase",
    "migrations",
    "022_result_access_restrictions.sql"
  );
  const sql = fs.readFileSync(migPath, "utf8");
  const sqlWithoutComments = sql
    .split(/\r?\n/)
    .filter((line) => !line.trimStart().startsWith("--"))
    .join("\n");
  assert.ok(sql.startsWith("-- DESTRUCTIVE: NO"), "Migration must declare -- DESTRUCTIVE: NO");
  assert.ok(
    !/\bDROP\s+(TABLE|COLUMN|SCHEMA|INDEX|POLICY|TRIGGER|FUNCTION|TYPE)\b/i.test(sqlWithoutComments),
    "Zero DROP statements"
  );
  assert.ok(!/\bTRUNCATE\b/i.test(sqlWithoutComments), "Zero TRUNCATE statements");
  assert.ok(!/\bDELETE\s+FROM\b/i.test(sqlWithoutComments), "Zero DELETE FROM statements");
  assert.ok(sql.includes("REVOKE DELETE ON public.result_restrictions"), "Revokes DELETE privilege");
  assert.ok(sql.includes("BEFORE DELETE ON public.result_restrictions"), "Adds BEFORE DELETE trigger");
  assert.ok(sql.includes("idx_result_restrictions_one_active_per_student_term"), "Adds unique partial index");
  assert.ok(sql.includes("AS RESTRICTIVE"), "Uses additive AS RESTRICTIVE RLS policies");
  assert.ok(sql.includes("public.is_result_restricted"), "Defines is_result_restricted helper");
  assert.ok(sql.includes("public.get_parent_student_restrictions"), "Defines column-safe parent RPC");
  console.log("  [PASS] Migration 022 is strictly additive, idempotent, and forbids DELETE");

  // 5. Server-side PDF route & Parent page enforcement checks
  const pdfRoute = fs.readFileSync(
    path.join(
      process.cwd(),
      "src",
      "app",
      "api",
      "pdf",
      "report-card",
      "[studentId]",
      "[termId]",
      "route.ts"
    ),
    "utf8"
  );
  assert.ok(
    pdfRoute.includes("get_parent_student_restrictions"),
    "PDF API route checks restriction server-side"
  );
  assert.ok(
    pdfRoute.indexOf("get_parent_student_restrictions") < pdfRoute.indexOf("await getCachedPdf("),
    "PDF API route checks restriction BEFORE reading PDF cache"
  );
  assert.ok(pdfRoute.includes("status: 403"), "PDF API route returns 403 when restricted");

  const actionsSrc = fs.readFileSync(
    path.join(process.cwd(), "src", "lib", "restrictions", "actions.ts"),
    "utf8"
  );
  assert.ok(!actionsSrc.includes(".delete("), "No delete path exists in restriction server actions");
  console.log("  [PASS] PDF route 403 gate (pre-cache) and no-delete action checks pass");

  console.log("\nAll offline Result Access Restriction unit tests passed!");
}

run();
