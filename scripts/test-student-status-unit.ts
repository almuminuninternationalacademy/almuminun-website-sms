import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  MAX_STATUS_REASON_LENGTH,
  bulkGraduateStudentsSchema,
  canManageStudentStatus,
  changeStudentStatusSchema,
  isActiveStudentStatus,
  isFinalGraduatingClass,
  normalizeStudentStatus,
} from "../src/lib/students/status";
import { buildEnrolledStudentScores } from "../src/lib/teacher/scores-data";

function run() {
  console.log("Running offline Student Status Workflow unit & contract tests...\n");

  // 1. Role & job-title authorization
  assert.equal(canManageStudentStatus({ role: "admin", job_title: "Director" }), true);
  assert.equal(
    canManageStudentStatus({ role: "admin", job_title: "Administration Officer" }),
    true
  );
  assert.equal(canManageStudentStatus({ role: "admin", job_title: "Principal" }), false);
  assert.equal(canManageStudentStatus({ role: "admin", job_title: "Head Mistress" }), false);
  assert.equal(canManageStudentStatus({ role: "teacher", job_title: "Director" }), false);
  assert.equal(canManageStudentStatus({ role: "parent", job_title: null }), false);
  console.log("  [PASS] Role/job_title authorization (Director & Administration Officer only)");

  // 2. Status helpers & final-class detection
  assert.equal(isActiveStudentStatus("active"), true);
  assert.equal(isActiveStudentStatus(null), true, "Null falls back to active pre-migration");
  assert.equal(isActiveStudentStatus("withdrawn"), false);
  assert.equal(isActiveStudentStatus("transferred"), false);
  assert.equal(isActiveStudentStatus("graduated"), false);
  assert.equal(normalizeStudentStatus("withdrawn"), "withdrawn");
  assert.equal(normalizeStudentStatus("unknown"), "active");

  assert.equal(isFinalGraduatingClass("Primary 5"), true);
  assert.equal(isFinalGraduatingClass("JSS 3"), true);
  assert.equal(isFinalGraduatingClass("SSS 3"), true);
  assert.equal(isFinalGraduatingClass("Primary 4"), false);
  assert.equal(isFinalGraduatingClass("SSS 1"), false);
  console.log("  [PASS] Status normalization and final graduating class helpers work");

  // 3. Zod schemas
  const validId = "11111111-1111-4111-8111-111111111111";
  assert.equal(
    changeStudentStatusSchema.safeParse({
      studentId: validId,
      newStatus: "withdrawn",
      reason: "Created in error / not an actual enrolment",
    }).success,
    true
  );
  assert.equal(
    changeStudentStatusSchema.safeParse({
      studentId: validId,
      newStatus: "active",
      reason: "  ",
    }).success,
    false,
    "Requires non-empty reason for reactivation"
  );
  assert.equal(
    changeStudentStatusSchema.safeParse({
      studentId: validId,
      newStatus: "deleted",
      reason: "Invalid status test",
    }).success,
    false,
    "Rejects invalid status values"
  );
  assert.equal(
    bulkGraduateStudentsSchema.safeParse({
      studentIds: [validId],
      reason: "x".repeat(MAX_STATUS_REASON_LENGTH + 1),
    }).success,
    false,
    "Rejects overly long graduation reason"
  );
  console.log("  [PASS] Zod schemas enforce valid statuses and required reasons");

  // 4. Scoresheet enrollment builder excludes non-active students immediately
  const roster = buildEnrolledStudentScores(
    [
      {
        student_id: "s-active",
        students: {
          id: "s-active",
          admission_number: "ALM/2026/0001",
          full_name: "Amina Active",
          status: "active",
        },
      },
      {
        student_id: "s-withdrawn",
        students: {
          id: "s-withdrawn",
          admission_number: "ALM/2026/0061",
          full_name: "Dauda Withdrawn",
          status: "withdrawn",
        },
      },
    ],
    [
      { student_id: "s-active", ca1: 15, ca2: 15, exam: 50, total: 80, remark: "EXCELLENT" },
      { student_id: "s-withdrawn", ca1: 10, ca2: 10, exam: 40, total: 60, remark: "V.GOOD" },
    ]
  );
  assert.equal(roster.length, 1, "Non-active student excluded from current scoresheet");
  assert.equal(roster[0].student_id, "s-active");
  console.log("  [PASS] Scoresheet builder excludes non-active students while preserving scores");

  // 5. Migration 024 additive, permanent-history & no-delete contract
  const migSql = fs.readFileSync(
    path.join(process.cwd(), "supabase", "migrations", "024_student_status_workflow.sql"),
    "utf8"
  );
  const sqlNoComments = migSql
    .split(/\r?\n/)
    .filter((l) => !l.trimStart().startsWith("--"))
    .join("\n");

  assert.ok(migSql.startsWith("-- DESTRUCTIVE: NO"), "Migration 024 declares -- DESTRUCTIVE: NO");
  assert.ok(!/\bDROP\s+(TABLE|COLUMN|SCHEMA|INDEX|POLICY|TRIGGER|FUNCTION|TYPE|VIEW)\b/i.test(sqlNoComments));
  assert.ok(!/\bTRUNCATE\b/i.test(sqlNoComments));
  assert.ok(!/\bDELETE\s+FROM\b/i.test(sqlNoComments));
  assert.ok(migSql.includes("CREATE OR REPLACE VIEW public.active_students"));
  assert.ok(migSql.includes("security_invoker = true"));
  assert.ok(migSql.includes("REVOKE DELETE ON public.student_status_history"));
  assert.ok(migSql.includes("trg_prevent_student_status_history_delete"));
  assert.ok(migSql.includes("trg_enforce_student_status_change"));
  assert.ok(migSql.includes("trg_log_student_status_change"));
  assert.ok(migSql.includes("class_id cannot be changed or cleared"));
  console.log("  [PASS] Migration 024 is strictly additive, protects class_id, and forbids DELETE");

  const actionsSrc = fs.readFileSync(
    path.join(process.cwd(), "src", "lib", "students", "actions.ts"),
    "utf8"
  );
  assert.ok(!actionsSrc.includes(".delete("), "No delete path exists in student status actions");
  console.log("  [PASS] No delete path in student status server actions");

  console.log("\nAll offline Student Status Workflow unit tests passed!");
}

run();
