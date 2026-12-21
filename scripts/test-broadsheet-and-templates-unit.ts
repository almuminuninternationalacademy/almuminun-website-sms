/**
 * Offline unit tests for the Class Broadsheet & Performance-Based Admin
 * Remark Templates. Zero database writes.
 *
 * Run: npx tsx scripts/test-broadsheet-and-templates-unit.ts
 */
import assert from "node:assert/strict";
import { computeClassReportCards } from "../src/lib/reports/engine";
import {
  buildClassBroadsheet,
  buildBroadsheetCsv,
} from "../src/lib/reports/broadsheet";
import {
  ADMIN_REMARK_TEMPLATES_BY_GRADE,
  FORM_MASTER_REMARK_TEMPLATES,
  getSuggestedAdminTemplates,
} from "../src/lib/reports/remark-templates";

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

console.log("=== Class Broadsheet & Admin Remark Templates Unit Tests ===");

const classInfo = {
  classId: "cls-sss1",
  className: "SSS 1",
  academicSection: "sss" as const,
  termId: "term-1",
  termName: "first",
  sessionLabel: "2026/2027",
  nextTermBegins: "2027-01-11",
};

const rawStudents = [
  {
    studentId: "s1",
    admissionNumber: "ALM/2024/0014",
    fullName: "Abdulmalik, Abdulganiyu",
    formTeacherRemark: null,
    adminComment: null,
    attendancePresent: 80,
    attendanceTotalDays: 83,
    subjects: [
      {
        sectionSubjectId: "ss-mth",
        subjectCode: "SSS-MTH",
        subjectAbbreviation: "MTH",
        subjectName: "Mathematics",
        subjectNameAr: "الرياضيات",
        ca1: 18,
        ca2: 17,
        exam: 50,
        total: 85,
        remark: "EXCELLENT",
        isActiveEnrollment: true,
        isSubmitted: true,
      },
      {
        sectionSubjectId: "ss-eng",
        subjectCode: "SSS-ENG",
        subjectAbbreviation: "ENG",
        subjectName: "English Language",
        subjectNameAr: "اللغة الإنجليزية",
        ca1: 15,
        ca2: 15,
        exam: 40,
        total: 70,
        remark: "EXCELLENT",
        isActiveEnrollment: true,
        isSubmitted: false, // Unsubmitted draft
      },
    ],
  },
  {
    studentId: "s2",
    admissionNumber: "ALM/2024/0015",
    fullName: "Zainab Bello",
    formTeacherRemark: null,
    adminComment: null,
    attendancePresent: 82,
    attendanceTotalDays: 83,
    subjects: [
      {
        sectionSubjectId: "ss-mth",
        subjectCode: "SSS-MTH",
        subjectAbbreviation: "MTH",
        subjectName: "Mathematics",
        subjectNameAr: "الرياضيات",
        ca1: 10,
        ca2: 10,
        exam: 35,
        total: 55,
        remark: "GOOD",
        isActiveEnrollment: true,
        isSubmitted: true,
      },
      {
        sectionSubjectId: "ss-eng",
        subjectCode: "SSS-ENG",
        subjectAbbreviation: "ENG",
        subjectName: "English Language",
        subjectNameAr: "اللغة الإنجليزية",
        ca1: null,
        ca2: null,
        exam: null,
        total: null,
        remark: null,
        isActiveEnrollment: false, // Exempted
        isSubmitted: false,
      },
    ],
  },
];

