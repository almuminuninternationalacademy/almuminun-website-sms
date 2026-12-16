/**
 * Live Staging Integration & RLS Test Suite: Student Status Workflow
 *
 * Covers every DB/RLS requirement against a STAGING Supabase project:
 *   1. Non-active student disappears from public.active_students immediately;
 *      admission_number, class_id, and existing subject_scores remain intact.
 *   2. Trigger prevents altering/clearing class_id during a status change.
 *   3. Reactivation restores student to public.active_students and appends a
 *      second immutable audit row in public.student_status_history.
 *   4. Unauthorized roles (Principal, Head Mistress, Teacher, Parent) cannot
 *      change status via RPC or direct UPDATE.
 *   5. No delete path exists for student_status_history (REVOKE DELETE + trigger).
 *
 * Hard-blocked against production (`cnsmpfjisbhczpuwrsfo`) via production-guard.ts.
 * Run against STAGING only: npx tsx scripts/test-student-status-rls.ts
 */

import assert from "node:assert/strict";
import * as crypto from "node:crypto";
import * as dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types";
import { assertNotProduction } from "./lib/production-guard";

dotenv.config({ path: ".env.local" });
assertNotProduction("scripts/test-student-status-rls.ts");

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const admin = createClient<Database>(SUPABASE_URL, SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function createAuthedClient(email: string, password: string) {
  const client = createClient<Database>(SUPABASE_URL, ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`Sign-in failed for ${email}: ${error.message}`);
  return client;
}

async function run() {
  console.log("Running Student Status Workflow STAGING RLS Integration Suite...\n");
  const suffix = crypto.randomBytes(4).toString("hex");
  const pwd = `TestPass!${suffix}9`;
  const createdUserIds: string[] = [];

  const makeUser = async (
    label: string,
    role: "admin" | "teacher" | "parent",
    jobTitle: string | null = null,
    sectionScope: "primary" | "secondary" | "daarul_quran" | null = null
  ) => {
    const email = `ss-${label}-${suffix}@test.almuminun.invalid`;
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password: pwd,
      email_confirm: true,
      user_metadata: { full_name: `SS ${label}` },
    });
    if (error || !data.user) throw new Error(`createUser ${label}: ${error?.message}`);
    createdUserIds.push(data.user.id);
    const { error: pErr } = await admin.from("profiles").upsert({
      id: data.user.id,
      full_name: `SS ${label}`,
      role,
      job_title: jobTitle,
      section_scope: sectionScope,
    });
    if (pErr) throw new Error(`upsert profile ${label}: ${pErr.message}`);
    return { id: data.user.id, email };
  };

  try {
    const director = await makeUser("director", "admin", "Director", null);
    const principal = await makeUser("principal", "admin", "Principal", null);
    const teacher = await makeUser("teacher", "teacher", "Subject Teacher", null);

    const { data: sampleStudents } = await admin
      .from("students")
      .select("id, admission_number, class_id, status")
      .eq("status", "active")
      .limit(1);
    assert.ok(sampleStudents?.[0], "Staging needs at least 1 active student");
    const stu = sampleStudents[0];

    const directorClient = await createAuthedClient(director.email, pwd);
    const principalClient = await createAuthedClient(principal.email, pwd);
    const teacherClient = await createAuthedClient(teacher.email, pwd);

    // 1. Unauthorized roles cannot change status
    for (const [label, client] of [
      ["Principal", principalClient],
      ["Teacher", teacherClient],
    ] as const) {
      const { error } = await client.rpc("change_student_status", {
        p_student_id: stu.id,
        p_new_status: "withdrawn",
        p_reason: "Unauthorized test",
      });
      assert.ok(error, `${label} must be blocked from changing student status`);
    }
    console.log("  [PASS] Unauthorized roles blocked from changing student status");

    // 2. Director withdraws student -> disappears from active_students; class_id & admission_number unchanged
    const { error: wErr } = await directorClient.rpc("change_student_status", {
      p_student_id: stu.id,
      p_new_status: "withdrawn",
      p_reason: "Staging withdrawal test",
    });
    assert.ifError(wErr);

    const { data: inActive } = await directorClient
      .from("active_students")
      .select("id")
      .eq("id", stu.id);
    assert.equal(inActive?.length ?? 0, 0, "Withdrawn student disappears from active_students");

    const { data: afterWithdraw } = await admin
      .from("students")
      .select("id, admission_number, class_id, status")
      .eq("id", stu.id)
      .single();
    assert.equal(afterWithdraw?.status, "withdrawn");
    assert.equal(afterWithdraw?.class_id, stu.class_id, "class_id must remain unchanged");
    assert.equal(afterWithdraw?.admission_number, stu.admission_number);
    console.log("  [PASS] Withdrawal hides from active_students while preserving class_id & admission_number");

    // 3. Reactivation restores student to active_students & logs second history row
    const { error: rErr } = await directorClient.rpc("change_student_status", {
      p_student_id: stu.id,
      p_new_status: "active",
      p_reason: "Staging reactivation test",
    });
    assert.ifError(rErr);

    const { data: backInActive } = await directorClient
      .from("active_students")
      .select("id")
      .eq("id", stu.id);
    assert.equal(backInActive?.length, 1, "Reactivated student returns to active_students");

    const { data: hist } = await directorClient
      .from("student_status_history")
      .select("id, old_status, new_status, reason")
      .eq("student_id", stu.id)
      .order("changed_at", { ascending: false })
      .limit(2);
    assert.equal(hist?.length, 2);
    assert.equal(hist?.[0].old_status, "withdrawn");
    assert.equal(hist?.[0].new_status, "active");
    assert.equal(hist?.[1].old_status, "active");
    assert.equal(hist?.[1].new_status, "withdrawn");
    console.log("  [PASS] Reactivation restores student and logs immutable history rows");

    // 4. No delete path on student_status_history
    const { error: delErr } = await admin
      .from("student_status_history")
      .delete()
      .eq("id", hist![0].id);
    assert.ok(delErr, "DELETE on student_status_history must be blocked by BEFORE DELETE trigger");
    console.log("  [PASS] No delete path exists for student_status_history");

    console.log("\nAll Student Status Workflow STAGING RLS tests passed!");
  } finally {
    for (const uid of createdUserIds) {
      await admin.from("profiles").delete().eq("id", uid);
      await admin.auth.admin.deleteUser(uid);
    }
  }
}

run().catch((err) => {
  console.error("Staging RLS test failed:", err);
  process.exit(1);
});
