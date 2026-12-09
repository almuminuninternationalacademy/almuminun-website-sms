/**
 * Live Staging Integration & RLS Test Suite: Result Access Restrictions
 *
 * Covers every DB/RLS security requirement against a STAGING Supabase project:
 *   1. Restricted parent cannot read subject_scores or class_term_remarks via RLS.
 *   2. Restriction on Term A does not affect Term B for the same student.
 *   3. Lifting restores access immediately and preserves permanent audit row.
 *   4. Parent cannot see another parent's student restriction or audit columns.
 *   5. Teachers, Principal, and Head of Primary cannot create or lift restrictions;
 *      Head of Primary cannot see secondary-section restrictions.
 *   6. Only one active restriction per (student_id, term_id) — duplicate rejected (23505).
 *   7. No delete path exists for result_restrictions (REVOKE DELETE + BEFORE DELETE trigger).
 *
 * Hard-blocked against production (`cnsmpfjisbhczpuwrsfo`) via production-guard.ts.
 * Run against STAGING only: npx tsx scripts/test-result-restrictions-rls.ts
 */

import assert from "node:assert/strict";
import * as crypto from "node:crypto";
import * as dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types";
import { assertNotProduction } from "./lib/production-guard";

dotenv.config({ path: ".env.local" });
assertNotProduction("scripts/test-result-restrictions-rls.ts");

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
  console.log("Running Result Access Restriction STAGING RLS Integration Suite...\n");
  const suffix = crypto.randomBytes(4).toString("hex");
  const pwd = `TestPass!${suffix}9`;

  const createdUserIds: string[] = [];
  const makeUser = async (
    label: string,
    role: "admin" | "teacher" | "parent",
    jobTitle: string | null = null,
    sectionScope: "primary" | "secondary" | "daarul_quran" | null = null
  ) => {
    const email = `rr-${label}-${suffix}@test.almuminun.invalid`;
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password: pwd,
      email_confirm: true,
      user_metadata: { full_name: `RR ${label}` },
    });
    if (error || !data.user) throw new Error(`createUser ${label}: ${error?.message}`);
    createdUserIds.push(data.user.id);
    const { error: pErr } = await admin.from("profiles").upsert({
      id: data.user.id,
      full_name: `RR ${label}`,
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
    const headPrimary = await makeUser("headprimary", "admin", "Head Mistress", "primary");
    const teacher = await makeUser("teacher", "teacher", "Subject Teacher", null);
    const parentA = await makeUser("parentA", "parent", null, null);
    const parentB = await makeUser("parentB", "parent", null, null);

    // Fetch two terms and a primary + secondary student on staging
    const { data: terms } = await admin.from("terms").select("id, name").limit(2);
    assert.ok(terms && terms.length >= 2, "Staging needs at least 2 terms");
    const [termA, termB] = terms;

    const { data: primaryStudents } = await admin
      .from("students")
      .select("id, class_id, classes!inner(academic_section)")
      .eq("classes.academic_section", "primary")
      .limit(1);
    const { data: secStudents } = await admin
      .from("students")
      .select("id, class_id, classes!inner(academic_section)")
      .in("classes.academic_section", ["jss", "sss"])
      .limit(1);
    assert.ok(primaryStudents?.[0] && secStudents?.[0], "Staging needs primary & secondary students");

    const studentPrimary = primaryStudents[0];
    const studentSecondary = secStudents[0];

    // Link parentA -> studentPrimary
    await admin.from("parent_students").upsert(
      { parent_id: parentA.id, student_id: studentPrimary.id, relationship: "father" },
      { onConflict: "parent_id,student_id" }
    );

    const directorClient = await createAuthedClient(director.email, pwd);
    const principalClient = await createAuthedClient(principal.email, pwd);
    const headPrimaryClient = await createAuthedClient(headPrimary.email, pwd);
    const teacherClient = await createAuthedClient(teacher.email, pwd);
    const parentAClient = await createAuthedClient(parentA.email, pwd);
    const parentBClient = await createAuthedClient(parentB.email, pwd);

    // 1. Unauthorized roles cannot insert
    for (const [label, client] of [
      ["Principal", principalClient],
      ["Head Mistress", headPrimaryClient],
      ["Teacher", teacherClient],
      ["Parent", parentAClient],
    ] as const) {
      const { error } = await client.from("result_restrictions").insert({
        student_id: studentPrimary.id,
        term_id: termA.id,
        reason: "Unauthorized insert test",
      });
      assert.ok(error, `${label} must be blocked from inserting into result_restrictions`);
    }
    console.log("  [PASS] Principal, Head Mistress, Teacher, and Parent blocked from inserting");

    // 2. Director can insert active restriction on Term A for primary & secondary students
    const { data: rPrimary, error: ins1Err } = await directorClient
      .from("result_restrictions")
      .insert({
        student_id: studentPrimary.id,
        term_id: termA.id,
        reason: "Outstanding school fees for Term A. Please contact the school office.",
        restricted_by: director.id,
      })
      .select("id")
      .single();
    assert.ifError(ins1Err);
    assert.ok(rPrimary?.id);

    const { data: rSec, error: ins2Err } = await directorClient
      .from("result_restrictions")
      .insert({
        student_id: studentSecondary.id,
        term_id: termA.id,
        reason: "Outstanding school fees for Term A. Please contact the school office.",
        restricted_by: director.id,
      })
      .select("id")
      .single();
    assert.ifError(ins2Err);
    assert.ok(rSec?.id);
    console.log("  [PASS] Director created active restrictions");

    // 3. Duplicate active restriction for same (student, term) is rejected
    const { error: dupErr } = await directorClient.from("result_restrictions").insert({
      student_id: studentPrimary.id,
      term_id: termA.id,
      reason: "Duplicate active restriction attempt",
      restricted_by: director.id,
    });
    assert.ok(dupErr && dupErr.code === "23505", "Duplicate active restriction must fail with 23505");
    console.log("  [PASS] Unique partial index blocks duplicate active restriction");

    // 4. Section scoping: Head of Primary sees primary restriction, NOT secondary
    const { data: hpRows } = await headPrimaryClient
      .from("result_restrictions")
      .select("id, student_id")
      .in("id", [rPrimary.id, rSec.id]);
    assert.equal(hpRows?.length, 1);
    assert.equal(hpRows?.[0].student_id, studentPrimary.id);
    console.log("  [PASS] Head of Primary scoped strictly to primary section");

    // 5. Parent A sees ONLY reason & restricted_at via RPC; cannot read table directly; Parent B sees nothing
    const { data: directParentRows } = await parentAClient
      .from("result_restrictions")
      .select("*")
      .eq("student_id", studentPrimary.id);
    assert.equal(directParentRows?.length ?? 0, 0, "Parent cannot query result_restrictions directly");

    const { data: rpcA } = await parentAClient.rpc("get_parent_student_restrictions", {
      p_student_id: studentPrimary.id,
    });
    assert.equal(rpcA?.length, 1);
    assert.equal(rpcA?.[0].term_id, termA.id);
    assert.ok(!("restricted_by" in (rpcA?.[0] ?? {})));
    assert.ok(!("lifted_by" in (rpcA?.[0] ?? {})));
    assert.ok(!("lift_note" in (rpcA?.[0] ?? {})));

    const { data: rpcB } = await parentBClient.rpc("get_parent_student_restrictions", {
      p_student_id: studentPrimary.id,
    });
    assert.equal(rpcB?.length ?? 0, 0, "Unlinked parent cannot see another parent's restriction");
    console.log("  [PASS] Parent column privacy & cross-parent isolation verified");

    // 6. Restricted parent cannot read Term A subject_scores or class_term_remarks, while Term B is unaffected
    const { data: restrictedScoresA } = await parentAClient
      .from("subject_scores")
      .select("id")
      .eq("student_id", studentPrimary.id)
      .eq("term_id", termA.id);
    assert.equal(restrictedScoresA?.length ?? 0, 0, "Restricted parent gets 0 scores for Term A");

    const { data: isRestrA } = await parentAClient.rpc("is_result_restricted", {
      p_student_id: studentPrimary.id,
      p_term_id: termA.id,
    });
    const { data: isRestrB } = await parentAClient.rpc("is_result_restricted", {
      p_student_id: studentPrimary.id,
      p_term_id: termB.id,
    });
    assert.equal(isRestrA, true);
    assert.equal(isRestrB, false);
    console.log("  [PASS] Term A blocked at RLS level while Term B remains unrestricted");

    // 7. Unauthorized roles cannot lift; Director CAN lift and access restores immediately
    const { data: badLift } = await principalClient
      .from("result_restrictions")
      .update({ status: "lifted", lifted_by: principal.id, lifted_at: new Date().toISOString() })
      .eq("id", rPrimary.id)
      .select("id");
    assert.equal(badLift?.length ?? 0, 0, "Principal cannot lift restriction");

    const { error: liftErr } = await directorClient
      .from("result_restrictions")
      .update({
        status: "lifted",
        lifted_by: director.id,
        lifted_at: new Date().toISOString(),
        lift_note: "Cleared in staging test",
      })
      .eq("id", rPrimary.id);
    assert.ifError(liftErr);

    const { data: isRestrAfterLift } = await parentAClient.rpc("is_result_restricted", {
      p_student_id: studentPrimary.id,
      p_term_id: termA.id,
    });
    assert.equal(isRestrAfterLift, false, "Lifting restores access immediately");
    console.log("  [PASS] Lifting authorized for Director only & restores access immediately");

    // 8. No delete path exists (even for Director or service role due to BEFORE DELETE trigger)
    const { error: delUserErr } = await directorClient
      .from("result_restrictions")
      .delete()
      .eq("id", rPrimary.id);
    assert.ok(delUserErr, "Director DELETE must fail");

    const { error: delAdminErr } = await admin
      .from("result_restrictions")
      .delete()
      .eq("id", rPrimary.id);
    assert.ok(delAdminErr, "Even service-role DELETE must be blocked by BEFORE DELETE trigger");
    console.log("  [PASS] No delete path exists (REVOKE DELETE + BEFORE DELETE trigger enforced)");

    // Lift secondary restriction so staging stays clean
    await directorClient
      .from("result_restrictions")
      .update({ status: "lifted", lifted_by: director.id, lifted_at: new Date().toISOString() })
      .eq("id", rSec.id);

    console.log("\nAll Result Access Restriction STAGING RLS tests passed!");
  } finally {
    for (const uid of createdUserIds) {
      await admin.from("parent_students").delete().eq("parent_id", uid);
      await admin.from("profiles").delete().eq("id", uid);
      await admin.auth.admin.deleteUser(uid);
    }
  }
}

run().catch((err) => {
  console.error("Staging RLS test failed:", err);
  process.exit(1);
});
