/**
 * Offline unit tests for school-wide Report Card header (CLASS + OVERALL GRADE,
 * zero POSITION) and Parent-facing Attendance privacy rules.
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

console.log("=== Report Card Header & Parent Attendance Privacy Unit Tests ===");

const calc = computeClassReportCards(
  {
    classId: "cls-jss1",
    className: "JSS 1",
    academicSection: "jss",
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
          subjectCode: "JSS-MTH",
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

test("All report cards show CLASS: and OVERALL GRADE: (never GRADE: or POSITION:)", () => {
  const staffHtml = generateReportCardHtml({
    classInfo: calc,
    student,
    audience: "staff",
  });
  assert.ok(staffHtml.includes(">CLASS:</span>"));
  assert.ok(staffHtml.includes(">OVERALL GRADE:</span>"));
  assert.ok(staffHtml.includes("EXCELLENT"));
  assert.equal(staffHtml.includes(">GRADE:</span>"), false);
  assert.equal(staffHtml.includes(">POSITION:</span>"), false);
  assert.equal(staffHtml.includes(">1st<"), false);
});

test("Parent audience hides Attendance and ignores explicit showAttendance=true", () => {
  const html = generateReportCardHtml({
    classInfo: calc,
    student,
    audience: "parent",
    showAttendance: true,
  });
  assert.ok(html.includes("ATTENDANCE:</span>"));
  assert.equal(html.includes("81 / 83 Days"), false);
  assert.ok(html.includes('<span class="meta-val">&nbsp;</span>'));
});

test("Staff audience shows Attendance by default and respects showAttendance=false", () => {
  const defaultHtml = generateReportCardHtml({
    classInfo: calc,
    student,
  });
  assert.ok(defaultHtml.includes("81 / 83 Days"));

  const hiddenHtml = generateReportCardHtml({
    classInfo: calc,
    student,
    audience: "staff",
    showAttendance: false,
  });
  assert.equal(hiddenHtml.includes("81 / 83 Days"), false);
});

console.log(`\nAll ${passed} report card header & privacy unit tests passed.`);
