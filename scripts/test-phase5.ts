import {
  getGradeAndRemark,
  toArabicNumerals,
  formatOrdinalRank,
  getArabicSubjectName,
  computeClassReportCards,
  type RawStudentInput,
} from "../src/lib/reports/engine";
import {
  publishTermSchema,
  unpublishTermSchema,
} from "../src/lib/reports/schema";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types";
import * as dotenv from "dotenv";
import { assertNotProduction } from "./lib/production-guard";

dotenv.config({ path: ".env.local" });
assertNotProduction("scripts/test-phase5.ts");

async function runPhase5Tests() {
  console.log("==================================================");
  console.log("       AL-MUMINUN PHASE 5 AUTOMATED TEST SUITE    ");
  console.log("==================================================");

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string, detail?: string) {
    if (condition) {
      console.log(`  ✅ PASS: ${testName}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${testName}${detail ? ` -> ${detail}` : ""}`);
      failed++;
    }
  }

  // ----------------------------------------------------
  // TEST GROUP 1: Nigerian Standard Grading Scale Engine
  // ----------------------------------------------------
  console.log("\n[Group 1] Nigerian Standard Grading Scale Engine:");

  const grade100 = getGradeAndRemark(100);
  assert(
    grade100.grade === "A" && grade100.remark === "EXCELLENT" && grade100.remarkArabic === "ممتاز",
    "Score 100 yields Grade A / EXCELLENT / ممتاز"
  );

  const grade70 = getGradeAndRemark(70);
  assert(grade70.grade === "A", "Score 70 (boundary) yields Grade A");

  const grade69_9 = getGradeAndRemark(69.9);
  assert(
    grade69_9.grade === "B" && grade69_9.remark === "V.GOOD" && grade69_9.remarkArabic === "جيد جداً",
    "Score 69.9 yields Grade B / V.GOOD / جيد جداً"
  );

  const grade60 = getGradeAndRemark(60);
  assert(grade60.grade === "B", "Score 60 (boundary) yields Grade B");

  const grade55 = getGradeAndRemark(55);
  assert(
    grade55.grade === "C" && grade55.remark === "GOOD" && grade55.remarkArabic === "جيد",
    "Score 55 yields Grade C / GOOD / جيد"
  );

  const grade47 = getGradeAndRemark(47);
  assert(
    grade47.grade === "D" && grade47.remark === "FAIR" && grade47.remarkArabic === "مقبول",
    "Score 47 yields Grade D / FAIR / مقبول"
  );

  const grade42 = getGradeAndRemark(42);
  assert(
    grade42.grade === "E" && grade42.remarkArabic === "ضعيف",
    "Score 42 yields Grade E / ضعيف"
  );

  const grade35 = getGradeAndRemark(35);
  assert(
    grade35.grade === "F" && grade35.remarkArabic === "راسب",
    "Score 35 yields Grade F / راسب"
  );

  // ----------------------------------------------------
  // TEST GROUP 2: Arabic Translation & Numeral Conversion
  // ----------------------------------------------------
  console.log("\n[Group 2] Arabic Numerals & Official Translations:");

  const arabicNum100 = toArabicNumerals(100);
  assert(arabicNum100 === "\u0661\u0660\u0660", `100 converted to Arabic digits: expected '١٠٠', got '${arabicNum100}'`);

  const arabicNum2026 = toArabicNumerals("2026/2027");
  assert(arabicNum2026 === "\u0662\u0660\u0662\u0666/\u0662\u0660\u0662\u0667", `Session label converted: expected '٢٠٢٦/٢٠٢٧', got '${arabicNum2026}'`);

  const quranAr = getArabicSubjectName("PRIMARY-QUR");
  assert(quranAr === "القرآن والتجويد", `PRIMARY-QUR resolved to 'القرآن والتجويد' (got '${quranAr}')`);

  const mathAr = getArabicSubjectName("MTH");
  assert(mathAr === "الرياضيات", `MTH resolved to 'الرياضيات' (got '${mathAr}')`);

  const tafsirAr = getArabicSubjectName("SEC-TAF");
  assert(tafsirAr === "التفسير", `SEC-TAF resolved to 'التفسير' (got '${tafsirAr}')`);

  const sssExpectedArabic: Array<[string, string]> = [
    ["SSS-MRP", "الصرف"],
    ["SSS-BAL", "البلاغة"],
    ["SSS-GOV", "علم السياسة"],
    ["SSS-LEN", "الأدب الغربي"],
    ["SSS-ARL", "الأدب العربي"],
    ["SSS-BIO", "علم الأحياء"],
    ["SSS-ECO", "علم الإقتصاد"],
    ["SSS-COM", "علم الكمبيوتر"],
    ["SSS-PHY", "الفيزياء"],
    ["SSS-CHM", "كيمياء"],
    ["SSS-CMR", "علم التجارة"],
    ["SSS-QIR", "القراءة"],
    ["SSS-TAF", "التفسير"],
    ["JSS-BSC", "العلوم الأساسية"],
    ["JSS-BTC", "التكنولوجيا الأساسية"],
    ["JSS-CCA", "الفنون الإبداعية والثقافية"],
    ["JSS-BUS", "علم التجارة"],
    ["JSS-ULQ", "علوم القرآن"],
  ];

  for (const [code, expectedAr] of sssExpectedArabic) {
    const resolved = getArabicSubjectName(code);
    assert(resolved === expectedAr, `${code} resolved to '${expectedAr}' (got '${resolved}')`);
  }

  assert(formatOrdinalRank(1) === "1st", "Rank 1 formats to 1st");
  assert(formatOrdinalRank(2) === "2nd", "Rank 2 formats to 2nd");
  assert(formatOrdinalRank(3) === "3rd", "Rank 3 formats to 3rd");
  assert(formatOrdinalRank(4) === "4th", "Rank 4 formats to 4th");
  assert(formatOrdinalRank(11) === "11th", "Rank 11 formats to 11th");
  assert(formatOrdinalRank(21) === "21st", "Rank 21 formats to 21st");

  // ----------------------------------------------------
  // TEST GROUP 3: Dynamic Obtainable Marks & Percentage-Based Ranking
  // ----------------------------------------------------
  console.log("\n[Group 3] Dynamic Obtainable Marks & Percentage Ranking:");

  const testStudents: RawStudentInput[] = [
    {
      studentId: "student-a",
      admissionNumber: "ALM/2026/0001",
      fullName: "Student A (5 Subjects)",
      formTeacherRemark: "Good effort",
      adminComment: "Satisfactory",
      attendancePresent: 60,
      attendanceTotalDays: 60,
      subjects: [
        {
          sectionSubjectId: "sub-1",
          subjectCode: "PRIMARY-MTH",
          subjectAbbreviation: "MTH",
          subjectName: "Mathematics",
          ca1: 15,
          ca2: 15,
          exam: 40,
          total: 70,
          remark: null,
          isActiveEnrollment: true,
        },
        {
          sectionSubjectId: "sub-2",
          subjectCode: "PRIMARY-ENG",
          subjectAbbreviation: "ENG",
          subjectName: "English Language",
          ca1: 15,
          ca2: 15,
          exam: 40,
          total: 70,
          remark: null,
          isActiveEnrollment: true,
        },
        {
          sectionSubjectId: "sub-3",
          subjectCode: "PRIMARY-ISL",
          subjectAbbreviation: "ISL",
          subjectName: "Islamic Studies",
          ca1: 15,
          ca2: 15,
          exam: 40,
          total: 70,
          remark: null,
          isActiveEnrollment: true,
        },
        {
          sectionSubjectId: "sub-4",
          subjectCode: "PRIMARY-ARB",
          subjectAbbreviation: "ARB",
          subjectName: "Arabic",
          ca1: 15,
          ca2: 15,
          exam: 40,
          total: 70,
          remark: null,
          isActiveEnrollment: true,
        },
        {
          sectionSubjectId: "sub-5",
          subjectCode: "PRIMARY-QUR",
          subjectAbbreviation: "QUR",
          subjectName: "Quran",
          ca1: 15,
          ca2: 15,
          exam: 40,
          total: 70,
          remark: null,
          isActiveEnrollment: true,
        },
      ],
    },
    {
      studentId: "student-b",
      admissionNumber: "ALM/2026/0002",
      fullName: "Student B (4 Subjects)",
      formTeacherRemark: "Brilliant",
      adminComment: "Excellent",
      attendancePresent: 58,
      attendanceTotalDays: 60,
      subjects: [
        {
          sectionSubjectId: "sub-1",
          subjectCode: "PRIMARY-MTH",
          subjectAbbreviation: "MTH",
          subjectName: "Mathematics",
          ca1: 20,
          ca2: 20,
          exam: 40,
          total: 80,
          remark: null,
          isActiveEnrollment: true,
        },
        {
          sectionSubjectId: "sub-2",
          subjectCode: "PRIMARY-ENG",
          subjectAbbreviation: "ENG",
          subjectName: "English Language",
          ca1: 20,
          ca2: 20,
          exam: 40,
          total: 80,
          remark: null,
          isActiveEnrollment: true,
        },
        {
          sectionSubjectId: "sub-3",
          subjectCode: "PRIMARY-ISL",
          subjectAbbreviation: "ISL",
          subjectName: "Islamic Studies",
          ca1: 20,
          ca2: 20,
          exam: 40,
          total: 80,
          remark: null,
          isActiveEnrollment: true,
        },
        {
          sectionSubjectId: "sub-4",
          subjectCode: "PRIMARY-ARB",
          subjectAbbreviation: "ARB",
          subjectName: "Arabic",
          ca1: 20,
          ca2: 20,
          exam: 40,
          total: 80,
          remark: null,
          isActiveEnrollment: true,
        },
        {
          // Dropped subject (isActiveEnrollment = false)
          sectionSubjectId: "sub-5",
          subjectCode: "PRIMARY-QUR",
          subjectAbbreviation: "QUR",
          subjectName: "Quran",
          ca1: null,
          ca2: null,
          exam: null,
          total: null,
          remark: null,
          isActiveEnrollment: false,
        },
      ],
    },
    {
      studentId: "student-c",
      admissionNumber: "ALM/2026/0003",
      fullName: "Student C (Tied with Student B)",
      formTeacherRemark: "Brilliant",
      adminComment: "Excellent",
      attendancePresent: 59,
      attendanceTotalDays: 60,
      subjects: [
        {
          sectionSubjectId: "sub-1",
          subjectCode: "PRIMARY-MTH",
          subjectAbbreviation: "MTH",
          subjectName: "Mathematics",
          ca1: 20,
          ca2: 20,
          exam: 40,
          total: 80,
          remark: null,
          isActiveEnrollment: true,
        },
      ],
    },
  ];

  const classCalc = computeClassReportCards(
    {
      classId: "class-1",
      className: "Primary 1",
      academicSection: "primary",
      termId: "term-1",
      termName: "first",
      sessionLabel: "2026/2027",
      nextTermBegins: "2027-01-11",
    },
    testStudents
  );

  const calcA = classCalc.students.find((s) => s.studentId === "student-a")!;
  const calcB = classCalc.students.find((s) => s.studentId === "student-b")!;
  const calcC = classCalc.students.find((s) => s.studentId === "student-c")!;

  assert(calcA.totalObtainable === 500, `Student A dynamic obtainable is 500 (got ${calcA.totalObtainable})`);
  assert(calcB.totalObtainable === 400, `Student B dynamic obtainable is 400 (got ${calcB.totalObtainable})`);
  assert(calcC.totalObtainable === 100, `Student C dynamic obtainable is 100 (got ${calcC.totalObtainable})`);

  assert(calcA.percentage === 70.0, `Student A percentage is 70% (got ${calcA.percentage})`);
  assert(calcB.percentage === 80.0, `Student B percentage is 80% (got ${calcB.percentage})`);
  assert(calcC.percentage === 80.0, `Student C percentage is 80% (got ${calcC.percentage})`);

  assert(calcB.rank === 1, `Student B (80%) ranked 1st despite lower raw total than Student A (got ${calcB.positionOrdinal})`);
  assert(calcC.rank === 1, `Student C (80%) tied at 1st place with Student B (got ${calcC.positionOrdinal})`);
  assert(calcA.rank === 3, `Student A (70%) correctly ranked 3rd after two 1st-place students (got ${calcA.positionOrdinal})`);

  // ----------------------------------------------------
  // TEST GROUP 4: Zod Validation Schemas
  // ----------------------------------------------------
  console.log("\n[Group 4] Publishing Zod Schemas Validation:");

  const validPublish = publishTermSchema.safeParse({
    classId: "123e4567-e89b-12d3-a456-426614174000",
    termId: "123e4567-e89b-12d3-a456-426614174099",
    nextTermBegins: "2027-01-11",
  });
  assert(validPublish.success, "publishTermSchema accepts valid classId, termId, and nextTermBegins");

  const validPublishNoDate = publishTermSchema.safeParse({
    classId: "123e4567-e89b-12d3-a456-426614174000",
    termId: "123e4567-e89b-12d3-a456-426614174099",
  });
  assert(validPublishNoDate.success, "publishTermSchema accepts omitted resumption date");

  const invalidDateFormat = publishTermSchema.safeParse({
    classId: "123e4567-e89b-12d3-a456-426614174000",
    termId: "123e4567-e89b-12d3-a456-426614174099",
    nextTermBegins: "11/01/2027",
  });
  assert(!invalidDateFormat.success, "publishTermSchema rejects non-ISO date formats");

  const validUnpublish = unpublishTermSchema.safeParse({
    classId: "123e4567-e89b-12d3-a456-426614174000",
    termId: "123e4567-e89b-12d3-a456-426614174099",
  });
  assert(validUnpublish.success, "unpublishTermSchema accepts valid UUIDs");

  // ----------------------------------------------------
  // TEST GROUP 5: Database RPC Functions & Publishing Gate
  // ----------------------------------------------------
  console.log("\n[Group 5] Database RPC & Publishing Gate Integration:");

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceKey) {
    const adminClient = createClient<Database>(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    let sandboxSessionId: string | null = null;
    let sandboxTermId: string | null = null;
    let sandboxClassId: string | null = null;

    try {
      const timestamp = Date.now();

      // Create test sandbox session & term
      const { data: sessionData, error: sessionErr } = await adminClient
        .from("sessions")
        .insert({ label: `TEST-P5-${timestamp}`, is_current: false })
        .select()
        .single();
      if (sessionErr) throw sessionErr;
      sandboxSessionId = sessionData.id;

      const { data: termData, error: termErr } = await adminClient
        .from("terms")
        .insert({ session_id: sandboxSessionId, name: "first", is_current: false })
        .select()
        .single();
      if (termErr) throw termErr;
      sandboxTermId = termData.id;

      // Create test sandbox class
      const { data: classData, error: classErr } = await adminClient
        .from("classes")
        .insert({
          name: `Class-P5-${timestamp}`,
          academic_section: "primary",
          session_id: sandboxSessionId,
        })
        .select()
        .single();
      if (classErr) throw classErr;
      sandboxClassId = classData.id;

      // Test publish RPC execution
      const testResumptionDate = "2027-01-18";
      const { error: pubError } = await adminClient.rpc("publish_class_term_results", {
        p_class_id: sandboxClassId,
        p_term_id: sandboxTermId,
        p_next_term_begins: testResumptionDate,
      });
      assert(!pubError, `publish_class_term_results RPC executed successfully: ${pubError?.message || "OK"}`);

      // Verify class_term_status has published status and updated next_term_begins
      const { data: cts } = await adminClient
        .from("class_term_status")
        .select("status, next_term_begins")
        .eq("class_id", sandboxClassId)
        .eq("term_id", sandboxTermId)
        .single();

      assert(
        cts?.status === "published",
        `class_term_status status is 'published' (got '${cts?.status}')`
      );
      assert(
        cts?.next_term_begins === testResumptionDate,
        `class_term_status next_term_begins matches provided date '${testResumptionDate}' (got '${cts?.next_term_begins}')`
      );

      // Test unpublish RPC execution
      const { error: unpubError } = await adminClient.rpc("unpublish_class_term_results", {
        p_class_id: sandboxClassId,
        p_term_id: sandboxTermId,
      });
      assert(!unpubError, `unpublish_class_term_results RPC executed successfully: ${unpubError?.message || "OK"}`);

      // Verify status reverted to scores_complete
      const { data: ctsReverted } = await adminClient
        .from("class_term_status")
        .select("status")
        .eq("class_id", sandboxClassId)
        .eq("term_id", sandboxTermId)
        .single();

      assert(
        ctsReverted?.status === "scores_complete",
        `class_term_status reverted to 'scores_complete' (got '${ctsReverted?.status}')`
      );
    } catch (err: unknown) {
      console.error("  ❌ Database test execution failed:", err);
      failed++;
    } finally {
      // Teardown sandbox
      if (sandboxClassId && sandboxTermId) {
        await adminClient
          .from("class_term_status")
          .delete()
          .eq("class_id", sandboxClassId)
          .eq("term_id", sandboxTermId);
      }
      if (sandboxClassId) {
        await adminClient.from("classes").delete().eq("id", sandboxClassId);
      }
      if (sandboxTermId) {
        await adminClient.from("terms").delete().eq("id", sandboxTermId);
      }
      if (sandboxSessionId) {
        await adminClient.from("sessions").delete().eq("id", sandboxSessionId);
      }
    }
  } else {
    console.log("  ⚠️  Skipping DB RPC integration (missing service role key or URL)");
  }

  // ----------------------------------------------------
  // SUMMARY
  // ----------------------------------------------------
  console.log("\n==================================================");
  console.log(`TEST SUMMARY: ${passed} passed, ${failed} failed`);
  console.log("==================================================");

  if (failed > 0) {
    process.exit(1);
  }
}

runPhase5Tests().catch((err) => {
  console.error("Unexpected error in Phase 5 test suite:", err);
  process.exit(1);
});
