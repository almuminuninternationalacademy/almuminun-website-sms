import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  buildClassReportFilename,
  buildStudentReportFilename,
  sanitizePdfFilenamePart,
} from "../src/lib/reports/filename";
import { computeClassReportCards } from "../src/lib/reports/engine";

function run() {
  console.log("Running Report Card Print, Filename & Arabic name_ar tests...\n");

  // 1. Filename helper: slashes, forbidden chars, spaces, Arabic/Unicode, long names
  assert.equal(
    buildStudentReportFilename({
      admissionNumber: "ALM/2024/0003",
      studentName: "ABDUL FATTAH ABDUS SALAM",
      className: "Primary 1",
      termName: "first",
      sessionLabel: "2026/2027",
    }),
    "ALM-2024-0003_ABDUL-FATTAH-ABDUS-SALAM_Primary-1_First-Term-2026-2027",
    "Matches required student PDF filename format"
  );

  assert.equal(
    sanitizePdfFilenamePart('  Foo\\Bar:Baz*Qux?"<Pipe>|  '),
    "Foo-Bar-Baz-Qux-Pipe",
    "Replaces all forbidden filename characters and trims dashes"
  );

  assert.equal(
    sanitizePdfFilenamePart("الحلقة الأولى  (Circle 1)"),
    "الحلقة-الأولى-(Circle-1)",
    "Preserves Arabic/Unicode letters while collapsing spaces"
  );

  const longName = "A".repeat(120);
  const sanitizedLong = sanitizePdfFilenamePart(longName, 80);
  assert.equal(sanitizedLong.length, 80, "Clamps overly long filename segments cleanly");

  assert.equal(
    buildClassReportFilename({
      className: "Primary 1",
      termName: "second",
      sessionLabel: "2026/2027",
    }),
    "Primary-1_Second-Term-2026-2027_Report-Cards",
    "Builds clean class bulk print filename"
  );
  console.log("  [PASS] PDF filename helper handles slashes, forbidden chars, spaces, Arabic, and long names");

  // 2. Arabic name_ar resolution: uses name_ar strictly; blank when empty; NEVER English fallback
  const calc = computeClassReportCards(
    {
      classId: "cls-1",
      className: "Primary 1",
      academicSection: "primary",
      termId: "term-1",
      termName: "first",
      sessionLabel: "2026/2027",
      nextTermBegins: null,
    },
    [
      {
        studentId: "stu-1",
        admissionNumber: "ALM/2024/0003",
        fullName: "ABDUL FATTAH ABDUS SALAM",
        formTeacherRemark: "Keep it up",
        adminComment: "Well done",
        attendancePresent: 50,
        attendanceTotalDays: 52,
        subjects: [
          {
            sectionSubjectId: "ss-1",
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
          },
          {
            sectionSubjectId: "ss-2",
            subjectCode: "PRIMARY-CRA",
            subjectAbbreviation: "CRA",
            subjectName: "Creative Art",
            subjectNameAr: null,
            ca1: 15,
            ca2: 16,
            exam: 45,
            total: 76,
            remark: "EXCELLENT",
            isActiveEnrollment: true,
          },
          {
            sectionSubjectId: "ss-3",
            subjectCode: "PRIMARY-PHO",
            subjectAbbreviation: "PHO",
            subjectName: "Phonics",
            subjectNameAr: "   ",
            ca1: 14,
            ca2: 15,
            exam: 40,
            total: 69,
            remark: "V.GOOD",
            isActiveEnrollment: true,
          },
        ],
      },
    ]
  );

  const sub1 = calc.students[0].subjects[0];
  const sub2 = calc.students[0].subjects[1];
  const sub3 = calc.students[0].subjects[2];
  assert.equal(sub1.arabicName, "الرياضيات", "Uses subjects.name_ar when populated");
  assert.equal(sub2.arabicName, "", "Renders blank when name_ar is null (never falls back to English)");
  assert.equal(sub3.arabicName, "", "Renders blank when name_ar is whitespace only");
  console.log("  [PASS] computeClassReportCards strictly uses subjects.name_ar (blank when missing)");

  // 3. Print layout & migration contract checks
  const globalsCss = fs.readFileSync(path.join(process.cwd(), "src", "app", "globals.css"), "utf8");
  assert.ok(globalsCss.includes("margin: 0;"), "globals.css sets @page margin: 0");

  const portalHeader = fs.readFileSync(
    path.join(process.cwd(), "src", "components", "portal", "portal-header.tsx"),
    "utf8"
  );
  assert.ok(portalHeader.includes("print:hidden"), "PortalHeader hidden in print");

  const portalSidebar = fs.readFileSync(
    path.join(process.cwd(), "src", "components", "portal", "portal-sidebar.tsx"),
    "utf8"
  );
  assert.ok(portalSidebar.includes("print:hidden"), "PortalSidebar hidden in print");

  const reportSheet = fs.readFileSync(
    path.join(process.cwd(), "src", "components", "reports", "report-card-sheet.tsx"),
    "utf8"
  );
  assert.ok(reportSheet.includes("print:p-[7mm]"), "ReportCardSheet applies equivalent print padding");
  assert.ok(reportSheet.includes("print:break-inside-avoid"), "ReportCardSheet prevents split tables/comments/signatures");

  const migSql = fs.readFileSync(
    path.join(process.cwd(), "supabase", "migrations", "023_subjects_name_ar.sql"),
    "utf8"
  );
  assert.ok(migSql.startsWith("-- DESTRUCTIVE: NO"), "Migration 023 declares -- DESTRUCTIVE: NO");
  assert.ok(migSql.includes("ADD COLUMN IF NOT EXISTS name_ar text"), "Migration 023 adds nullable name_ar");
  console.log("  [PASS] Print CSS (@page margin:0, print:hidden, break-inside-avoid) and Migration 023 checks pass");

  console.log("\nAll Report Card Print, Filename & Arabic name_ar tests passed!");
}

run();
