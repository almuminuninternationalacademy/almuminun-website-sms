/**
 * Staging-only RLS integration tests for Migration 026:
 *   - Form Master (real authenticated user, NOT service role) can SELECT all
 *     teacher_subject_assignments for their own (class_id, term_id), including
 *     subjects taught by other teachers, and can read those teachers' profile names.
 *   - Form Master CANNOT read assignments for another class or another term.
 *   - Form Master CANNOT INSERT, UPDATE, or DELETE teacher_subject_assignments.
 *   - Another Subject Teacher still sees ONLY their own assignments.
 *   - Admin access is unchanged.
 *
 * Refuses to run against production (`cnsmpfjisbhczpuwrsfo`) via
 * `assertNotProduction()`.
 *
 * Run against STAGING only:
 *   npx tsx scripts/test-form-master-assignments-rls.ts
 */
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import { assertNotProduction } from "./lib/production-guard";

assertNotProduction("test-form-master-assignments-rls.ts");

import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const TEST_PASS = "StagingTest#2026";
const ts = Date.now();

async function signInAs(email: string) {
  const client = createClient(SUPABASE_URL, ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { error } = await client.auth.signInWithPassword({
    email,
    password: TEST_PASS,
  });
  assert.ifError(error);
  return client;
}

async function main() {
  const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  console.log("=== Staging RLS Tests: Migration 026 (Form Master Assignment Read Policy) ===");

  // Locate two existing classes, two terms, and two section_subjects on staging
  const [{ data: classes }, { data: terms }, { data: secSubs }] = await Promise.all([
    admin.from("classes").select("id, name").eq("academic_section", "primary").limit(2),
    admin.from("terms").select("id, name").limit(2),
    admin.from("section_subjects").select("id, code").eq("academic_section", "primary").limit(2),
  ]);

  if (!classes || classes.length < 2 || !terms || terms.length < 2 || !secSubs || secSubs.length < 2) {
    throw new Error("Staging database needs at least 2 primary classes, 2 terms, and 2 primary section_subjects.");
  }

  const [classA, classB] = classes;
  const [term1, term2] = terms;
  const [sub1, sub2] = secSubs;

  const createdUserIds: string[] = [];
  const createdAssignIds: string[] = [];
  let createdFmId: string | null = null;

  try {
    // 1. Provision staging test users (Form Master, Subject Teacher, Admin)
    const makeUser = async (prefix: string, role: "teacher" | "admin") => {
      const email = `rls026_${prefix}_${ts}@staging.almuminun.test`;
      const { data, error } = await admin.auth.admin.createUser({
        email,
        password: TEST_PASS,
        email_confirm: true,
        user_metadata: { full_name: `RLS026 ${prefix}` },
      });
      assert.ifError(error);
      const userId = data.user!.id;
      createdUserIds.push(userId);
      await admin.from("profiles").update({ role, full_name: `RLS026 ${prefix}` }).eq("id", userId);
      return { id: userId, email };
    };

    const fmUser = await makeUser("form_master", "teacher");
    const otherTeacher = await makeUser("other_teacher", "teacher");
    const adminUser = await makeUser("admin", "admin");

    // 2. Assign fmUser as Form Master of (classA, term1)
    const { data: fmRow, error: fmErr } = await admin
      .from("class_teachers")
      .insert({ teacher_id: fmUser.id, class_id: classA.id, term_id: term1.id })
      .select("id")
      .single();
    assert.ifError(fmErr);
    createdFmId = fmRow.id;

    // 3. Create assignments:
    //    - A1: (classA, term1, sub1) -> fmUser
    //    - A2: (classA, term1, sub2) -> otherTeacher
    //    - B1: (classB, term1, sub1) -> otherTeacher (different class)
    //    - T2: (classA, term2, sub1) -> otherTeacher (different term)
    const upsertAssign = async (teacherId: string, classId: string, termId: string, sectionSubjectId: string) => {
      const { data, error } = await admin
        .from("teacher_subject_assignments")
        .upsert(
          { teacher_id: teacherId, class_id: classId, term_id: termId, section_subject_id: sectionSubjectId },
          { onConflict: "section_subject_id, class_id, term_id" }
        )
        .select("id")
        .single();
      assert.ifError(error);
      createdAssignIds.push(data.id);
      return data.id;
    };

    const a1Id = await upsertAssign(fmUser.id, classA.id, term1.id, sub1.id);
    const a2Id = await upsertAssign(otherTeacher.id, classA.id, term1.id, sub2.id);
    const b1Id = await upsertAssign(otherTeacher.id, classB.id, term1.id, sub1.id);
    const t2Id = await upsertAssign(otherTeacher.id, classA.id, term2.id, sub1.id);

    // 4. Sign in as real Form Master user
    const fmClient = await signInAs(fmUser.email);

    // 4a. Can read BOTH A1 (own) and A2 (other teacher) in (classA, term1), plus otherTeacher's name
    const { data: fmClassA, error: fmReadErr } = await fmClient
      .from("teacher_subject_assignments")
      .select("id, teacher_id, profiles:profiles!teacher_subject_assignments_teacher_id_fkey(full_name)")
      .eq("class_id", classA.id)
      .eq("term_id", term1.id);
    assert.ifError(fmReadErr);
    const visibleIds = new Set((fmClassA ?? []).map((r) => r.id));
    assert.ok(visibleIds.has(a1Id), "Form Master must see their own assignment in Class A Term 1");
    assert.ok(visibleIds.has(a2Id), "Form Master must see other teacher's assignment in Class A Term 1");
    const a2Row = (fmClassA ?? []).find((r) => r.id === a2Id);
    const prof = Array.isArray(a2Row?.profiles) ? a2Row?.profiles[0] : a2Row?.profiles;
    assert.equal(prof?.full_name, "RLS026 other_teacher", "Form Master must see subject teacher's name");
    console.log("  PASS  Form Master sees all assignments & teacher names for own class+term");

    // 4b. Cannot read Class B (term1) or Class A (term2)
    const { data: fmOtherClass } = await fmClient
      .from("teacher_subject_assignments")
      .select("id")
      .in("id", [b1Id, t2Id]);
    assert.equal((fmOtherClass ?? []).length, 0, "Form Master must not see other class or other term assignments");
    console.log("  PASS  Form Master cannot read assignments from another class or another term");

    // 4c. Cannot INSERT, UPDATE, or DELETE teacher_subject_assignments
    const { error: fmInsertErr } = await fmClient
      .from("teacher_subject_assignments")
      .insert({ teacher_id: fmUser.id, class_id: classA.id, term_id: term1.id, section_subject_id: sub2.id });
    assert.ok(fmInsertErr, "Form Master INSERT on teacher_subject_assignments must be denied");

    const { data: fmUpdateRows } = await fmClient
      .from("teacher_subject_assignments")
      .update({ teacher_id: fmUser.id })
      .eq("id", a2Id)
      .select("id");
    assert.equal((fmUpdateRows ?? []).length, 0, "Form Master UPDATE on teacher_subject_assignments must affect 0 rows");

    const { data: fmDeleteRows } = await fmClient
      .from("teacher_subject_assignments")
      .delete()
      .eq("id", a2Id)
      .select("id");
    assert.equal((fmDeleteRows ?? []).length, 0, "Form Master DELETE on teacher_subject_assignments must affect 0 rows");
    console.log("  PASS  Form Master cannot INSERT/UPDATE/DELETE teacher_subject_assignments");

    // 5. Other Subject Teacher still sees ONLY their own assignments (cannot see fmUser's A1)
    const stClient = await signInAs(otherTeacher.email);
    const { data: stRows } = await stClient
      .from("teacher_subject_assignments")
      .select("id")
      .eq("class_id", classA.id)
      .eq("term_id", term1.id);
    const stIds = new Set((stRows ?? []).map((r) => r.id));
    assert.ok(stIds.has(a2Id), "Subject Teacher sees their own assignment");
    assert.equal(stIds.has(a1Id), false, "Subject Teacher must not see another teacher's assignment");
    console.log("  PASS  Subject Teacher sees only their own assignments");

    // 6. Admin sees all 4 assignments unchanged
    const adminClient = await signInAs(adminUser.email);
    const { data: adminRows } = await adminClient
      .from("teacher_subject_assignments")
      .select("id")
      .in("id", [a1Id, a2Id, b1Id, t2Id]);
    assert.equal((adminRows ?? []).length, 4, "Admin must see all assignments");
    console.log("  PASS  Admin access is unchanged");

    console.log("\nAll Migration 026 staging RLS tests passed.");
  } finally {
    if (createdAssignIds.length > 0) {
      await admin.from("teacher_subject_assignments").delete().in("id", createdAssignIds);
    }
    if (createdFmId) {
      await admin.from("class_teachers").delete().eq("id", createdFmId);
    }
    for (const uid of createdUserIds) {
      await admin.auth.admin.deleteUser(uid);
    }
  }
}

main().catch((err) => {
  console.error("Staging RLS test failed:", err);
  process.exit(1);
});