test("buildClassBroadsheet defaults to submitted scores only, marks pending columns, and computes averages & ranks", () => {
  const calc = computeClassReportCards(classInfo, rawStudents);
  const sheet = buildClassBroadsheet(calc, { includesDrafts: false });

  assert.equal(sheet.includesDrafts, false);
  assert.equal(sheet.columns.length, 2);
  assert.equal(sheet.stats.submittedSubjectCount, 1);
  assert.equal(sheet.stats.totalSubjectCount, 2);

  const mthCol = sheet.columns.find((c) => c.abbreviation === "MTH")!;
  const engCol = sheet.columns.find((c) => c.abbreviation === "ENG")!;
  assert.equal(mthCol.isSubmitted, true);
  assert.equal(mthCol.classAverage, 70); // (85 + 55) / 2
  assert.equal(engCol.isSubmitted, false);
  assert.equal(engCol.classAverage, null);

  const s1 = sheet.rows.find((r) => r.studentId === "s1")!;
  const s2 = sheet.rows.find((r) => r.studentId === "s2")!;
  // s1: enrolled in 2 (obtainable 200), only submitted MTH (85) counts -> 42.5%
  assert.equal(s1.totalObtained, 85);
  assert.equal(s1.totalObtainable, 200);
  assert.equal(s1.percentage, 42.5);
  assert.equal(s1.scoresBySubjectId["ss-eng"].enrolled, true);
  assert.equal(s1.scoresBySubjectId["ss-eng"].obtained, null);
  assert.equal(s1.scoresBySubjectId["ss-eng"].isDraft, false);

  // s2: enrolled in 1 (obtainable 100), submitted MTH (55) -> 55% (ranks 1st!)
  assert.equal(s2.totalObtained, 55);
  assert.equal(s2.totalObtainable, 100);
  assert.equal(s2.percentage, 55);
  assert.equal(s2.positionOrdinal, "1st");
  assert.equal(s2.scoresBySubjectId["ss-eng"].enrolled, false);
  assert.equal(sheet.stats.passCount, 1);
});

test("buildClassBroadsheet with includeDrafts flags draft cells with isDraft=true", () => {
  const calc = computeClassReportCards(classInfo, rawStudents, {
    includeDrafts: true,
  });
  const sheet = buildClassBroadsheet(calc, { includesDrafts: true });

  assert.equal(sheet.includesDrafts, true);
  const s1 = sheet.rows.find((r) => r.studentId === "s1")!;
  assert.equal(s1.scoresBySubjectId["ss-eng"].obtained, 70);
  assert.equal(s1.scoresBySubjectId["ss-eng"].isDraft, true);
  assert.equal(s1.totalObtained, 155);
  assert.equal(s1.percentage, 77.5);
  assert.equal(s1.positionOrdinal, "1st");
});

test("buildBroadsheetCsv escapes commas/quotes and outputs class average row", () => {
  const calc = computeClassReportCards(classInfo, rawStudents);
  const sheet = buildClassBroadsheet(calc, { includesDrafts: false });
  const csv = buildBroadsheetCsv(sheet);
  const lines = csv.split("\r\n");

  assert.equal(lines.length, 4); // header + 2 students + average
  assert.ok(lines[0].includes("ENG (Pending)"));
  assert.ok(lines[0].includes("MTH"));
  assert.ok(csv.includes('"Abdulmalik, Abdulganiyu"'));
  assert.ok(csv.includes("N/E"));
  assert.ok(lines[3].includes("CLASS AVERAGE"));
});

test("getSuggestedAdminTemplates maps every grade boundary accurately", () => {
  assert.equal(getSuggestedAdminTemplates(70).grade, "A");
  assert.equal(getSuggestedAdminTemplates(69.9).grade, "B");
  assert.equal(getSuggestedAdminTemplates(60).grade, "B");
  assert.equal(getSuggestedAdminTemplates(59.9).grade, "C");
  assert.equal(getSuggestedAdminTemplates(50).grade, "C");
  assert.equal(getSuggestedAdminTemplates(45).grade, "D");
  assert.equal(getSuggestedAdminTemplates(40).grade, "E");
  assert.equal(getSuggestedAdminTemplates(39.9).grade, "F");

  for (const grade of ["A", "B", "C", "D", "E", "F"] as const) {
    assert.ok(ADMIN_REMARK_TEMPLATES_BY_GRADE[grade].length >= 2);
  }
  assert.ok(FORM_MASTER_REMARK_TEMPLATES.length >= 5);
});

console.log(`\nAll ${passed} broadsheet & remark template unit tests passed.`);
