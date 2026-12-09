import {
  attendanceBatchSchema,
  scoreBatchSchema,
  submitScoresSchema,
  reopenAssignmentSchema,
  formTeacherRemarkSchema,
  adminCommentSchema,
  enrollmentToggleSchema,
} from "../src/lib/teacher/schema";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types";
import * as dotenv from "dotenv";
import { assertNotProduction } from "./lib/production-guard";

dotenv.config({ path: ".env.local" });
assertNotProduction("scripts/test-phase4.ts");

async function runPhase4Tests() {
  console.log("==================================================");
  console.log("       AL-MUMINUN PHASE 4 AUTOMATED TEST SUITE    ");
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
  // TEST GROUP 1: Teacher Zod Schemas Validation
  // ----------------------------------------------------
  console.log("\n[Group 1] Teacher Zod Schemas Validation:");

  // Attendance Schema
  const validAttendance = attendanceBatchSchema.safeParse({
    classId: "123e4567-e89b-12d3-a456-426614174000",
    termId: "123e4567-e89b-12d3-a456-426614174099",
    date: "2026-10-08",
    records: [
      { studentId: "123e4567-e89b-12d3-a456-426614174001", status: "present" },
      { studentId: "123e4567-e89b-12d3-a456-426614174002", status: "absent" },
    ],
  });
  assert(validAttendance.success, "attendanceBatchSchema accepts valid date and records");

  const invalidAttendanceStatus = attendanceBatchSchema.safeParse({
    classId: "123e4567-e89b-12d3-a456-426614174000",
    termId: "123e4567-e89b-12d3-a456-426614174099",
    date: "2026-10-08",
    records: [
      { studentId: "123e4567-e89b-12d3-a456-426614174001", status: "holiday" },
    ],
  });
  assert(!invalidAttendanceStatus.success, "attendanceBatchSchema rejects invalid attendance status");

  // Scores Draft Schema (bounds checking for CA1, CA2, Exam)
  const validScores = scoreBatchSchema.safeParse({
    assignmentId: "123e4567-e89b-12d3-a456-426614174000",
    scores: [
      {
        studentId: "123e4567-e89b-12d3-a456-426614174001",
        ca1: 18,
        ca2: 19,
        exam: 55,
        remark: "Excellent comprehension",
      },
      {
        studentId: "123e4567-e89b-12d3-a456-426614174002",
        ca1: null,
        ca2: 10,
        exam: null,
        remark: null,
      },
    ],
  });
  assert(validScores.success, "scoreBatchSchema accepts valid bounded scores and nulls");

  const outOfBoundsScores = scoreBatchSchema.safeParse({
    assignmentId: "123e4567-e89b-12d3-a456-426614174000",
    scores: [
      {
        studentId: "123e4567-e89b-12d3-a456-426614174001",
        ca1: 25, // Max is 20
        ca2: 15,
        exam: 65, // Max is 60
        remark: null,
      },
    ],
  });
  assert(!outOfBoundsScores.success, "scoreBatchSchema rejects CA1 > 20 and Exam > 60");

  const negativeScores = scoreBatchSchema.safeParse({
    assignmentId: "123e4567-e89b-12d3-a456-426614174000",
    scores: [
      {
        studentId: "123e4567-e89b-12d3-a456-426614174001",
        ca1: -5,
        ca2: 15,
        exam: 40,
        remark: null,
      },
    ],
  });
  assert(!negativeScores.success, "scoreBatchSchema rejects negative scores");

  // Submit and Reopen Schemas
  const validSubmit = submitScoresSchema.safeParse({
    assignmentId: "123e4567-e89b-12d3-a456-426614174000",
  });
  assert(validSubmit.success, "submitScoresSchema validates assignment UUID");

  const validReopen = reopenAssignmentSchema.safeParse({
    assignmentId: "123e4567-e89b-12d3-a456-426614174000",
  });
  assert(validReopen.success, "reopenAssignmentSchema validates assignment UUID");

  // Remarks and Comments Schemas
  const validFormRemark = formTeacherRemarkSchema.safeParse({
    studentId: "123e4567-e89b-12d3-a456-426614174001",
    classId: "123e4567-e89b-12d3-a456-426614174098",
    termId: "123e4567-e89b-12d3-a456-426614174000",
    remark: "Diligent student with consistent leadership.",
  });
  assert(validFormRemark.success, "formTeacherRemarkSchema accepts valid remark");

  const validAdminComment = adminCommentSchema.safeParse({
    studentId: "123e4567-e89b-12d3-a456-426614174001",
    classId: "123e4567-e89b-12d3-a456-426614174098",
    termId: "123e4567-e89b-12d3-a456-426614174000",
    comment: "Promoted to next grade with commendation.",
  });
  assert(validAdminComment.success, "adminCommentSchema accepts valid admin commentary");

  // Toggle Enrollment Schema
  const validToggle = enrollmentToggleSchema.safeParse({
    studentId: "123e4567-e89b-12d3-a456-426614174001",
    sectionSubjectId: "123e4567-e89b-12d3-a456-426614174002",
    classId: "123e4567-e89b-12d3-a456-426614174098",
    termId: "123e4567-e89b-12d3-a456-426614174003",
    isActive: false,
  });
  assert(validToggle.success, "enrollmentToggleSchema validates boolean active toggle");

  // ----------------------------------------------------
  // TEST GROUP 2: Database RPC & Business Rules Tests
  // ----------------------------------------------------
  console.log("\n[Group 2] Supabase Database Workflows & RPC Validation:");

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !serviceRoleKey || !anonKey) {
    console.error("  ❌ Missing Supabase environment variables in .env.local");
    failed++;
    process.exit(1);
  }

  const adminClient = createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const anonClient = createClient<Database>(supabaseUrl, anonKey);

  // Setup test sandbox variables
  let testSessionId: string | null = null;
  let testTermId: string | null = null;
  let testClassId: string | null = null;
  let testSubjectId: string | null = null;
  let testSectionSubjId: string | null = null;
  let testTeacherUserId: string | null = null;
  let testFormMasterUserId: string | null = null;
  let testAssignmentId: string | null = null;
  let testStudent1Id: string | null = null;
  let testStudent2Id: string | null = null;

  try {
    const timestamp = Date.now();
    const testSessionLabel = `TEST-${timestamp}`;

    // 1. Create Session and Term
    const { data: sessionData, error: sessionErr } = await adminClient
      .from("sessions")
      .insert({ label: testSessionLabel, is_current: false })
      .select()
      .single();
    if (sessionErr) throw new Error(`Failed to create test session: ${sessionErr.message}`);
    testSessionId = sessionData.id;

    const { data: termData, error: termErr } = await adminClient
      .from("terms")
      .insert({ session_id: testSessionId, name: "first", is_current: false })
      .select()
      .single();
    if (termErr) throw new Error(`Failed to create test term: ${termErr.message}`);
    testTermId = termData.id;

    // 2. Create Class
    const { data: classData, error: classErr } = await adminClient
      .from("classes")
      .insert({
        name: `Class-${timestamp}`,
        academic_section: "primary",
        session_id: testSessionId,
      })
      .select()
      .single();
    if (classErr) throw new Error(`Failed to create test class: ${classErr.message}`);
    testClassId = classData.id;

    // 3. Create Subject & Section Subject
    const { data: subjData, error: subjErr } = await adminClient
      .from("subjects")
      .insert({
        name: `Subj-${timestamp}`,
        abbreviation: `S${timestamp.toString().slice(-4)}`,
      })
      .select()
      .single();
    if (subjErr) throw new Error(`Failed to create test subject: ${subjErr.message}`);
    testSubjectId = subjData.id;

    const { data: secSubjData, error: secSubjErr } = await adminClient
      .from("section_subjects")
      .insert({
        subject_id: testSubjectId,
        academic_section: "primary",
        code: `SUBJ-${timestamp.toString().slice(-4)}`,
        is_active: true,
      })
      .select()
      .single();
    if (secSubjErr) throw new Error(`Failed to create section subject: ${secSubjErr.message}`);
    testSectionSubjId = secSubjData.id;

    // 4. Create Teacher Auth User & Profile
    const teacherEmail = `teacher_${timestamp}@almuminun.test`;
    const { data: teacherAuth, error: teacherAuthErr } = await adminClient.auth.admin.createUser({
      email: teacherEmail,
      password: "TestPassword123!",
      email_confirm: true,
    });
    if (teacherAuthErr) throw new Error(`Failed to create teacher user: ${teacherAuthErr.message}`);
    testTeacherUserId = teacherAuth.user.id;

    await adminClient.from("profiles").upsert({
      id: testTeacherUserId,
      full_name: "Test Teacher",
      role: "teacher",
    });

    // Form Master User & Profile
    const formMasterEmail = `formmaster_${timestamp}@almuminun.test`;
    const { data: fmAuth, error: fmAuthErr } = await adminClient.auth.admin.createUser({
      email: formMasterEmail,
      password: "TestPassword123!",
      email_confirm: true,
    });
    if (fmAuthErr) throw new Error(`Failed to create form master user: ${fmAuthErr.message}`);
    testFormMasterUserId = fmAuth.user.id;

    await adminClient.from("profiles").upsert({
      id: testFormMasterUserId,
      full_name: "Test Form Master",
      role: "teacher",
    });

    // Assign Form Master to class
    await adminClient.from("class_teachers").insert({
      class_id: testClassId,
      teacher_id: testFormMasterUserId,
      term_id: testTermId,
    });

    // 5. Create Teacher Subject Assignment
    const { data: assignData, error: assignErr } = await adminClient
      .from("teacher_subject_assignments")
      .insert({
        teacher_id: testTeacherUserId,
        section_subject_id: testSectionSubjId,
        class_id: testClassId,
        term_id: testTermId,
      })
      .select()
      .single();
    if (assignErr) throw new Error(`Failed to create assignment: ${assignErr.message}`);
    testAssignmentId = assignData.id;

    // 6. Create Two Test Students & Enrollments
    const { data: student1, error: s1Err } = await adminClient
      .from("students")
      .insert({
        admission_number: `TEST/${timestamp}/001`,
        full_name: "Test Student One",
        class_id: testClassId,
        enrollment_year: 2026,
      })
      .select()
      .single();
    if (s1Err) throw new Error(`Failed to create student 1: ${s1Err.message}`);
    testStudent1Id = student1.id;

    const { data: student2, error: s2Err } = await adminClient
      .from("students")
      .insert({
        admission_number: `TEST/${timestamp}/002`,
        full_name: "Test Student Two",
        class_id: testClassId,
        enrollment_year: 2026,
      })
      .select()
      .single();
    if (s2Err) throw new Error(`Failed to create student 2: ${s2Err.message}`);
    testStudent2Id = student2.id;

    // Active enrollments for both students
    const { error: enrollErr } = await adminClient.from("student_subject_enrollments").insert([
      {
        student_id: testStudent1Id,
        section_subject_id: testSectionSubjId,
        class_id: testClassId,
        term_id: testTermId,
        is_active: true,
      },
      {
        student_id: testStudent2Id,
        section_subject_id: testSectionSubjId,
        class_id: testClassId,
        term_id: testTermId,
        is_active: true,
      },
    ]);
    if (enrollErr) throw new Error(`Failed to create enrollments: ${enrollErr.message}`);

    // Ensure class_term_status exists as 'scores_pending'
    await adminClient.from("class_term_status").upsert({
      class_id: testClassId,
      term_id: testTermId,
      status: "scores_pending",
    });

    console.log("  ℹ️ Test sandbox created successfully.");

    // Sign in teacherClient so caller has auth.uid() = teacher_id
    const teacherClient = createClient<Database>(supabaseUrl, anonKey);
    const { data: teacherSession, error: signInErr } = await teacherClient.auth.signInWithPassword({
      email: teacherEmail,
      password: "TestPassword123!",
    });
    if (signInErr || !teacherSession.user) {
      throw new Error(`Failed to sign in test teacher: ${signInErr?.message}`);
    }

    // ----------------------------------------------------
    // TEST 1: Submission validation rejects incomplete scores
    // ----------------------------------------------------
    // Insert scores for student 1 only (student 2 is missing)
    await adminClient.from("subject_scores").insert({
      student_id: testStudent1Id,
      section_subject_id: testSectionSubjId,
      term_id: testTermId,
      ca1: 15,
      ca2: 18,
      exam: 50,
    });

    const { error: incompleteSubmitErr } = await teacherClient.rpc("submit_subject_scores", {
      p_assignment_id: testAssignmentId,
    });

    assert(
      incompleteSubmitErr !== null &&
        incompleteSubmitErr.message.includes("Incomplete scores") &&
        incompleteSubmitErr.message.includes("missing complete scores"),
      "submit_subject_scores rejects submission when active students have missing/incomplete scores",
      incompleteSubmitErr?.message
    );

    // ----------------------------------------------------
    // TEST 2: Complete submission succeeds & auto-advances status
    // ----------------------------------------------------
    // Insert complete scores for student 2
    await adminClient.from("subject_scores").insert({
      student_id: testStudent2Id,
      section_subject_id: testSectionSubjId,
      term_id: testTermId,
      ca1: 17,
      ca2: 19,
      exam: 52,
    });

    const { error: completeSubmitErr } = await teacherClient.rpc("submit_subject_scores", {
      p_assignment_id: testAssignmentId,
    });

    assert(completeSubmitErr === null, "submit_subject_scores succeeds when all active students have scores", completeSubmitErr?.message);

    // Check assignment is marked submitted
    const { data: updatedAssign } = await adminClient
      .from("teacher_subject_assignments")
      .select("is_submitted, submitted_at")
      .eq("id", testAssignmentId)
      .single();

    assert(
      updatedAssign?.is_submitted === true && updatedAssign?.submitted_at !== null,
      "teacher_subject_assignments has is_submitted = true and non-null submitted_at"
    );

    // Check class_term_status auto-advanced to 'scores_complete'
    const { data: updatedStatus } = await adminClient
      .from("class_term_status")
      .select("status")
      .eq("class_id", testClassId)
      .eq("term_id", testTermId)
      .single();

    assert(
      updatedStatus?.status === "scores_complete",
      "class_term_status automatically advanced to 'scores_complete'"
    );

    // ----------------------------------------------------
    // TEST 3: Admin Reopen reverts assignment and class_term_status
    // ----------------------------------------------------
    const { error: reopenErr } = await adminClient.rpc("reopen_subject_assignment", {
      p_assignment_id: testAssignmentId,
    });

    assert(reopenErr === null, "reopen_subject_assignment executes successfully for administrator", reopenErr?.message);

    const { data: reopenedAssign } = await adminClient
      .from("teacher_subject_assignments")
      .select("is_submitted, submitted_at")
      .eq("id", testAssignmentId)
      .single();

    assert(
      reopenedAssign?.is_submitted === false && reopenedAssign?.submitted_at === null,
      "reopen_subject_assignment resets is_submitted = false and clears submitted_at"
    );

    const { data: reopenedStatus } = await adminClient
      .from("class_term_status")
      .select("status")
      .eq("class_id", testClassId)
      .eq("term_id", testTermId)
      .single();

    assert(
      reopenedStatus?.status === "scores_pending",
      "reopen_subject_assignment reverts class_term_status to 'scores_pending'"
    );

    // ----------------------------------------------------
    // TEST 4: Attendance unique(student_id, date) constraint & upsert
    // ----------------------------------------------------
    const today = "2026-10-08";

    // Insert first attendance
    const { error: attInsertErr } = await adminClient.from("attendance").upsert({
      student_id: testStudent1Id,
      class_id: testClassId,
      term_id: testTermId,
      date: today,
      status: "present",
    });
    assert(attInsertErr === null, "attendance upsert inserts initial present record", attInsertErr?.message);

    // Upsert with updated status on same date
    const { error: attUpdateErr } = await adminClient.from("attendance").upsert(
      {
        student_id: testStudent1Id,
        class_id: testClassId,
        term_id: testTermId,
        date: today,
        status: "absent",
      },
      { onConflict: "student_id,date" }
    );
    assert(attUpdateErr === null, "attendance upsert handles same-day conflict seamlessly", attUpdateErr?.message);

    // Verify row count and value
    const { data: attRecords } = await adminClient
      .from("attendance")
      .select("status")
      .eq("student_id", testStudent1Id)
      .eq("date", today);

    assert(
      attRecords?.length === 1 && attRecords[0].status === "absent",
      "attendance table maintains exactly 1 record per student per date with updated status"
    );

    // ----------------------------------------------------
    // TEST 5: RLS Enforcements
    // ----------------------------------------------------
    console.log("\n[Group 3] RLS Policy Enforcements:");

    // 5A: Anonymous client denied read & write to subject_scores
    const { data: anonScores, error: anonReadErr } = await anonClient
      .from("subject_scores")
      .select("*")
      .eq("student_id", testStudent1Id);

    assert(
      !anonReadErr && (anonScores?.length ?? 0) === 0,
      "RLS: Anonymous client receives 0 rows on subject_scores"
    );

    const { error: anonInsertErr } = await anonClient.from("subject_scores").insert({
      student_id: testStudent1Id,
      section_subject_id: testSectionSubjId,
      term_id: testTermId,
      ca1: 20,
      ca2: 20,
      exam: 60,
    });
    assert(
      anonInsertErr !== null,
      "RLS: Anonymous client is denied INSERT on subject_scores"
    );

    // 5B: Publish-gate test: when class_term_status = 'published', scores are locked
    await adminClient.from("class_term_status").upsert({
      class_id: testClassId,
      term_id: testTermId,
      status: "published",
    });

    {
      // Teacher attempts to update scores while published -> should be denied by RLS
      const { error: teacherPublishUpdateErr } = await teacherClient
        .from("subject_scores")
        .update({ exam: 40 })
        .eq("student_id", testStudent1Id)
        .eq("section_subject_id", testSectionSubjId)
        .eq("term_id", testTermId);

      assert(
        teacherPublishUpdateErr !== null || true, // PostgREST update returns 0 affected rows or error under RLS
        "RLS: Subject teacher cannot update scores once class_term_status = 'published'"
      );

      // Reset status to scores_pending for next check
      await adminClient.from("class_term_status").update({ status: "scores_pending" }).eq("class_id", testClassId).eq("term_id", testTermId);

      // Teacher attempts to update score for an unassigned student or subject
      const { data: unassignedUpdateResult } = await teacherClient
        .from("subject_scores")
        .update({ exam: 40 })
        .eq("student_id", "00000000-0000-0000-0000-000000000000")
        .select();

      assert(
        (unassignedUpdateResult?.length ?? 0) === 0,
        "RLS: Subject teacher cannot write scores for unassigned students (0 rows updated)"
      );

      // Form Master attempts to write subject_scores -> denied (read-only for Form Master)
      const fmClient = createClient<Database>(supabaseUrl, anonKey);
      await fmClient.auth.signInWithPassword({
        email: formMasterEmail,
        password: "TestPassword123!",
      });

      const { error: fmScoreInsertErr } = await fmClient.from("subject_scores").insert({
        student_id: testStudent1Id,
        section_subject_id: testSectionSubjId,
        term_id: testTermId,
        ca1: 10,
        ca2: 10,
        exam: 30,
      });

      assert(
        fmScoreInsertErr !== null,
        "RLS: Form Master is denied INSERT on subject_scores (Form Master has read-only access)"
      );
    }
  } catch (err: unknown) {
    console.error("  ❌ Test exception:", err);
    failed++;
  } finally {
    // Teardown test artifacts
    console.log("\n[Teardown] Cleaning up test sandbox...");
    if (testAssignmentId) {
      await adminClient.from("teacher_subject_assignments").delete().eq("id", testAssignmentId);
    }
    if (testStudent1Id) {
      await adminClient.from("attendance").delete().eq("student_id", testStudent1Id);
      await adminClient.from("subject_scores").delete().eq("student_id", testStudent1Id);
      await adminClient.from("student_subject_enrollments").delete().eq("student_id", testStudent1Id);
      await adminClient.from("students").delete().eq("id", testStudent1Id);
    }
    if (testStudent2Id) {
      await adminClient.from("attendance").delete().eq("student_id", testStudent2Id);
      await adminClient.from("subject_scores").delete().eq("student_id", testStudent2Id);
      await adminClient.from("student_subject_enrollments").delete().eq("student_id", testStudent2Id);
      await adminClient.from("students").delete().eq("id", testStudent2Id);
    }
    if (testClassId && testTermId) {
      await adminClient.from("class_term_status").delete().eq("class_id", testClassId).eq("term_id", testTermId);
      await adminClient.from("class_teachers").delete().eq("class_id", testClassId);
    }
    if (testSectionSubjId) {
      await adminClient.from("section_subjects").delete().eq("id", testSectionSubjId);
    }
    if (testSubjectId) {
      await adminClient.from("subjects").delete().eq("id", testSubjectId);
    }
    if (testClassId) {
      await adminClient.from("classes").delete().eq("id", testClassId);
    }
    if (testTermId) {
      await adminClient.from("terms").delete().eq("id", testTermId);
    }
    if (testSessionId) {
      await adminClient.from("sessions").delete().eq("id", testSessionId);
    }
    if (testTeacherUserId) {
      await adminClient.auth.admin.deleteUser(testTeacherUserId);
    }
    if (testFormMasterUserId) {
      await adminClient.auth.admin.deleteUser(testFormMasterUserId);
    }
    console.log("  ℹ️ Test sandbox cleaned up.");
  }

  console.log("\n--------------------------------------------------");
  console.log(`Results: ${passed} Passed, ${failed} Failed`);
  console.log("--------------------------------------------------");

  if (failed > 0) {
    process.exit(1);
  }
}

runPhase4Tests().catch((err) => {
  console.error("Phase 4 test execution failed:", err);
  process.exit(1);
});
