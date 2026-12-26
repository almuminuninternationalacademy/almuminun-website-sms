/**
 * Offline unit & contract tests for Daarul-Qur'an Hifz Memorization Report
 * & Holiday Muroja'ah Planner (zero database writes).
 *
 * Run: npx tsx scripts/test-daarul-quran-hifz-unit.ts
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  hizbQuartersToRub,
  rubToHizbQuarters,
  formatRubAsHizbQuarters,
  formatSurahCount,
  formatHifzRecordDisplay,
  resolveHifzOpeningDefaults,
  hifzRecordUpsertSchema,
  type HifzTermRecordView,
} from "../src/lib/daarul-quran/hifz";
import {
  computeHolidayWeeks,
  formatShortHumanDate,
} from "../src/lib/daarul-quran/planner-calendar";
import {
  buildHolidayPlannerCircleFilename,
  buildHolidayPlannerStudentFilename,
} from "../src/lib/reports/filename";
import { computeClassReportCards } from "../src/lib/reports/engine";
import { getMissingReportFields } from "../src/lib/reports/missing-fields";
import { generateReportCardHtml } from "../src/lib/pdf/templates";
import { generateHolidayMurojaahPlannerHtml } from "../src/lib/pdf/holiday-planner-template";
import { DEFAULT_SCHOOL_IDENTITY } from "../src/lib/settings/school-identity";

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

console.log("=== Daarul-Qur'an Hifz & Holiday Planner Unit Tests ===");

// 1. Hizb / Quarter <-> rub' conversions
test("hizbQuartersToRub and rubToHizbQuarters round-trip accurately (1 Hizb=4 rub', 1 Juz=8 rub')", () => {
  assert.equal(hizbQuartersToRub(0, 0), 0);
  assert.equal(hizbQuartersToRub(1, 0), 4);
  assert.equal(hizbQuartersToRub(2, 0), 8); // 1 Juz
  assert.equal(hizbQuartersToRub(3, 2), 14);
  assert.equal(hizbQuartersToRub(60, 0), 240);
  assert.equal(hizbQuartersToRub(60, 3), 240); // clamped at 240

  assert.deepEqual(rubToHizbQuarters(0), { hizb: 0, quarters: 0 });
  assert.deepEqual(rubToHizbQuarters(14), { hizb: 3, quarters: 2 });
  assert.deepEqual(rubToHizbQuarters(240), { hizb: 60, quarters: 0 });

  assert.equal(formatRubAsHizbQuarters(14), "3 Hizb 2 Quarters");
  assert.equal(formatRubAsHizbQuarters(5), "1 Hizb 1 Quarter");
  assert.equal(formatRubAsHizbQuarters(16, true), "4 Hizb 0 Quarters (2 Juz)");
  assert.equal(formatSurahCount(1), "1 Surah");
  assert.equal(formatSurahCount(15), "15 Surahs");
});

// 2. Validation: end >= start and portion required when end > start (both units)
test("hifzRecordUpsertSchema enforces end >= start and portion_from/to when end > start", () => {
  const baseId = "00000000-0000-4000-8000-000000000001";

  // Reject hizb end < start
  const badHizbOrder = hifzRecordUpsertSchema.safeParse({
    studentId: baseId,
    progressUnit: "hizb",
    hifzStartRub: 12,
    hifzEndRub: 8,
  });
  assert.equal(badHizbOrder.success, false);

  // Reject hizb end > start without portionFrom/portionTo
  const missingPortion = hifzRecordUpsertSchema.safeParse({
    studentId: baseId,
    progressUnit: "hizb",
    hifzStartRub: 8,
    hifzEndRub: 12,
    portionFrom: "",
    portionTo: "",
  });
  assert.equal(missingPortion.success, false);

  // Accept hizb end > start WITH portionFrom & portionTo
  const goodHizb = hifzRecordUpsertSchema.safeParse({
    studentId: baseId,
    progressUnit: "hizb",
    hifzStartRub: 8,
    hifzEndRub: 12,
    termTargetRub: 4,
    nextTermTargetRub: 6,
    portionFrom: "An-Naba 78:1",
    portionTo: "Abasa 80:42",
    retention: "EXCELLENT",
  });
  assert.equal(goodHizb.success, true);

  // Reject surah end < start
  const badSurahOrder = hifzRecordUpsertSchema.safeParse({
    studentId: baseId,
    progressUnit: "surah",
    surahStartCount: 10,
    surahEndCount: 8,
  });
  assert.equal(badSurahOrder.success, false);

  // Accept surah end === start without portion text
  const flatSurah = hifzRecordUpsertSchema.safeParse({
    studentId: baseId,
    progressUnit: "surah",
    surahStartCount: 10,
    surahEndCount: 10,
  });
  assert.equal(flatSurah.success, true);
});

// 3. Defaulting from previous term & unit switching without auto-conversion
test("resolveHifzOpeningDefaults carries previous unit & end balance; unit switch does not auto-convert", () => {
  const prevTermHizb: HifzTermRecordView = {
    progressUnit: "hizb",
    hifzStartRub: 4,
    hifzEndRub: 10,
    termTargetRub: 6,
    nextTermTargetRub: 8,
    surahStartCount: null,
    surahEndCount: null,
    termTargetSurah: null,
    nextTermTargetSurah: null,
    portionFrom: "An-Naba 78:1",
    portionTo: "At-Takwir 81:29",
    revisionFrom: "Juz 30",
    revisionTo: "Juz 30",
    retention: "V.GOOD",
    murojaConsistency: "GOOD",
    fluency: "EXCELLENT",
    adab: "EXCELLENT",
    hifzRemark: "Consistent effort",
    resumptionTestResult: null,
    resumptionTestRating: null,
    submittedAt: "2026-12-18T10:00:00Z",
  };

  // Same unit carried forward
  const defaults = resolveHifzOpeningDefaults(prevTermHizb);
  assert.equal(defaults.progressUnit, "hizb");
  assert.equal(defaults.hifzStartRub, 10);
  assert.equal(defaults.termTargetRub, 8);
  assert.equal(defaults.surahStartCount, null);

  // Previous term record remains untouched if student switches to Surah in the new term
  const switchedNewTerm: HifzTermRecordView = {
    ...prevTermHizb,
    progressUnit: "surah",
    hifzStartRub: null,
    hifzEndRub: null,
    surahStartCount: 12,
    surahEndCount: 18,
    termTargetSurah: 6,
    nextTermTargetSurah: 8,
    portionFrom: "Al-Fajr",
    portionTo: "Al-Bayyinah",
  };
  const oldDisplay = formatHifzRecordDisplay(prevTermHizb);
  const newDisplay = formatHifzRecordDisplay(switchedNewTerm);
  assert.equal(oldDisplay.progressUnit, "hizb");
  assert.equal(oldDisplay.thisTermLabel, "1 Hizb 2 Quarters");
  assert.equal(newDisplay.progressUnit, "surah");
  assert.equal(newDisplay.startLabel, "12 Surahs");
  assert.equal(newDisplay.endLabel, "18 Surahs");
  assert.equal(newDisplay.thisTermLabel, "6 Surahs");
});

// 4. Mixed Hizb + Surah Circle: report cards + 2-page planner HTML
test("Mixed Hizb + Surah Circle produces accurate per-student report cards and 2-page planner", () => {
  const hizbStudentRec: HifzTermRecordView = {
    progressUnit: "hizb",
    hifzStartRub: 8,
    hifzEndRub: 14,
    termTargetRub: 6,
    nextTermTargetRub: 8,
    surahStartCount: null,
    surahEndCount: null,
    termTargetSurah: null,
    nextTermTargetSurah: null,
    portionFrom: "An-Naba 78:1",
    portionTo: "Al-Mutaffifin 83:36",
    revisionFrom: "Juz 30",
    revisionTo: "Juz 29",
    retention: "EXCELLENT",
    murojaConsistency: "V.GOOD",
    fluency: "EXCELLENT",
    adab: "EXCELLENT",
    hifzRemark: "Strong retention",
    resumptionTestResult: null,
    resumptionTestRating: null,
    submittedAt: "2026-12-18T10:00:00Z",
  };

  const surahStudentRec: HifzTermRecordView = {
    progressUnit: "surah",
    hifzStartRub: null,
    hifzEndRub: null,
    termTargetRub: null,
    nextTermTargetRub: null,
    surahStartCount: 10,
    surahEndCount: 17,
    termTargetSurah: 6,
    nextTermTargetSurah: 8,
    portionFrom: "Al-Fil",
    portionTo: "Al-Qadr",
    revisionFrom: "An-Nas",
    revisionTo: "Al-Qadr",
    retention: "V.GOOD",
    murojaConsistency: "GOOD",
    fluency: "V.GOOD",
    adab: "EXCELLENT",
    hifzRemark: "Good Tajweed",
    resumptionTestResult: null,
    resumptionTestRating: null,
    submittedAt: "2026-12-18T10:00:00Z",
  };

  const calc = computeClassReportCards(
    {
      classId: "cls-dq-1",
      className: "الحلقة الأولى (Circle 1)",
      academicSection: "daarul_quran",
      termId: "term-1",
      termName: "first",
      sessionLabel: "2026/2027",
      nextTermBegins: "2027-01-10",
    },
    [
      {
        studentId: "stu-1",
        admissionNumber: "ALM/2026/0101",
        fullName: "Ahmad Musa",
        formTeacherRemark: "Keep it up",
        adminComment: "Commendable",
        attendancePresent: 60,
        attendanceTotalDays: 62,
        hifzRecord: hizbStudentRec,
        subjects: [
          {
            sectionSubjectId: "ss-1",
            subjectCode: "DQ-QUR",
            subjectAbbreviation: "QUR",
            subjectName: "Glorious Qur'an",
            subjectNameAr: "القرآن الكريم",
            ca1: 18,
            ca2: 19,
            exam: 55,
            total: 92,
            remark: "EXCELLENT",
            isActiveEnrollment: true,
          },
        ],
      },
      {
        studentId: "stu-2",
        admissionNumber: "ALM/2026/0102",
        fullName: "Fatimah Bello",
        formTeacherRemark: "Well done",
        adminComment: "Encouraging",
        attendancePresent: 59,
        attendanceTotalDays: 62,
        hifzRecord: surahStudentRec,
        subjects: [
          {
            sectionSubjectId: "ss-1",
            subjectCode: "DQ-QUR",
            subjectAbbreviation: "QUR",
            subjectName: "Glorious Qur'an",
            subjectNameAr: "القرآن الكريم",
            ca1: 17,
            ca2: 18,
            exam: 52,
            total: 87,
            remark: "EXCELLENT",
            isActiveEnrollment: true,
          },
        ],
      },
    ]
  );

  const ahmad = calc.students.find((s) => s.studentId === "stu-1")!;
  const fatimah = calc.students.find((s) => s.studentId === "stu-2")!;

  const ahmadHtml = generateReportCardHtml({
    classInfo: calc,
    student: ahmad,
    schoolIdentity: DEFAULT_SCHOOL_IDENTITY,
  });
  const fatimahHtml = generateReportCardHtml({
    classInfo: calc,
    student: fatimah,
    schoolIdentity: DEFAULT_SCHOOL_IDENTITY,
  });

  assert.ok(ahmadHtml.includes("QUR'AN MEMORIZATION REPORT"));
  assert.ok(ahmadHtml.includes("تقرير الحفظ"));
  assert.ok(ahmadHtml.includes("Previously Memorized"));
  assert.ok(ahmadHtml.includes("Memorized This Term"));
  assert.ok(ahmadHtml.includes("Total Memorization"));
  assert.equal(ahmadHtml.includes("Memorized at Start of Term"), false);
  assert.equal(ahmadHtml.includes("Memorized at End of Term"), false);
  assert.equal(ahmadHtml.includes("Quarter"), false);
  assert.ok(ahmadHtml.includes("3 Hizb"));
  assert.ok(ahmadHtml.includes("1 Hizb"));

  assert.ok(fatimahHtml.includes("10 Surahs"));
  assert.ok(fatimahHtml.includes("17 Surahs"));
  assert.ok(fatimahHtml.includes("7 Surahs"));

  // Combined 2-page Holiday Muroja'ah Planner
  const plannerHtml = generateHolidayMurojaahPlannerHtml({
    circleName: "Circle 1",
    termName: "first",
    sessionLabel: "2026/2027",
    vacationDate: "2026-12-18",
    resumptionDate: "2027-01-10",
    circleTeacherName: "Ustadh Ibrahim",
    schoolIdentity: DEFAULT_SCHOOL_IDENTITY,
    students: [
      {
        studentId: "stu-1",
        fullName: "Ahmad Musa",
        admissionNumber: "ALM/2026/0101",
        hifzRecord: hizbStudentRec,
      },
      {
        studentId: "stu-2",
        fullName: "Fatimah Bello",
        admissionNumber: "ALM/2026/0102",
        hifzRecord: surahStudentRec,
      },
    ],
  });

  const pageMatches = plannerHtml.match(/class="planner-page/g) ?? [];
  assert.equal(pageMatches.length, 2, "Planner should render 1 page per student");
  assert.ok(plannerHtml.includes("خطة ومتابعة المراجعة في العطلة"));
  assert.ok(plannerHtml.includes(DEFAULT_SCHOOL_IDENTITY.schoolNameAr));
  assert.ok(plannerHtml.includes("1 Hizb 2 Quarters"));
  assert.ok(plannerHtml.includes("7 Surahs"));
  assert.ok(plannerHtml.includes("18 Dec 2026"));
  assert.ok(plannerHtml.includes("10 Jan 2027"));
});

// 5. Missing-fields warning for Daarul-Qur'an only (non-blocking)
test("getMissingReportFields warns when Hifz record is missing on Daarul-Qur'an, unaffected for Primary", () => {
  const dqCalc = computeClassReportCards(
    {
      classId: "cls-dq",
      className: "Circle 2",
      academicSection: "daarul_quran",
      termId: "t1",
      termName: "first",
      sessionLabel: "2026/2027",
      nextTermBegins: "2027-01-10",
    },
    [
      {
        studentId: "s1",
        admissionNumber: "ALM/2026/0103",
        fullName: "Zayd Umar",
        formTeacherRemark: "Good",
        adminComment: "Good",
        attendancePresent: 50,
        attendanceTotalDays: 50,
        hifzRecord: null,
        subjects: [],
      },
    ]
  );

  const dqMissing = getMissingReportFields({
    academicSection: "daarul_quran",
    nextTermBegins: "2027-01-10",
    students: dqCalc.students,
  });
  assert.ok(dqMissing.some((m) => m.key === "hifz_records"));

  const primaryMissing = getMissingReportFields({
    academicSection: "primary",
    nextTermBegins: "2027-01-10",
    students: dqCalc.students,
  });
  assert.equal(primaryMissing.some((m) => m.key === "hifz_records"), false);
});

// 6. Planner calendar calculation for 18 Dec 2026 to 10 Jan 2027 + blank fallback
test("computeHolidayWeeks computes 2026-12-18 to 2027-01-10 into 4 calendar weeks and handles missing dates", () => {
  const res = computeHolidayWeeks("2026-12-18", "2027-01-10");
  assert.equal(res.hasRealDates, true);
  assert.equal(res.totalDays, 23); // Dec 18 through Jan 9 inclusive
  assert.equal(res.weeks.length, 4);
  assert.equal(res.weeks[0].dateRangeLabel, "18 Dec – 24 Dec");
  assert.equal(res.weeks[0].days[0].dayLabel, "Fri 18");
  assert.equal(res.weeks[3].dateRangeLabel, "8 Jan – 9 Jan");
  assert.equal(res.weeks[3].days.length, 2);
  assert.equal(formatShortHumanDate("2026-12-18"), "18 Dec 2026");

  const blank = computeHolidayWeeks(null, null);
  assert.equal(blank.hasRealDates, false);
  assert.equal(blank.weeks.length, 4);
  assert.equal(blank.weeks[0].dateRangeLabel, "");
});

// 7. Planner filenames (no "/" or apostrophes)
test("Planner filenames strip slashes and apostrophes and follow the exact template", () => {
  const stuName = buildHolidayPlannerStudentFilename({
    admissionNumber: "ALM/2026/0042",
    studentName: "Mu'adh Al-Mansur",
    circleName: "Daarul-Qur'an Circle 1",
    termName: "First Term",
    sessionLabel: "2026/2027",
  });
  assert.equal(stuName.includes("/"), false);
  assert.equal(stuName.includes("'"), false);
  assert.ok(stuName.includes("Holiday-Murojaah-Planner"));
  assert.ok(stuName.startsWith("ALM-2026-0042_"));

  const circleName = buildHolidayPlannerCircleFilename({
    circleName: "Daarul-Qur'an Circle 1",
    termName: "First Term",
    sessionLabel: "2026/2027",
  });
  assert.equal(circleName.includes("/"), false);
  assert.equal(circleName.includes("'"), false);
  assert.ok(circleName.includes("Holiday-Murojaah-Planner"));
});

// 8. Migration 025 additive / no-delete / RLS / scores_complete gate contract
test("Migration 025 is additive, no-delete, enforces parent fee restriction and Daarul-Qur'an scores_complete gate", () => {
  const sql = fs.readFileSync(
    path.join(process.cwd(), "supabase", "migrations", "025_daarul_quran_hifz_and_settings.sql"),
    "utf8"
  );
  assert.ok(sql.includes("-- DESTRUCTIVE: NO"));
  assert.equal(/\bDROP\s+TABLE\b/i.test(sql), false);
  assert.equal(/\bTRUNCATE\b/i.test(sql), false);
  assert.ok(sql.includes("REVOKE DELETE ON public.hifz_term_records"));
  assert.ok(sql.includes("prevent_hifz_term_records_delete"));
  assert.ok(sql.includes("NOT public.is_result_restricted(student_id, term_id)"));
  assert.ok(sql.includes("class_hifz_is_complete"));
  assert.ok(sql.includes("<> 'daarul_quran'"));
  assert.ok(sql.includes("CREATE TABLE IF NOT EXISTS public.school_settings"));
});

// 9. Non-hierarchical Circles check (no Circle-number sorting/promotion in Daarul-Qur'an code)
test("Daarul-Qur'an modules never sort or promote classes by Circle number", () => {
  const dqDir = path.join(process.cwd(), "src", "lib", "daarul-quran");
  const files = fs.readdirSync(dqDir).filter((f) => f.endsWith(".ts"));
  for (const f of files) {
    const src = fs.readFileSync(path.join(dqDir, f), "utf8");
    assert.equal(/circle\s*\d\s*->|promote.*circle/i.test(src), false, `Unexpected circle promotion in ${f}`);
  }
});

console.log(`\nAll ${passed} Daarul-Qur'an unit & contract tests passed.`);
