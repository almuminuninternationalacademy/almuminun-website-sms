import * as fs from "fs";
import * as path from "path";
import {
  sessionSchema,
  classSchema,
  subjectSchema,
  studentOnboardingSchema,
  bulkStudentRowSchema,
} from "../src/lib/admin/schema";
import { OFFICIAL_SUBJECT_ARABIC } from "../src/lib/reports/engine";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types";
import * as dotenv from "dotenv";
import { assertNotProduction } from "./lib/production-guard";

dotenv.config({ path: ".env.local" });
assertNotProduction("scripts/test-phase3.ts");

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
  // TEST GROUP 1b: Section Subject Catalog Parity (Primary / JSS / SSS)
  // ----------------------------------------------------
  console.log("\n[Group 1b] Section Subject Catalog Parity (Migration 012):");

  const migration012Path = path.join(
    process.cwd(),
    "supabase",
    "migrations",
    "012_fix_jss_and_sss_subject_catalog.sql"
  );
  const sql012 = fs.readFileSync(migration012Path, "utf8");

  const masterBlock = sql012.match(/SELECT \* FROM \(VALUES([\s\S]*?)\) AS t\(name, abbreviation\)/);
  const subjectEntries = [...(masterBlock?.[1] ?? "").matchAll(/\('([^']+(?:''[^']*)*)',\s*'([A-Z]+)'\)/g)].map(
    (m) => ({
      name: m[1].replace(/''/g, "'"),
      abbreviation: m[2],
    })
  );
  const uniqueAbbrs = new Set(subjectEntries.map((s) => s.abbreviation));
  assert(
    subjectEntries.length === 43 && uniqueAbbrs.size === 43,
    `Migration 012 defines 43 unique master catalog subjects (found ${subjectEntries.length}, unique ${uniqueAbbrs.size})`
  );
  assert(
    subjectEntries.every((s) => subjectSchema.safeParse(s).success),
    "All 43 master catalog subjects satisfy subjectSchema validation"
  );
  assert(
    subjectEntries.some((s) => s.abbreviation === "ULQ" && s.name === "Ulumul Qur'an"),
    "Migration 012 fixes ULQ spelling to Ulumul Qur'an"
  );
  assert(
    subjectEntries.every((s) => Boolean(OFFICIAL_SUBJECT_ARABIC[s.abbreviation])),
    "Every catalog subject abbreviation has an Arabic mapping in OFFICIAL_SUBJECT_ARABIC"
  );

  function extractSectionAbbrs(section: "primary" | "jss" | "sss"): string[] {
    const regex = new RegExp(`'${section}',\\s*ARRAY\\[([\\s\\S]*?)\\]`, "m");
    const match = sql012.match(regex);
    return [...(match?.[1] ?? "").matchAll(/'([A-Z]+)'/g)].map((m) => m[1]);
  }

  const primaryAbbrs = extractSectionAbbrs("primary");
  const jssAbbrs = extractSectionAbbrs("jss");
  const sssAbbrs = extractSectionAbbrs("sss");

  assert(primaryAbbrs.length === 20 && new Set(primaryAbbrs).size === 20, `Primary has 20 unique offerings (got ${primaryAbbrs.length})`);
  assert(jssAbbrs.length === 25 && new Set(jssAbbrs).size === 25, `JSS has 25 unique offerings (got ${jssAbbrs.length})`);
  assert(sssAbbrs.length === 28 && new Set(sssAbbrs).size === 28, `SSS has 28 unique offerings (got ${sssAbbrs.length})`);

  const sssOnly = ["MRP", "BAL", "GOV", "LEN", "ARL", "BIO", "ECO", "PHY", "CHM", "CMR"];
  const jssOnlyNotInSss = ["AZK", "TAB", "BSC", "BTC", "CCA", "SOC", "BUS"];

  assert(
    sssOnly.every((code) => sssAbbrs.includes(code) && !jssAbbrs.includes(code) && !primaryAbbrs.includes(code)),
    "Senior Secondary subjects (PHY, CHM, BIO, ECO, CMR, GOV, LEN, ARL, MRP, BAL) are offered in SSS only and excluded from JSS/Primary"
  );
  assert(
    jssOnlyNotInSss.every((code) => jssAbbrs.includes(code) && !sssAbbrs.includes(code)),
    "JSS subjects not offered in SSS (BSC, BTC, CCA, BUS, SOC, AZK, TAB) are excluded from SSS default offerings"
  );
  assert(
    sssAbbrs.includes("TAF") && sssAbbrs.includes("QIR"),
    "SSS default offerings include both Tafsir (TAF) and Al-Qira'ah (QIR)"
  );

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
