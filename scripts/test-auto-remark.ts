import * as fs from "fs";
import * as path from "path";
import {
  getGradeAndRemark,
  getRemarkForGrade,
  computeClassReportCards,
  type GradeInfo,
} from "../src/lib/reports/engine";
import { generateReportCardHtml } from "../src/lib/pdf/templates";
import { getMissingReportFields } from "../src/lib/reports/missing-fields";

let passed = 0;
let failed = 0;

function assert(condition: boolean, name: string, detail?: string) {
  if (condition) {
    console.log(`  ✅ PASS: ${name}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${name}${detail ? ` -> ${detail}` : ""}`);
    failed++;
  }
}

console.log("==================================================");
console.log("   AUTO-DERIVED SUBJECT REMARK TEST SUITE         ");
console.log("==================================================");

// 1. Grade -> Remark mapping for all 6 tiers (A-F -> 5 remark levels)
const expectedMapping: Array<[GradeInfo["grade"], GradeInfo["remark"]]> = [
  ["A", "EXCELLENT"],
  ["B", "V.GOOD"],
  ["C", "GOOD"],
  ["D", "FAIR"],
  ["E", "POOR"],
  ["F", "POOR"],
];

for (const [grade, expectedRemark] of expectedMapping) {
  const res = getRemarkForGrade(grade);
  assert(
    res.remark === expectedRemark,
    `Grade ${grade} maps to ${expectedRemark}`,
    `got ${res.remark}`
  );
}

// 2. Score thresholds match Phase 5 grading scale
assert(getGradeAndRemark(70).remark === "EXCELLENT", "Score 70 -> EXCELLENT (A)");
assert(getGradeAndRemark(60).remark === "V.GOOD", "Score 60 -> V.GOOD (B)");
assert(getGradeAndRemark(50).remark === "GOOD", "Score 50 -> GOOD (C)");
assert(getGradeAndRemark(45).remark === "FAIR", "Score 45 -> FAIR (D)");
assert(getGradeAndRemark(40).remark === "POOR", "Score 40 -> POOR (E)");
assert(getGradeAndRemark(39).remark === "POOR", "Score 39 -> POOR (F)");

// 3. computeClassReportCards & PDF HTML template ignore stale manual remarks
const calc = computeClassReportCards(
  {
    classId: "cls-1",
    className: "Primary 4",
    academicSection: "primary",
    termId: "term-1",
    termName: "first",
    sessionLabel: "2026/2027",
    nextTermBegins: null,
  },
  [
    {
      studentId: "stu-1",
      admissionNumber: "ALM/2026/0001",
      fullName: "Ibrahim Musa",
      formTeacherRemark: "Keep up the hard work.",
      adminComment: null,
      attendancePresent: 50,
      attendanceTotalDays: 60,
      subjects: [
        {
          sectionSubjectId: "ss-1",
          subjectCode: "PRY-MTH",
          subjectAbbreviation: "MTH",
          subjectName: "Mathematics",
          ca1: 18,
          ca2: 17,
          exam: 50,
          total: 85,
          remark: "Manual Override Should Be Ignored",
          isActiveEnrollment: true,
        },
        {
          sectionSubjectId: "ss-2",
          subjectCode: "PRY-ENG",
          subjectAbbreviation: "ENG",
          subjectName: "English",
          ca1: 10,
          ca2: 10,
          exam: 22,
          total: 42,
          remark: "Manual Good",
          isActiveEnrollment: true,
        },
        {
          sectionSubjectId: "ss-3",
          subjectCode: "PRY-ARB",
          subjectAbbreviation: "ARB",
          subjectName: "Arabic",
          ca1: null,
          ca2: null,
          exam: null,
          total: null,
          remark: "Stale Remark",
          isActiveEnrollment: true,
        },
      ],
    },
  ]
);

const student = calc.students[0];
assert(
  student.subjects[0].remark === "EXCELLENT",
  "Report engine derives EXCELLENT for 85 even when manual remark exists"
);
assert(
  student.subjects[1].remark === "POOR",
  "Report engine derives POOR for 42 (Grade E) even when manual remark exists"
);
assert(
  student.subjects[2].remark === null,
  "Report engine returns null remark when no score exists"
);

const pdfHtml = generateReportCardHtml({ classInfo: calc, student });
assert(
  pdfHtml.includes("EXCELLENT") &&
    pdfHtml.includes("POOR") &&
    !pdfHtml.includes("Manual Override Should Be Ignored") &&
    !pdfHtml.includes("Manual Good") &&
    !pdfHtml.includes("Stale Remark"),
  "PDF HTML template renders auto-derived remarks and ignores stale manual remarks"
);

// 3b. No placeholder remarks or placeholder NEXT TERM BEGINS when omitted
assert(
  !pdfHtml.includes("To Be Announced") &&
    !pdfHtml.includes("No remark provided yet.") &&
    !pdfHtml.includes("Satisfactory academic performance. Keep striving for excellence."),
  "PDF HTML template leaves missing NEXT TERM BEGINS and comments blank (no placeholders)"
);

// 3c. Missing report fields helper detects missing resumption date, comments, and scores
const missing = getMissingReportFields({
  academicSection: calc.academicSection,
  nextTermBegins: calc.nextTermBegins,
  students: calc.students,
});
const missingKeys = missing.map((m) => m.key);
assert(
  missingKeys.includes("next_term_begins") &&
    missingKeys.includes("admin_comment") &&
    missingKeys.includes("subject_scores") &&
    !missingKeys.includes("teacher_remark"),
  "getMissingReportFields flags missing resumption date, admin comment, and unscored subjects"
);

const completeMissing = getMissingReportFields({
  academicSection: "primary",
  nextTermBegins: "2027-01-12",
  students: [
    {
      ...student,
      adminComment: "Promoted to next class.",
      subjects: student.subjects.filter((s) => s.obtained !== null),
    },
  ],
});
assert(
  completeMissing.length === 0,
  "getMissingReportFields returns empty array when all report fields are complete"
);

// 4. ScoreSheetManager web component no longer renders an editable remark input
const sheetPath = path.join(
  process.cwd(),
  "src/components/teacher/score-sheet-manager.tsx"
);
const sheetSrc = fs.readFileSync(sheetPath, "utf8");
assert(
  !sheetSrc.includes("handleRemarkChange") &&
    !sheetSrc.includes('placeholder="e.g. Good"') &&
    sheetSrc.includes("getGradeAndRemark"),
  "ScoreSheetManager removes manual remark input and uses getGradeAndRemark"
);

console.log("\n==================================================");
console.log(`TEST SUMMARY: ${passed} passed, ${failed} failed`);
console.log("==================================================");

if (failed > 0) {
  process.exit(1);
}
