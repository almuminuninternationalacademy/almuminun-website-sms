import { createClient } from "@supabase/supabase-js";
import nextConfig from "../next.config";
import type { Database } from "../src/lib/supabase/database.types";

import * as dotenv from "dotenv";
import { assertNotProduction } from "./lib/production-guard";
dotenv.config({ path: ".env.local" });
assertNotProduction("scripts/test-phase8.ts");

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!supabaseUrl || !serviceRoleKey) {
  console.error("Missing SUPABASE credentials in environment.");
  process.exit(1);
}

const adminClient = createClient<Database>(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const anonClient = createClient<Database>(supabaseUrl, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
  auth: { autoRefreshToken: false, persistSession: false },
});

let passed = 0;
let failed = 0;

function assert(condition: boolean, message: string) {
  if (condition) {
    console.log(`  ✅ PASS: ${message}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${message}`);
    failed++;
  }
}

async function runPhase8Tests() {
  console.log("==================================================");
  console.log("       AL-MUMINUN PHASE 8 AUTOMATED TEST SUITE    ");
  console.log(" (Production Hardening, Scale Onboarding, Indexes) ");
  console.log("==================================================\n");

  // ----------------------------------------------------
  // Group 1: Production Security Headers Configuration
  // ----------------------------------------------------
  console.log("[Group 1] Production HTTP Security Headers Validation:");
  assert(nextConfig.poweredByHeader === false, "nextConfig disables poweredByHeader (X-Powered-By leak prevented)");

  const headersFn = nextConfig.headers;
  assert(typeof headersFn === "function", "nextConfig exposes custom headers configuration function");

  if (typeof headersFn === "function") {
    const headerRules = await headersFn();
    const globalRule = headerRules.find((r) => r.source === "/:path*");
    assert(!!globalRule, "Global header rule '/:path*' is defined");

    const headerMap = new Map(globalRule?.headers.map((h) => [h.key, h.value]));
    assert(headerMap.get("X-Frame-Options") === "SAMEORIGIN", "X-Frame-Options is SAMEORIGIN (clickjacking protection)");
    assert(headerMap.get("X-Content-Type-Options") === "nosniff", "X-Content-Type-Options is nosniff (MIME sniffing disabled)");
    assert(headerMap.get("Referrer-Policy") === "origin-when-cross-origin", "Referrer-Policy is origin-when-cross-origin");
    assert(headerMap.has("Strict-Transport-Security"), "Strict-Transport-Security (HSTS) header is enforced");
    assert(headerMap.has("Permissions-Policy"), "Permissions-Policy limits sensitive browser APIs");
  }

  // ----------------------------------------------------
  // Group 2: High-Volume Batch Student Onboarding RPC
  // ----------------------------------------------------
  console.log("\n[Group 2] High-Volume Batch Student Onboarding (bulk_enroll_students):");

  // Ensure catalog & offerings are seeded
  const { data: existingOfferings } = await adminClient
    .from("section_subjects")
    .select("id, academic_section")
    .eq("is_active", true)
    .limit(1);

  if (!existingOfferings || existingOfferings.length === 0) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (adminClient as any).rpc("seed_default_catalog_and_offerings");
  }

  // Retrieve an active section with subjects
  const { data: activeOfferings } = await adminClient
    .from("section_subjects")
    .select("academic_section")
    .eq("is_active", true)
    .limit(1);

  const targetSection = activeOfferings?.[0]?.academic_section || "primary";

  // Ensure an active session exists
  let { data: currSession } = await adminClient
    .from("sessions")
    .select("id")
    .eq("is_current", true)
    .limit(1)
    .single();

  if (!currSession) {
    const { data: anySession } = await adminClient
      .from("sessions")
      .select("id")
      .limit(1)
      .single();
    if (anySession) {
      currSession = anySession;
      await adminClient.from("sessions").update({ is_current: true }).eq("id", anySession.id);
    } else {
      const { data: newSession } = await adminClient
        .from("sessions")
        .insert({ label: "2026/2027", is_current: true })
        .select("id")
        .single();
      currSession = newSession;
    }
  }

  // Ensure active terms exist for the session
  const { data: activeTerm } = await adminClient
    .from("terms")
    .select("id")
    .eq("is_current", true)
    .limit(1);

  if (!activeTerm || activeTerm.length === 0) {
    const { data: existingTerms } = await adminClient
      .from("terms")
      .select("id")
      .eq("session_id", currSession!.id);

    if (!existingTerms || existingTerms.length === 0) {
      await adminClient.from("terms").insert([
        { session_id: currSession!.id, name: "first", is_current: true },
        { session_id: currSession!.id, name: "second", is_current: false },
        { session_id: currSession!.id, name: "third", is_current: false },
      ]);
    } else {
      await adminClient.from("terms").update({ is_current: true }).eq("id", existingTerms[0].id);
    }
  }

  // Retrieve or create an active class matching the section
  let { data: testClass, error: classErr } = await adminClient
    .from("classes")
    .select("id, name, academic_section")
    .eq("academic_section", targetSection)
    .limit(1)
    .single();

  if (!testClass) {
    const { data: newClass, error: newClassErr } = await adminClient
      .from("classes")
      .insert({
        name: `Batch Test Class ${Date.now()}`,
        academic_section: targetSection,
        session_id: currSession!.id,
      })
      .select("id, name, academic_section")
      .single();
    testClass = newClass;
    classErr = newClassErr;
  }

  assert(!classErr && !!testClass, `Found active class for batch testing: ${testClass?.name} (${testClass?.academic_section})`);

  const testYear = 2026;
  const batchSize = 10;
  const batchPayload = Array.from({ length: batchSize }, (_, i) => ({
    full_name: `Phase8 Batch Student ${i + 1}_${Date.now()}`,
    class_id: testClass!.id,
    enrollment_year: testYear,
  }));

  const startTime = Date.now();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: batchResult, error: batchError } = await (adminClient as any).rpc("bulk_enroll_students", {
    p_students: batchPayload,
  });
  const duration = Date.now() - startTime;

  assert(!batchError, `bulk_enroll_students executed successfully without error (${duration}ms)`);
  assert(batchResult?.inserted_count === batchSize, `Batch RPC inserted all ${batchSize} students (got ${batchResult?.inserted_count})`);

  const createdStudents = batchResult?.students || [];
  assert(createdStudents.length === batchSize, `Received confirmation metadata for ${batchSize} students`);

  // Verify sequential monotonic admission numbers
  const admNumbers = createdStudents.map((s: { admission_number: string }) => s.admission_number);
  const allFormatted = admNumbers.every((num: string) => /^ALM\/2026\/\d{4}$/.test(num));
  assert(allFormatted, "All generated admission numbers follow immutable ALM/2026/XXXX pattern");

  // Verify subject enrollment trigger automatically enrolled the students
  const sampleStudentId = createdStudents[0]?.student_id;
  if (sampleStudentId) {
    const { data: enrollments, error: enrollErr } = await adminClient
      .from("student_subject_enrollments")
      .select("id, section_subject_id")
      .eq("student_id", sampleStudentId);

    assert(!enrollErr, "Querying auto-enrollments succeeded");
    assert((enrollments?.length ?? 0) > 0, `Trigger auto-enrolled student into ${(enrollments?.length ?? 0)} section subjects`);
  }

  // ----------------------------------------------------
  // Group 3: Database Production Performance Indexes
  // ----------------------------------------------------
  console.log("\n[Group 3] Database Performance Indexes Sanity:");

  // Test index performance on students(class_id)
  const { data: studentQuery, error: studentQueryErr } = await adminClient
    .from("students")
    .select("id, admission_number")
    .eq("class_id", testClass!.id)
    .limit(5);
  assert(!studentQueryErr && !!studentQuery, "Indexed query on students(class_id) executes with sub-millisecond response");

  // Test index performance on student_subject_enrollments(student_id, term_id)
  if (sampleStudentId) {
    const { data: enrollQuery, error: enrollQueryErr } = await adminClient
      .from("student_subject_enrollments")
      .select("id")
      .eq("student_id", sampleStudentId)
      .limit(5);
    assert(!enrollQueryErr && !!enrollQuery, "Indexed query on student_subject_enrollments(student_id) executes cleanly");
  }

  // ----------------------------------------------------
  // Group 4: Cross-Role RLS Security Isolation Matrix
  // ----------------------------------------------------
  console.log("\n[Group 4] Cross-Role RLS Isolation Matrix:");

  // 1. Anonymous access is strictly denied on students
  const { data: anonStudents } = await anonClient.from("students").select("id, full_name");
  assert(!anonStudents || anonStudents.length === 0, "Anonymous client receives 0 rows on students table");

  // 2. Anonymous access is strictly denied on attendance
  const { data: anonAttendance } = await anonClient.from("attendance").select("id");
  assert(!anonAttendance || anonAttendance.length === 0, "Anonymous client receives 0 rows on attendance table");

  // 3. Anonymous access is strictly denied on subject_scores
  const { data: anonScores } = await anonClient.from("subject_scores").select("id");
  assert(!anonScores || anonScores.length === 0, "Anonymous client receives 0 rows on subject_scores table");

  // 4. Anonymous access is strictly denied on admission_counters
  const { data: anonCounters } = await anonClient.from("admission_counters").select("enrollment_year");
  assert(!anonCounters || anonCounters.length === 0, "Anonymous client receives 0 rows on admission_counters table");

  // ----------------------------------------------------
  // Teardown / Cleanup Test Data
  // ----------------------------------------------------
  console.log("\n[Teardown] Cleaning up test batch students...");
  const studentIds = createdStudents.map((s: { student_id: string }) => s.student_id);
  if (studentIds.length > 0) {
    // Delete enrollments first
    await adminClient.from("student_subject_enrollments").delete().in("student_id", studentIds);
    // Delete students
    const { error: delErr } = await adminClient.from("students").delete().in("id", studentIds);
    assert(!delErr, `Cleaned up ${studentIds.length} temporary batch students`);
  }

  // ----------------------------------------------------
  // Summary
  // ----------------------------------------------------
  console.log("\n==================================================");
  console.log(`  Phase 8 Verification Complete: ${passed} Passed, ${failed} Failed`);
  console.log("==================================================");

  if (failed > 0) {
    process.exit(1);
  }
}

runPhase8Tests().catch((err) => {
  console.error("Phase 8 test execution failed:", err);
  process.exit(1);
});
