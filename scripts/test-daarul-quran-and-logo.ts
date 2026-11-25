import fs from "node:fs";
import path from "node:path";
import {
  classSchema,
  sectionOfferingSchema,
  teacherProvisionSchema,
} from "../src/lib/admin/schema";
import { computeClassReportCards } from "../src/lib/reports/engine";
import { generateReportCardHtml } from "../src/lib/pdf/templates";
import { studentScoreItemSchema } from "../src/lib/teacher/schema";

let passed = 0;
let failed = 0;

function assert(condition: boolean, label: string) {
  if (condition) {
    console.log(`  ✅ PASS: ${label}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${label}`);
    failed++;
  }
}

async function main() {
  console.log("==================================================");
  console.log("   DAARUL-QUR'AN SECTION & SCHOOL LOGO TEST SUITE ");
  console.log("==================================================");

  // ------------------------------------------------------------------
  // 1. Schemas & Admin Scope
  // ------------------------------------------------------------------
  assert(
    classSchema.safeParse({
      name: "الحلقة الأولى (Circle 1)",
      academicSection: "daarul_quran",
      sessionId: "11111111-1111-4111-8111-111111111111",
    }).success,
    "classSchema accepts daarul_quran classes with Arabic + Latin names"
  );

  assert(
    sectionOfferingSchema.safeParse({
      academicSection: "daarul_quran",
      subjectId: "11111111-1111-4111-8111-111111111111",
    }).success,
    "sectionOfferingSchema accepts daarul_quran offerings"
  );

  assert(
    teacherProvisionSchema.safeParse({
      fullName: "Ustadh Ibrahim",
      email: "dq-head@almuminun.edu",
      password: "Password1",
      role: "admin",
      jobTitle: "Head of Daarul-Qur'an",
      sectionScope: "daarul_quran",
    }).success,
    "teacherProvisionSchema accepts daarul_quran admin sectionScope"
  );

  // ------------------------------------------------------------------
  // 2. Migrations, Subjects (DQ- prefix), and 4 Circle Classes
  // ------------------------------------------------------------------
  const mig15 = fs.readFileSync(
    path.join(process.cwd(), "supabase/migrations/015_daarul_quran_enums.sql"),
    "utf8"
  );
  const mig16 = fs.readFileSync(
    path.join(
      process.cwd(),
      "supabase/migrations/016_daarul_quran_section_and_subjects.sql"
    ),
    "utf8"
  );

  assert(
    mig15.includes("ALTER TYPE public.academic_section ADD VALUE IF NOT EXISTS 'daarul_quran'") &&
      mig15.includes("ALTER TYPE public.admin_section_scope ADD VALUE IF NOT EXISTS 'daarul_quran'"),
    "Migration 015 extends both academic_section and admin_section_scope enums"
  );

  assert(
    mig16.includes("WHEN NEW.academic_section = 'daarul_quran' THEN 'DQ'") &&
      mig16.includes("('Tajweed', 'TJW')") &&
      mig16.includes("('Huroof', 'HUR')") &&
      mig16.includes("'QUR', 'HAD', 'TJW', 'TWD', 'HUR', 'ARB'"),
    "Migration 016 sets DQ- prefix, adds TJW & HUR, and reuses QUR/HAD/TWD/ARB"
  );

  assert(
    mig16.includes("الحلقة الأولى (Circle 1)") &&
      mig16.includes("الحلقة الثانية (Circle 2)") &&
      mig16.includes("الحلقة الثالثة (Circle 3)") &&
      mig16.includes("الحلقة الرابعة (Circle 4)"),
    "Migration 016 seeds all 4 Daarul-Qur'an Circle classes"
  );

  // ------------------------------------------------------------------
  // 3. Global 40/60 Scoring Formula & Report Engine
  // ------------------------------------------------------------------
  assert(
    studentScoreItemSchema.safeParse({
      studentId: "11111111-1111-4111-8111-111111111111",
      ca1: 18,
      ca2: 19,
      exam: 55,
      remark: null,
    }).success &&
      !studentScoreItemSchema.safeParse({
        studentId: "11111111-1111-4111-8111-111111111111",
        ca1: 25,
        ca2: 15,
        exam: 55,
        remark: null,
      }).success,
    "Daarul-Qur'an uses the same global CA1(20)+CA2(20)+Exam(60)=100 formula"
  );

  const dqCalc = computeClassReportCards(
    {
      classId: "dq-1",
      className: "الحلقة الأولى (Circle 1)",
      academicSection: "daarul_quran",
      termId: "term-1",
      termName: "first",
      sessionLabel: "2026/2027",
      nextTermBegins: "2027-01-11",
    },
    [
      {
        studentId: "stu-1",
        admissionNumber: "ALM/2026/0099",
        fullName: "Zainab Musa",
        formTeacherRemark: "Keep it up",
        adminComment: "Excellent recitation",
        attendancePresent: 58,
        attendanceTotalDays: 60,
        subjects: [
          {
            sectionSubjectId: "ss-1",
            subjectCode: "DQ-TJW",
            subjectAbbreviation: "TJW",
            subjectName: "Tajweed",
            isActiveEnrollment: true,
            ca1: 18,
            ca2: 17,
            exam: 52,
            total: 87,
            remark: null,
          },
        ],
      },
    ]
  );

  const dqStudent = dqCalc.students[0];
  assert(
    dqStudent.totalObtained === 87 &&
      dqStudent.totalObtainable === 100 &&
      dqStudent.subjects[0].arabicName === "التجويد" &&
      dqStudent.admissionNumber === "ALM/2026/0099",
    "Report engine computes Daarul-Qur'an totals, Arabic subject names (التجويد), and unified ALM admission numbers"
  );

  // ------------------------------------------------------------------
  // 4. Letterhead & School-Wide Right Crest Logo (Part A + Part B)
  // ------------------------------------------------------------------
  const leftLogoBuf = fs.readFileSync(path.join(process.cwd(), "public/brand-logo.png"));
  const rightLogoBuf = fs.readFileSync(path.join(process.cwd(), "public/crest-logo.png"));
  assert(
    rightLogoBuf.length > 1000 && !leftLogoBuf.equals(rightLogoBuf),
    "public/crest-logo.png exists and is distinct from public/brand-logo.png"
  );

  const leftB64 = `data:image/png;base64,${leftLogoBuf.toString("base64")}`;
  const rightB64 = `data:image/png;base64,${rightLogoBuf.toString("base64")}`;

  const dqHtml = generateReportCardHtml({
    classInfo: { ...dqCalc, totalStudentsInClass: 1 },
    student: dqStudent,
  });
  assert(
    dqHtml.includes("قسم دار القرآن") &&
      dqHtml.includes("DAARUL-QUR'AN") &&
      !dqHtml.includes("PRIMARY/NURSERY REPORT SHEET") &&
      !dqHtml.includes("JUNIOR SECONDARY SCHOOL REPORT SHEET"),
    "Daarul-Qur'an report card renders قسم دار القرآن / DAARUL-QUR'AN letterhead"
  );

  for (const sec of ["primary", "jss", "sss", "daarul_quran"] as const) {
    const html = generateReportCardHtml({
      classInfo: { ...dqCalc, academicSection: sec, totalStudentsInClass: 1 },
      student: dqStudent,
    });
    assert(
      html.includes(leftB64) && html.includes(rightB64),
      `Report card HTML for '${sec}' includes both left brand-logo and right crest-logo`
    );
    if (sec === "primary") {
      assert(
        html.includes("PRIMARY/NURSERY REPORT SHEET") && !html.includes("قسم دار القرآن"),
        "Primary report card letterhead remains unaffected"
      );
    }
    if (sec === "jss") {
      assert(
        html.includes("JUNIOR SECONDARY SCHOOL REPORT SHEET") && !html.includes("قسم دار القرآن"),
        "JSS report card letterhead remains unaffected"
      );
    }
    if (sec === "sss") {
      assert(
        html.includes("SENIOR SECONDARY SCHOOL REPORT SHEET") && !html.includes("قسم دار القرآن"),
        "SSS report card letterhead remains unaffected"
      );
    }
  }

  const sheetSrc = fs.readFileSync(
    path.join(process.cwd(), "src/components/reports/report-card-sheet.tsx"),
    "utf8"
  );
  assert(
    sheetSrc.includes('src="/brand-logo.png"') &&
      sheetSrc.includes('src="/crest-logo.png"') &&
      sheetSrc.includes("قسم دار القرآن") &&
      sheetSrc.includes("DAARUL-QUR'AN"),
    "ReportCardSheet component uses /brand-logo.png (left), /crest-logo.png (right), and Daarul-Qur'an header"
  );

  console.log("\n==================================================");
  console.log(`TEST SUMMARY: ${passed} passed, ${failed} failed`);
  console.log("==================================================");
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error("Unhandled error:", err);
  process.exit(1);
});
