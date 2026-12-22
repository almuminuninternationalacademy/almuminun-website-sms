/**
 * Offline unit & contract tests for the Student Profile feature (Migration 030).
 * Zero database writes.
 * Run: npx tsx scripts/test-student-profile-unit.ts
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  calculateAgeFromDob,
  formatStudentDob,
  summarizeAcademicPerformance,
  updateStudentProfileSchema,
} from "../src/lib/students/profile";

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

console.log("=== Student Profile Unit & Contract Tests ===");

const STUDENT_ID = "00000000-0000-4000-8000-000000000010";

test("calculateAgeFromDob computes exact age accounting for birthday passed/upcoming", () => {
  const ref = new Date("2026-12-22T00:00:00Z");
  assert.equal(calculateAgeFromDob("2011-11-14", ref), 15);
  assert.equal(calculateAgeFromDob("2011-12-22", ref), 15);
  assert.equal(calculateAgeFromDob("2011-12-23", ref), 14);
  assert.equal(calculateAgeFromDob(null, ref), null);
  assert.equal(calculateAgeFromDob("2030-01-01", ref), null);
  assert.equal(calculateAgeFromDob("not-a-date", ref), null);
});

test("formatStudentDob formats YYYY-MM-DD cleanly", () => {
  assert.equal(formatStudentDob("2011-11-14"), "14 Nov 2011");
  assert.equal(formatStudentDob(null), null);
  assert.equal(formatStudentDob("bad"), null);
});

test("updateStudentProfileSchema accepts valid values and normalizes blanks to null", () => {
  const parsed = updateStudentProfileSchema.parse({
    studentId: STUDENT_ID,
    dateOfBirth: "2014-05-20",
    gender: "male",
    program: "boarding",
    guardianPhone: "  08031234567  ",
    address: "   ",
    legacyAdmissionNumber: "A042",
    notes: "",
  });
  assert.equal(parsed.dateOfBirth, "2014-05-20");
  assert.equal(parsed.gender, "male");
  assert.equal(parsed.program, "boarding");
  assert.equal(parsed.guardianPhone, "08031234567");
  assert.equal(parsed.address, null);
  assert.equal(parsed.legacyAdmissionNumber, "A042");
  assert.equal(parsed.notes, null);
});

test("updateStudentProfileSchema rejects future DOB and invalid gender/program", () => {
  assert.equal(
    updateStudentProfileSchema.safeParse({
      studentId: STUDENT_ID,
      dateOfBirth: "2099-01-01",
    }).success,
    false
  );
  assert.equal(
    updateStudentProfileSchema.safeParse({
      studentId: STUDENT_ID,
      gender: "other",
    }).success,
    false
  );
  assert.equal(
    updateStudentProfileSchema.safeParse({
      studentId: STUDENT_ID,
      program: "remote",
    }).success,
    false
  );
});

test("summarizeAcademicPerformance excludes drafts and identifies strongest & weakest subjects", () => {
  const summary = summarizeAcademicPerformance([
    {
      termId: "t1",
      termLabel: "First Term",
      sessionLabel: "2026/2027",
      subjectCode: "PRIMARY-MTH",
      subjectName: "Mathematics",
      total: 88,
      isSubmitted: true,
    },
    {
      termId: "t1",
      termLabel: "First Term",
      sessionLabel: "2026/2027",
      subjectCode: "PRIMARY-ENG",
      subjectName: "English Language",
      total: 52,
      isSubmitted: true,
    },
    {
      termId: "t1",
      termLabel: "First Term",
      sessionLabel: "2026/2027",
      subjectCode: "PRIMARY-QUR",
      subjectName: "Glorious Qur'an",
      total: 99,
      isSubmitted: false, // Draft — must NOT count!
    },
  ]);

  assert.equal(summary.submittedScoreCount, 2);
  assert.equal(summary.overallAverage, 70);
  assert.equal(summary.overallGrade, "A");
  assert.equal(summary.strongestSubject?.subjectName, "Mathematics");
  assert.equal(summary.weakestSubject?.subjectName, "English Language");
  assert.equal(summary.terms.length, 1);
  assert.equal(summary.terms[0].totalObtained, 140);
  assert.equal(summary.terms[0].totalObtainable, 200);
});

test("Migration 030 is additive, idempotent, and contains zero destructive statements", () => {
  const sql = fs.readFileSync(
    path.join(
      process.cwd(),
      "supabase",
      "migrations",
      "030_student_profile_fields.sql"
    ),
    "utf8"
  );
  assert.ok(sql.includes("-- DESTRUCTIVE: NO"));
  const sqlNoComments = sql.replace(/--.*$/gm, "");
  assert.equal(/\b(DROP|TRUNCATE|DELETE\s+FROM)\b/i.test(sqlNoComments), false);
  assert.ok(sql.includes("ADD COLUMN IF NOT EXISTS date_of_birth date NULL"));
  assert.ok(sql.includes("ADD COLUMN IF NOT EXISTS gender text NULL"));
  assert.ok(sql.includes("ADD COLUMN IF NOT EXISTS program text NULL"));
});

console.log(`\nAll ${passed} student profile unit & contract tests passed.`);
