/**
 * Offline unit tests for Parent-facing Position & Attendance privacy rules
 * and Admin/Staff live print toggles on Report Cards.
 *
 * Zero database writes.
 * Run: npx tsx scripts/test-parent-privacy-unit.ts
 */
import assert from "node:assert/strict";
import { computeClassReportCards } from "../src/lib/reports/engine";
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

console.log("=== Parent Position & Attendance Privacy Unit Tests ===");

const calc = computeClassReportCards(
  {
    classId: "cls-p1",
    className: "Primary 1",
    academicSection: "primary",
    termId: "00000000-0000-4000-8000-000000000001",
    termName: "first",
    sessionLabel: "2026/2027",
    nextTermBegins: "2027-01-11",
    publishedAt: "2026-12-18T12:00:00Z",
  },
  [
    {
      studentId: "stu-1",
      admissionNumber: "ALM/2024/0003",
      fullName: "Abdul-Fattah Abdus-Salam",
      formTeacherRemark: "Well behaved pupil.",
      adminComment: "Excellent performance.",
      attendancePresent: 81,
      attendanceTotalDays: 83,
      subjects: [
        {
          sectionSubjectId: "ss-mth",
          subjectCode: "PRIMARY-MTH",
          subjectAbbreviation: "MTH",
          subjectName: "Mathematics",
          subjectNameAr: "الرياضيات",
          ca1: 18,
          ca2: 19,
          exam: 55,
          total: 92,
          remark: "EXCELLENT",
          isActiveEnrollment: true,
          isSubmitted: true,
        },
      ],
    },
  ]
);

const student = calc.students[0];

test("Parent audience hides both Position and Attendance by default", () => {
  const html = generateReportCardHtml({
    classInfo: calc,
    student,
    audience: "parent",
  });
  assert.ok(html.includes("POSITION:</span>"));
  assert.ok(html.includes("ATTENDANCE:</span>"));
  assert.equal(html.includes(">1st<"), false);
  assert.equal(html.includes("81 / 83 Days"), false);
  assert.ok(html.includes('<span class="meta-val" style="color: #1e3a8a; font-size: 11px;">&nbsp;</span>'));
  assert.ok(html.includes('<span class="meta-val">&nbsp;</span>'));
});

test("Parent audience ignores explicit showPosition=true and showAttendance=true", () => {
  const html = generateReportCardHtml({
    classInfo: calc,
    student,
    audience: "parent",
    showPosition: true,
    showAttendance: true,
  });
  assert.equal(html.includes(">1st<"), false);
  assert.equal(html.includes("81 / 83 Days"), false);
});

test("Staff audience (and omitted default) shows both Position and Attendance", () => {
  const explicitStaff = generateReportCardHtml({
    classInfo: calc,
    student,
    audience: "staff",
  });
  assert.ok(explicitStaff.includes(">1st<"));
  assert.ok(explicitStaff.includes("81 / 83 Days"));

  const defaultHtml = generateReportCardHtml({
    classInfo: calc,
    student,
  });
  assert.ok(defaultHtml.includes(">1st<"));
  assert.ok(defaultHtml.includes("81 / 83 Days"));
});

test("Staff toggle showPosition=false hides Position only", () => {
  const html = generateReportCardHtml({
    classInfo: calc,
    student,
    audience: "staff",
    showPosition: false,
    showAttendance: true,
  });
  assert.equal(html.includes(">1st<"), false);
  assert.ok(html.includes("81 / 83 Days"));
});

test("Staff toggle showAttendance=false hides Attendance only", () => {
  const html = generateReportCardHtml({
    classInfo: calc,
    student,
    audience: "staff",
    showPosition: true,
    showAttendance: false,
  });
  assert.ok(html.includes(">1st<"));
  assert.equal(html.includes("81 / 83 Days"), false);
});

console.log(`\nAll ${passed} parent privacy unit tests passed.`);
