import * as fs from "fs";
import * as path from "path";
import * as crypto from "crypto";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types";
import { executeBatchSubjectAssignment } from "../src/lib/admin/batch-assignments";
import { assertNotProduction } from "./lib/production-guard";

// Load .env.local
const envPath = path.join(process.cwd(), ".env.local");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, "");
    }
  }
}
assertNotProduction("scripts/test-multi-subject-assignment.ts");

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const admin = createClient<Database>(SUPABASE_URL, SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

let passed = 0;
let failed = 0;

function assert(condition: boolean, message: string) {
  if (condition) {
    console.log(`  [PASS] ${message}`);
    passed++;
  } else {
    console.error(`  [FAIL] ${message}`);
    failed++;
  }
}

async function signInAs(email: string, password: string) {
  const client = createClient<Database>(SUPABASE_URL, ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  return { client, data, error };
}

async function main() {
  console.log("====================================================");
  console.log("  MULTI-SUBJECT ASSIGNMENT & OVERWRITE TEST SUITE");
  console.log("====================================================\n");

  const createdUserIds: string[] = [];
  const createdClassIds: string[] = [];
  const createdStudentIds: string[] = [];

  try {
    const uid = crypto.randomBytes(4).toString("hex");

    // Resolve active term & session
    const { data: activeTerm } = await admin
      .from("terms")
      .select("id, session_id, name")
      .eq("is_current", true)
      .single();
    assert(Boolean(activeTerm), "Found active term");

    // Fetch 8 Primary active subjects & 1 JSS active subject
    const [{ data: priSubs }, { data: jssSubs }] = await Promise.all([
      admin
        .from("section_subjects")
        .select("id, code, academic_section")
        .eq("academic_section", "primary")
        .eq("is_active", true)
        .order("code", { ascending: true })
        .limit(8),
      admin
        .from("section_subjects")
        .select("id, code, academic_section")
        .eq("academic_section", "jss")
        .eq("is_active", true)
        .limit(1),
    ]);
    assert(
      (priSubs?.length ?? 0) >= 8 && (jssSubs?.length ?? 0) >= 1,
      "Found 8 active Primary subjects and 1 active JSS subject"
    );

    // Create 2 sandbox teachers (Teacher A and Teacher B)
    const createTeacher = async (label: string) => {
      const email = `multi-sub-${label}-${uid}@example.com`;
      const password = "TeacherPass123!";
      const { data: authData } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        app_metadata: { role: "teacher" },
        user_metadata: { role: "teacher", full_name: `Teacher ${label} ${uid}` },
      });
      const id = authData.user!.id;
      createdUserIds.push(id);
      await admin.from("profiles").upsert(
        { id, full_name: `Teacher ${label} ${uid}`, role: "teacher" },
        { onConflict: "id" }
      );
      return { id, email, password, fullName: `Teacher ${label} ${uid}` };
    };

    const teacherA = await createTeacher("Alpha");
    const teacherB = await createTeacher("Beta");

    // Create 2 sandbox classes: 1 Primary, 1 JSS
    const { data: priClass } = await admin
      .from("classes")
      .insert({
        name: `MultiSub Primary ${uid}`,
        academic_section: "primary",
        session_id: activeTerm!.session_id,
      })
      .select("id, name, academic_section")
      .single();
    const { data: jssClass } = await admin
      .from("classes")
      .insert({
        name: `MultiSub JSS ${uid}`,
        academic_section: "jss",
        session_id: activeTerm!.session_id,
      })
      .select("id, name, academic_section")
      .single();
    createdClassIds.push(priClass!.id, jssClass!.id);

    // ----------------------------------------------------
    // 1. Section filtering & server rejects cross-section JSS ID for Primary class
    // ----------------------------------------------------
    console.log("[1] Section filtering & cross-section rejection:");
    assert(
      priSubs!.every((s) => s.code.startsWith("PRIMARY-")),
      "Primary class subject list contains only PRIMARY-* offerings"
    );

    const crossSectionRes = await executeBatchSubjectAssignment(
      {
        teacherId: teacherA.id,
        classId: priClass!.id,
        termId: activeTerm!.id,
        sectionSubjectIds: [priSubs![0].id, jssSubs![0].id],
        mode: "check",
      },
      { supabase: admin, adminSectionScope: null, skipRevalidate: true }
    );
    assert(
      !crossSectionRes.success &&
        Boolean(crossSectionRes.error?.includes("Cross-section assignment rejected")),
      "Server rejects a JSS subject ID for a Primary class"
    );

    // ----------------------------------------------------
    // 2. Assign 5 unassigned subjects -> 5 rows, no conflicts
    // ----------------------------------------------------
    console.log("\n[2] Batch assign 5 unassigned subjects (no conflicts):");
    const first5 = priSubs!.slice(0, 5).map((s) => s.id);
    const check5 = await executeBatchSubjectAssignment(
      {
        teacherId: teacherA.id,
        classId: priClass!.id,
        termId: activeTerm!.id,
        sectionSubjectIds: first5,
        mode: "check",
      },
      { supabase: admin, adminSectionScope: null, skipRevalidate: true }
    );
    assert(
      check5.success === true &&
        (check5.conflicts?.length ?? 0) === 0 &&
        (check5.blocked?.length ?? 0) === 0 &&
        (check5.unassignedIds?.length ?? 0) === 5,
      "Check returns 5 unassigned and 0 conflicts (no dialog needed)"
    );

    const assign5 = await executeBatchSubjectAssignment(
      {
        teacherId: teacherA.id,
        classId: priClass!.id,
        termId: activeTerm!.id,
        sectionSubjectIds: first5,
        mode: "unassigned_only",
      },
      { supabase: admin, adminSectionScope: null, skipRevalidate: true }
    );
    assert(
      assign5.success === true && assign5.assignedCount === 5,
      "Assigning 5 unassigned subjects creates 5 rows in one batch"
    );

    // Capture assignment IDs for subjects 0 & 1 (currently assigned to Teacher A)
    const { data: beforeRows } = await admin
      .from("teacher_subject_assignments")
      .select("id, section_subject_id, teacher_id")
      .eq("class_id", priClass!.id)
      .eq("term_id", activeTerm!.id)
      .in("section_subject_id", [priSubs![0].id, priSubs![1].id]);
    const idSub0Before = beforeRows!.find((r) => r.section_subject_id === priSubs![0].id)!.id;
    const idSub1Before = beforeRows!.find((r) => r.section_subject_id === priSubs![1].id)!.id;

    // ----------------------------------------------------
    // 3. Mix of 3 unassigned (subs 5,6,7) + 2 assigned to Teacher A (subs 0,1)
    // ----------------------------------------------------
    console.log("\n[3] Mix of 3 unassigned + 2 conflicting draft subjects:");
    const mixed5 = [priSubs![0].id, priSubs![1].id, priSubs![5].id, priSubs![6].id, priSubs![7].id];

    const checkMixed = await executeBatchSubjectAssignment(
      {
        teacherId: teacherB.id,
        classId: priClass!.id,
        termId: activeTerm!.id,
        sectionSubjectIds: mixed5,
        mode: "check",
      },
      { supabase: admin, adminSectionScope: null, skipRevalidate: true }
    );
    assert(
      checkMixed.success === true &&
        checkMixed.unassignedIds?.length === 3 &&
        checkMixed.conflicts?.length === 2 &&
        checkMixed.conflicts.every((c) => c.currentTeacherId === teacherA.id),
      "Check identifies exact 3 unassigned and 2 conflicts belonging to Teacher A"
    );

    // 3a. unassigned_only assigns 3 and leaves 2 with Teacher A
    const unassignedOnlyRes = await executeBatchSubjectAssignment(
      {
        teacherId: teacherB.id,
        classId: priClass!.id,
        termId: activeTerm!.id,
        sectionSubjectIds: mixed5,
        mode: "unassigned_only",
      },
      { supabase: admin, adminSectionScope: null, skipRevalidate: true }
    );
    assert(
      unassignedOnlyRes.success === true &&
        unassignedOnlyRes.assignedCount === 3 &&
        unassignedOnlyRes.reassignedCount === 0,
      "unassigned_only assigns 3 unassigned subjects and leaves 2 conflicts untouched"
    );

    // ----------------------------------------------------
    // 4 & 5a. Draft subject with 14 draft scores overwritten -> ID unchanged & Teacher B edits under RLS
    // ----------------------------------------------------
    console.log("\n[4 & 5a] 14 draft scores preserved on overwrite & Teacher B edits under RLS:");
    const studentIds: string[] = [];
    for (let i = 1; i <= 14; i++) {
      const { data: stu } = await admin
        .from("students")
        .insert({
          admission_number: `ALM/MS/${Math.floor(1000 + Math.random() * 8999)}`,
          full_name: `Draft Student ${i} ${uid}`,
          class_id: priClass!.id,
          enrollment_year: 2026,
        })
        .select("id")
        .single();
      studentIds.push(stu!.id);
      createdStudentIds.push(stu!.id);
    }

    // Ensure enrollments + 14 draft scores on priSubs[0] recorded by Teacher A
    await admin.from("student_subject_enrollments").upsert(
      studentIds.map((sid) => ({
        student_id: sid,
        class_id: priClass!.id,
        section_subject_id: priSubs![0].id,
        term_id: activeTerm!.id,
        is_active: true,
      })),
      { onConflict: "student_id,section_subject_id,term_id" }
    );
    await admin.from("subject_scores").upsert(
      studentIds.map((sid, idx) => ({
        student_id: sid,
        section_subject_id: priSubs![0].id,
        term_id: activeTerm!.id,
        ca1: 12,
        ca2: 14,
        exam: 40 + (idx % 10),
        recorded_by: teacherA.id,
      })),
      { onConflict: "student_id,section_subject_id,term_id" }
    );

    // Check reports draftScoreStudentCount === 14
    const checkDraft14 = await executeBatchSubjectAssignment(
      {
        teacherId: teacherB.id,
        classId: priClass!.id,
        termId: activeTerm!.id,
        sectionSubjectIds: [priSubs![0].id, priSubs![1].id],
        mode: "check",
      },
      { supabase: admin, adminSectionScope: null, skipRevalidate: true }
    );
    const conflictSub0 = checkDraft14.conflicts?.find(
      (c) => c.sectionSubjectId === priSubs![0].id
    );
    assert(
      conflictSub0?.draftScoreStudentCount === 14,
      "Conflict check reports exact draft score count (14 students) for conflicting subject"
    );

    // Overwrite subs 0 & 1 from Teacher A -> Teacher B
    const overwriteRes = await executeBatchSubjectAssignment(
      {
        teacherId: teacherB.id,
        classId: priClass!.id,
        termId: activeTerm!.id,
        sectionSubjectIds: [priSubs![0].id, priSubs![1].id],
        mode: "overwrite",
      },
      { supabase: admin, adminSectionScope: null, skipRevalidate: true }
    );
    assert(
      overwriteRes.success === true && overwriteRes.reassignedCount === 2,
      "overwrite moves 2 draft subjects to Teacher B"
    );

    // Verify assignment IDs are UNCHANGED (UPDATE teacher_id in place, not delete/insert)
    const { data: afterRows } = await admin
      .from("teacher_subject_assignments")
      .select("id, section_subject_id, teacher_id")
      .eq("class_id", priClass!.id)
      .eq("term_id", activeTerm!.id)
      .in("section_subject_id", [priSubs![0].id, priSubs![1].id]);
    const row0After = afterRows!.find((r) => r.section_subject_id === priSubs![0].id)!;
    const row1After = afterRows!.find((r) => r.section_subject_id === priSubs![1].id)!;
    assert(
      row0After.id === idSub0Before &&
        row1After.id === idSub1Before &&
        row0After.teacher_id === teacherB.id &&
        row1After.teacher_id === teacherB.id,
      "Overwritten assignment row IDs are preserved unchanged (in-place UPDATE teacher_id)"
    );

    // Verify Teacher B sees all 14 draft scores and can edit them under live RLS
    const teacherBLogin = await signInAs(teacherB.email, teacherB.password);
    const { data: bScores } = await teacherBLogin.client
      .from("subject_scores")
      .select("student_id, ca1")
      .eq("section_subject_id", priSubs![0].id)
      .eq("term_id", activeTerm!.id)
      .in("student_id", studentIds);
    assert(
      (bScores?.length ?? 0) === 14,
      "New teacher (Teacher B) sees all 14 carried-over draft scores under RLS"
    );

    const { error: bEditErr } = await teacherBLogin.client
      .from("subject_scores")
      .upsert(
        {
          student_id: studentIds[0],
          section_subject_id: priSubs![0].id,
          term_id: activeTerm!.id,
          ca1: 18,
          ca2: 16,
          exam: 50,
          recorded_by: teacherB.id,
        },
        { onConflict: "student_id,section_subject_id,term_id" }
      );
    assert(!bEditErr, "New teacher (Teacher B) can edit carried-over draft scores under RLS");

    // ----------------------------------------------------
    // 9. Old teacher's (Teacher A's) RLS blocks writes to reassigned subject
    // ----------------------------------------------------
    console.log("\n[9] Old teacher RLS isolation after reassignment:");
    const teacherALogin = await signInAs(teacherA.email, teacherA.password);
    const { error: aWriteErr } = await teacherALogin.client
      .from("subject_scores")
      .upsert(
        {
          student_id: studentIds[0],
          section_subject_id: priSubs![0].id,
          term_id: activeTerm!.id,
          ca1: 5,
          ca2: 5,
          exam: 10,
          recorded_by: teacherA.id,
        },
        { onConflict: "student_id,section_subject_id,term_id" }
      );
    assert(
      Boolean(aWriteErr),
      "Old teacher (Teacher A) is blocked by Postgres RLS from writing to reassigned subject"
    );

    // ----------------------------------------------------
    // 5b & 5d. Submitted subject -> BLOCKED; Section Head reopens -> now overwritable
    // ----------------------------------------------------
    console.log("\n[5b & 5d] Submitted subject blocked until reopened:");
    // Mark sub 2 (assigned to Teacher A) as submitted
    await admin
      .from("teacher_subject_assignments")
      .update({ is_submitted: true, submitted_at: new Date().toISOString() })
      .eq("class_id", priClass!.id)
      .eq("term_id", activeTerm!.id)
      .eq("section_subject_id", priSubs![2].id);

    const checkSubmitted = await executeBatchSubjectAssignment(
      {
        teacherId: teacherB.id,
        classId: priClass!.id,
        termId: activeTerm!.id,
        sectionSubjectIds: [priSubs![2].id],
        mode: "check",
      },
      { supabase: admin, adminSectionScope: null, skipRevalidate: true }
    );
    assert(
      checkSubmitted.success === true &&
        checkSubmitted.blocked?.length === 1 &&
        checkSubmitted.blocked[0].reason === "submitted" &&
        checkSubmitted.conflicts?.length === 0,
      "5b: Check classifies submitted subject as blocked (not overwritable)"
    );

    const overwriteSubmitted = await executeBatchSubjectAssignment(
      {
        teacherId: teacherB.id,
        classId: priClass!.id,
        termId: activeTerm!.id,
        sectionSubjectIds: [priSubs![2].id],
        mode: "overwrite",
      },
      { supabase: admin, adminSectionScope: null, skipRevalidate: true }
    );
    assert(
      !overwriteSubmitted.success &&
        Boolean(overwriteSubmitted.error?.includes("Cannot reassign submitted")),
      "5b: Server rejects overwriting a submitted subject even if client sends it"
    );

    // 5d: Section Head reopens -> now overwritable
    await admin
      .from("teacher_subject_assignments")
      .update({ is_submitted: false, submitted_at: null })
      .eq("class_id", priClass!.id)
      .eq("term_id", activeTerm!.id)
      .eq("section_subject_id", priSubs![2].id);

    const overwriteAfterReopen = await executeBatchSubjectAssignment(
      {
        teacherId: teacherB.id,
        classId: priClass!.id,
        termId: activeTerm!.id,
        sectionSubjectIds: [priSubs![2].id],
        mode: "overwrite",
      },
      { supabase: admin, adminSectionScope: null, skipRevalidate: true }
    );
    assert(
      overwriteAfterReopen.success === true && overwriteAfterReopen.reassignedCount === 1,
      "5d: After reopening to draft, subject becomes overwritable cleanly"
    );

    // ----------------------------------------------------
    // 5c. Published class/term -> BLOCKED
    // ----------------------------------------------------
    console.log("\n[5c] Published class/term rejection:");
    await admin.from("class_term_status").upsert(
      {
        class_id: priClass!.id,
        term_id: activeTerm!.id,
        status: "published",
      },
      { onConflict: "class_id,term_id" }
    );

    const publishedAttempt = await executeBatchSubjectAssignment(
      {
        teacherId: teacherA.id,
        classId: priClass!.id,
        termId: activeTerm!.id,
        sectionSubjectIds: [priSubs![0].id],
        mode: "overwrite",
      },
      { supabase: admin, adminSectionScope: null, skipRevalidate: true }
    );
    assert(
      !publishedAttempt.success &&
        Boolean(publishedAttempt.error?.includes("Results published")),
      "5c: Server blocks assignment/reassignment when class/term is published"
    );

    // Revert published status so subsequent tests can run on priClass
    await admin
      .from("class_term_status")
      .update({ status: "scores_pending" })
      .eq("class_id", priClass!.id)
      .eq("term_id", activeTerm!.id);

    // ----------------------------------------------------
    // 6. Same-teacher subject skipped and not counted as conflict
    // ----------------------------------------------------
    console.log("\n[6] Already-assigned-to-same-teacher skipped:");
    const sameTeacherCheck = await executeBatchSubjectAssignment(
      {
        teacherId: teacherB.id,
        classId: priClass!.id,
        termId: activeTerm!.id,
        sectionSubjectIds: [priSubs![0].id],
        mode: "check",
      },
      { supabase: admin, adminSectionScope: null, skipRevalidate: true }
    );
    assert(
      sameTeacherCheck.success === true &&
        sameTeacherCheck.alreadyAssignedSameTeacherIds?.length === 1 &&
        (sameTeacherCheck.conflicts?.length ?? 0) === 0,
      "Subject already assigned to the same teacher is skipped and not counted as a conflict"
    );

    // ----------------------------------------------------
    // 7. Section-scoped admin cannot assign or overwrite outside their section
    // ----------------------------------------------------
    console.log("\n[7] Section-scoped admin enforcement:");
    const crossScopeAdmin = await executeBatchSubjectAssignment(
      {
        teacherId: teacherA.id,
        classId: jssClass!.id,
        termId: activeTerm!.id,
        sectionSubjectIds: [jssSubs![0].id],
        mode: "overwrite",
      },
      { supabase: admin, adminSectionScope: "primary", skipRevalidate: true }
    );
    assert(
      !crossScopeAdmin.success &&
        Boolean(crossScopeAdmin.error?.includes("outside your administrative section scope")),
      "Primary-scoped admin is blocked from assigning/overwriting a JSS class"
    );

    // ----------------------------------------------------
    // 8. Batch atomicity: mid-batch failure rolls back all writes
    // ----------------------------------------------------
    console.log("\n[8] Batch atomicity rollback:");
    // Delete subs 6 & 7 from priClass so both are unassigned, then simulate failure on 2nd write
    await admin
      .from("teacher_subject_assignments")
      .delete()
      .eq("class_id", priClass!.id)
      .eq("term_id", activeTerm!.id)
      .in("section_subject_id", [priSubs![6].id, priSubs![7].id]);

    const atomicFailRes = await executeBatchSubjectAssignment(
      {
        teacherId: teacherA.id,
        classId: priClass!.id,
        termId: activeTerm!.id,
        sectionSubjectIds: [priSubs![6].id, priSubs![7].id],
        mode: "unassigned_only",
      },
      {
        supabase: admin,
        adminSectionScope: null,
        simulateFailureAfterFirstWrite: true,
        skipRevalidate: true,
      }
    );
    const { data: postRollbackRows } = await admin
      .from("teacher_subject_assignments")
      .select("id")
      .eq("class_id", priClass!.id)
      .eq("term_id", activeTerm!.id)
      .in("section_subject_id", [priSubs![6].id, priSubs![7].id]);

    assert(
      !atomicFailRes.success && (postRollbackRows?.length ?? 0) === 0,
      "Mid-batch failure rolls back completely — zero partial rows left in DB"
    );
  } finally {
    // Cleanup all sandbox rows
    if (createdStudentIds.length > 0) {
      await admin.from("subject_scores").delete().in("student_id", createdStudentIds);
      await admin
        .from("student_subject_enrollments")
        .delete()
        .in("student_id", createdStudentIds);
      await admin.from("students").delete().in("id", createdStudentIds);
    }
    if (createdClassIds.length > 0) {
      await admin.from("class_term_status").delete().in("class_id", createdClassIds);
      await admin
        .from("teacher_subject_assignments")
        .delete()
        .in("class_id", createdClassIds);
      await admin.from("class_teachers").delete().in("class_id", createdClassIds);
      await admin.from("classes").delete().in("id", createdClassIds);
    }
    for (const uidToDelete of createdUserIds) {
      await admin.from("profiles").delete().eq("id", uidToDelete);
      await admin.auth.admin.deleteUser(uidToDelete);
    }
  }

  console.log(`\nResults: ${passed} passed, ${failed} failed.`);
  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Test suite crashed:", err);
  process.exit(1);
});
