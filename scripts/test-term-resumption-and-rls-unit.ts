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
import { computeClassReportCards, formatPublishedDate } from "../src/lib/reports/engine";
import { getMissingReportFields } from "../src/lib/reports/missing-fields";
import { generateReportCardHtml } from "../src/lib/pdf/templates";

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

test("computeClassReportCards excludes unsubmitted (draft) subject scores from report cards and totals", () => {
  const calc = computeClassReportCards(
    {
      classId: "cls-jss1",
      className: "JSS 1",
      academicSection: "jss",
      termId: TERM_ID,
      termName: "first",
      sessionLabel: "2026/2027",
      nextTermBegins: "2027-01-11",
    },
    [
      {
        studentId: "stu-1",
        admissionNumber: "ALM/2026/0029",
        fullName: "Abdulazeez Bello",
        formTeacherRemark: "Good",
        adminComment: "Good",
        attendancePresent: 83,
        attendanceTotalDays: 83,
        subjects: [
          {
            sectionSubjectId: "ss-arb",
            subjectCode: "JSS-ARB",
            subjectAbbreviation: "ARB",
            subjectName: "Arabic Language",
            subjectNameAr: "اللغة العربية",
            ca1: 15,
            ca2: 15,
            exam: 35,
            total: 65,
            remark: "V.GOOD",
            isActiveEnrollment: true,
            isSubmitted: true,
          },
          {
            sectionSubjectId: "ss-eng",
            subjectCode: "JSS-ENG",
            subjectAbbreviation: "ENG",
            subjectName: "English Language",
            subjectNameAr: "اللغة الإنجليزية",
            ca1: 10,
            ca2: 9,
            exam: 22,
            total: 41,
            remark: "POOR",
            isActiveEnrollment: true,
            isSubmitted: false, // Draft only — teacher has NOT submitted
          },
        ],
      },
    ]
  );

  const student = calc.students[0];
  assert.equal(student.enrolledSubjectCount, 2);
  assert.equal(student.totalObtainable, 200);
  // Only submitted Arabic Language (65) counts; draft English Language (41) is excluded
  assert.equal(student.totalObtained, 65);
  assert.equal(student.percentage, 32.5);

  const eng = student.subjects.find((s) => s.subjectCode === "JSS-ENG")!;
  assert.equal(eng.caTotal, null);
  assert.equal(eng.exam, null);
  assert.equal(eng.obtained, null);
  assert.equal(eng.gradeInfo, null);
  assert.equal(eng.remark, null);

  const missing = getMissingReportFields({
    academicSection: "jss",
    nextTermBegins: "2027-01-11",
    students: [student],
  });
  assert.ok(missing.some((m) => m.key === "subject_scores"));
});

test("Report card DATE shows published date only and stays blank when unpublished", () => {
  assert.equal(formatPublishedDate(null), "");
  assert.equal(formatPublishedDate(undefined), "");
  assert.equal(formatPublishedDate("2026-12-18T14:30:00Z"), "18/12/2026");

  const baseInput = {
    classId: "cls-jss1",
    className: "JSS 1",
    academicSection: "jss" as const,
    termId: TERM_ID,
    termName: "first",
    sessionLabel: "2026/2027",
    nextTermBegins: "2027-01-11",
  };
  const studentRaw = [
    {
      studentId: "stu-1",
      admissionNumber: "ALM/2026/0029",
      fullName: "Abdulazeez Bello",
      formTeacherRemark: "Good",
      adminComment: "Good",
      attendancePresent: 83,
      attendanceTotalDays: 83,
      subjects: [],
    },
  ];

  const unpublished = computeClassReportCards({ ...baseInput, publishedAt: null }, studentRaw);
  const unpubHtml = generateReportCardHtml({ classInfo: unpublished, student: unpublished.students[0] });
  assert.ok(unpubHtml.includes('<span style="font-family: monospace; font-size: 9px; font-weight: 600; color: #1e293b;"></span>'));

  const published = computeClassReportCards(
    { ...baseInput, publishedAt: "2026-12-18T14:30:00Z" },
    studentRaw
  );
  const pubHtml = generateReportCardHtml({ classInfo: published, student: published.students[0] });
  assert.ok(pubHtml.includes('<span style="font-family: monospace; font-size: 9px; font-weight: 600; color: #1e293b;">18/12/2026</span>'));
});

console.log(`\nAll ${passed} Migration 027 unit & contract tests passed.`);
