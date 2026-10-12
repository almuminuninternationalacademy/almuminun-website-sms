import {
  sessionSchema,
  classSchema,
  subjectSchema,
  studentOnboardingSchema,
  bulkStudentRowSchema,
} from "../src/lib/admin/schema";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types";
import * as dotenv from "dotenv";

dotenv.config({ path: ".env.local" });

async function runPhase3Tests() {
  console.log("==================================================");
  console.log("       AL-MUMINUN PHASE 3 AUTOMATED TEST SUITE    ");
  console.log("==================================================");

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string) {
    if (condition) {
      console.log(`  ✅ PASS: ${testName}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${testName}`);
      failed++;
    }
  }

  // ----------------------------------------------------
  // TEST GROUP 1: Zod Admin Schemas Validation
  // ----------------------------------------------------
  console.log("\n[Group 1] Admin Zod Schemas Validation:");

  // Session Schema
  const validSession = sessionSchema.safeParse({
    label: "2026/2027",
    makeCurrent: true,
    activeTerm: "first",
  });
  assert(validSession.success, "sessionSchema accepts valid 2026/2027 session format");

  const invalidSession = sessionSchema.safeParse({
    label: "2026-2027", // dash instead of slash
    makeCurrent: false,
    activeTerm: "first",
  });
  assert(!invalidSession.success, "sessionSchema rejects invalid label format without slash");

  // Class Schema
  const validClass = classSchema.safeParse({
    name: "Primary 1A",
    academicSection: "primary",
    sessionId: "123e4567-e89b-12d3-a456-426614174000",
  });
  assert(validClass.success, "classSchema accepts valid class with academic section");

  const invalidClassSection = classSchema.safeParse({
    name: "Primary 1A",
    academicSection: "university", // invalid enum
    sessionId: "123e4567-e89b-12d3-a456-426614174000",
  });
  assert(!invalidClassSection.success, "classSchema rejects invalid academic section");

  // Subject Schema
  const validSubject = subjectSchema.safeParse({
    name: "Islamic Studies",
    abbreviation: "isl",
  });
  assert(validSubject.success && validSubject.data.abbreviation === "ISL", "subjectSchema auto-uppercases abbreviation");

  const longAbbr = subjectSchema.safeParse({
    name: "Islamic Studies",
    abbreviation: "ISLAMICST",
  });
  assert(!longAbbr.success, "subjectSchema rejects abbreviation longer than 6 characters");

  // Student Onboarding Schema
  const validStudent = studentOnboardingSchema.safeParse({
    fullName: "Fatima Umar",
    classId: "123e4567-e89b-12d3-a456-426614174000",
    enrollmentYear: 2024,
  });
  assert(validStudent.success, "studentOnboardingSchema accepts valid student data");

  const invalidYear = studentOnboardingSchema.safeParse({
    fullName: "Fatima Umar",
    classId: "123e4567-e89b-12d3-a456-426614174000",
    enrollmentYear: 1990, // too old
  });
  assert(!invalidYear.success, "studentOnboardingSchema rejects unrealistic admission years");

  // Bulk Student Row Schema
  const validBulk = bulkStudentRowSchema.safeParse({
    fullName: "Bilal Abdullahi",
    className: "Primary 1",
    enrollmentYear: 2026,
  });
  assert(validBulk.success, "bulkStudentRowSchema accepts valid CSV row payload");

  // ----------------------------------------------------
  // TEST GROUP 2: Live Supabase Database Integrations
  // ----------------------------------------------------
  console.log("\n[Group 2] Supabase Database & Business Rules Integration:");

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    console.error("  ❌ Missing Supabase environment variables in .env.local");
    failed++;
  } else {
    const supabase = createClient<Database>(supabaseUrl, supabaseKey);

    // Test 1: Admission Number Generation
    const { data: admNo, error: admErr } = await supabase.rpc("generate_admission_number", {
      p_year: 2026,
    });
    assert(
      !admErr && typeof admNo === "string" && admNo.startsWith("ALM/2026/"),
      `generate_admission_number(2026) produces valid pattern: ${admNo}`
    );

    // Test 2: Historical Year Admission Number
    const { data: histAdmNo, error: histErr } = await supabase.rpc("generate_admission_number", {
      p_year: 2023,
    });
    assert(
      !histErr && typeof histAdmNo === "string" && histAdmNo.startsWith("ALM/2023/"),
      `Historical year 2023 preserves historical format: ${histAdmNo}`
    );

    // Test 3: Anonymous isolation
    const { data: anonStudents, error: anonErr } = await supabase
      .from("students")
      .select("*");
    assert(
      !anonErr && (anonStudents?.length ?? 0) === 0,
      "Anonymous clients cannot read student admissions (RLS enforced)"
    );
  }

  console.log("\n--------------------------------------------------");
  console.log(`Results: ${passed} Passed, ${failed} Failed`);
  console.log("--------------------------------------------------");

  if (failed > 0) {
    process.exit(1);
  }
}

runPhase3Tests().catch((err) => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
