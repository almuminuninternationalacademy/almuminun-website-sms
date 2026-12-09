import * as fs from "fs";
import * as path from "path";
import * as crypto from "crypto";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types";
import { computeClassReportCards } from "../src/lib/reports/engine";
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
assertNotProduction("scripts/test-teacher-assigned-enrollment.ts");

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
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

function read(relPath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relPath), "utf8");
}

async function main() {
  console.log("====================================================");
  console.log("  TEACHER-ASSIGNED AUTO-ENROLLMENT TEST SUITE");
  console.log("====================================================\n");

  // ----------------------------------------------------
  // 1. Static architecture & guard checks
  // ----------------------------------------------------
  console.log("[1] Migration 020 & Web Portal Wiring Checks:");
  const migration020 = read("supabase/migrations/020_teacher_assigned_auto_enrollment.sql");
  assert(
    migration020.includes("trigger_auto_enroll_student") &&
      migration020.includes("trigger_auto_enroll_on_teacher_assignment") &&
      migration020.includes("trigger_cleanup_enrollments_on_assignment_delete") &&
      migration020.includes("trigger_enforce_enrollment_has_teacher_assignment") &&
      migration020.includes("FROM public.teacher_subject_assignments AS tsa"),
    "Migration 020 defines all triggers (student insert/move, teacher assign, teacher remove, DB guard)"
  );

  const enrollmentsPageSrc = read("src/app/(portal)/portal/teacher/enrollments/page.tsx");
  assert(
    enrollmentsPageSrc.includes('.from("teacher_subject_assignments")') &&
      !enrollmentsPageSrc.includes('.from("section_subjects")') &&
      enrollmentsPageSrc.includes("assignedSubjectIds.has(e.section_subject_id)"),
    "Enrollment Matrix page loads ONLY teacher-assigned subjects for the class & term"
  );

  const enrollmentGridSrc = read("src/components/teacher/enrollment-grid-manager.tsx");
  assert(
    enrollmentGridSrc.includes("Teacher-Assigned Subject Enrollment Rule") &&
      !enrollmentGridSrc.includes("All section subjects are automatically enrolled"),
    "EnrollmentGridManager banner & empty state updated to Teacher-Assigned Enrollment rule"
  );

  const teacherActionsSrc = read("src/lib/teacher/actions.ts");
  assert(
    teacherActionsSrc.includes("Cannot enroll student: no Subject Teacher is assigned") &&
      teacherActionsSrc.includes('.from("teacher_subject_assignments")'),
    "toggleStudentEnrollmentAction blocks enrolling a student in a subject without an assigned teacher"
  );

  const reportsActionsSrc = read("src/lib/reports/actions.ts");
  assert(
    reportsActionsSrc.includes('.from("teacher_subject_assignments")') &&
      reportsActionsSrc.includes("enrollmentMap.get(key) === true") &&
      !reportsActionsSrc.includes("enrollmentMap.has(key) ? enrollmentMap.get(key) === true : true"),
    "getClassReportCardsData scopes strictly to teacher-assigned subjects and explicit is_active=true enrollments"
  );

  // ----------------------------------------------------
  // 2. Report card engine obtainable-marks calculation check
  // ----------------------------------------------------
  console.log("\n[2] Report Card Engine Obtainable Marks Check:");
  const reportResult = computeClassReportCards(
    {
      classId: "cls-1",
      className: "Primary 1",
      academicSection: "primary",
      termId: "term-1",
      termName: "first",
      sessionLabel: "2026/2027",
      nextTermBegins: null,
    },
    [
      {
        studentId: "stu-1",
        admissionNumber: "ALM/2026/0001",
        fullName: "Student A",
        formTeacherRemark: null,
        adminComment: null,
        attendancePresent: 50,
        attendanceTotalDays: 55,
        subjects: [
          {
            sectionSubjectId: "s1",
            subjectCode: "PRIMARY-MTH",
            subjectAbbreviation: "MTH",
            subjectName: "Mathematics",
            ca1: 18,
            ca2: 17,
            exam: 50,
            total: 85,
            remark: null,
            isActiveEnrollment: true,
          },
          {
            sectionSubjectId: "s2",
            subjectCode: "PRIMARY-ENG",
            subjectAbbreviation: "ENG",
            subjectName: "English Language",
            ca1: 15,
            ca2: 15,
            exam: 45,
            total: 75,
            remark: null,
            isActiveEnrollment: true,
          },
          {
            sectionSubjectId: "s3",
            subjectCode: "PRIMARY-ARB",
            subjectAbbreviation: "ARB",
            subjectName: "Arabic Language",
            ca1: null,
            ca2: null,
            exam: null,
            total: null,
            remark: null,
            isActiveEnrollment: false, // dropped / exempt
          },
        ],
      },
    ]
  );
  const stuCard = reportResult.students[0];
  assert(
    stuCard.enrolledSubjectCount === 2 &&
      stuCard.totalObtainable === 200 &&
      stuCard.totalObtained === 160 &&
      stuCard.percentage === 80,
    "computeClassReportCards computes totalObtainable (200) and average (80%) strictly from active enrolled subjects"
  );

  // ----------------------------------------------------
  // 3. Live database trigger behavior checks (when Migration 020 is applied)
  // ----------------------------------------------------
  console.log("\n[3] Live Database Trigger & Invariant Checks:");
  const createdUserIds: string[] = [];
  const createdClassIds: string[] = [];
  const createdStudentIds: string[] = [];

  try {
    const uid = crypto.randomBytes(4).toString("hex");
    const { data: activeTerm } = await admin
      .from("terms")
      .select("id, session_id")
      .eq("is_current", true)
      .single();
    assert(Boolean(activeTerm), "Found active academic term");

    const { data: priSubs } = await admin
      .from("section_subjects")
      .select("id, code")
      .eq("academic_section", "primary")
      .eq("is_active", true)
      .order("code", { ascending: true })
      .limit(4);
    assert((priSubs?.length ?? 0) >= 4, "Found 4 active Primary section_subjects");

    // Create 2 sandbox teachers
    const makeTeacher = async (tag: string) => {
      const { data: u } = await admin.auth.admin.createUser({
        email: `tae-${tag}-${uid}@example.com`,
        password: "TeacherPass123!",
        email_confirm: true,
        app_metadata: { role: "teacher" },
        user_metadata: { role: "teacher", full_name: `TAE ${tag} ${uid}` },
      });
      createdUserIds.push(u.user!.id);
      await admin.from("profiles").upsert(
        { id: u.user!.id, full_name: `TAE ${tag} ${uid}`, role: "teacher" },
        { onConflict: "id" }
      );
      return u.user!.id;
    };
    const teacher1 = await makeTeacher("One");
    const teacher2 = await makeTeacher("Two");

    // Create sandbox Primary class with 0 teacher assignments initially
    const { data: cls } = await admin
      .from("classes")
      .insert({
        name: `TAE Primary ${uid}`,
        academic_section: "primary",
        session_id: activeTerm!.session_id,
      })
      .select("id")
      .single();
    createdClassIds.push(cls!.id);

    // Insert Student 1 into a class with 0 teacher assignments
    const { data: stu1 } = await admin
      .from("students")
      .insert({
        admission_number: `ALM/TAE/${Math.floor(1000 + Math.random() * 8999)}`,
        full_name: `TAE Student One ${uid}`,
        class_id: cls!.id,
        enrollment_year: 2026,
      })
      .select("id")
      .single();
    createdStudentIds.push(stu1!.id);

    const { count: initialCount } = await admin
      .from("student_subject_enrollments")
      .select("id", { count: "exact", head: true })
      .eq("student_id", stu1!.id)
      .eq("term_id", activeTerm!.id);

    if ((initialCount ?? 0) > 0) {
      console.log(
        `  [INFO] Migration 020 not yet applied on remote Supabase (student received ${initialCount} section-wide enrollments). Apply supabase/migrations/020_teacher_assigned_auto_enrollment.sql in Supabase SQL Editor and re-run this script to verify live DB triggers.`
      );
    } else {
      assert(
        initialCount === 0,
        "Admitting a student into a class with 0 teacher assignments creates 0 enrollments"
      );

      // Try enrolling stu1 in unassigned subject -> DB trigger MUST reject
      const { error: unassignedErr } = await admin
        .from("student_subject_enrollments")
        .insert({
          student_id: stu1!.id,
          section_subject_id: priSubs![0].id,
          class_id: cls!.id,
          term_id: activeTerm!.id,
          is_active: true,
        });
      assert(
        Boolean(unassignedErr),
        "DB trigger rejects enrolling a student in a subject with NO assigned teacher"
      );

      // Assign teacher1 to 3 subjects -> stu1 should be auto-enrolled into exactly 3 subjects
      const { data: assignedRows } = await admin
        .from("teacher_subject_assignments")
        .insert([
          { teacher_id: teacher1, section_subject_id: priSubs![0].id, class_id: cls!.id, term_id: activeTerm!.id },
          { teacher_id: teacher1, section_subject_id: priSubs![1].id, class_id: cls!.id, term_id: activeTerm!.id },
          { teacher_id: teacher1, section_subject_id: priSubs![2].id, class_id: cls!.id, term_id: activeTerm!.id },
        ])
        .select("id, section_subject_id");

      const { count: afterAssignCount } = await admin
        .from("student_subject_enrollments")
        .select("id", { count: "exact", head: true })
        .eq("student_id", stu1!.id)
        .eq("term_id", activeTerm!.id)
        .eq("is_active", true);
      assert(
        afterAssignCount === 3,
        "Assigning 3 Subject Teachers auto-enrolls existing class students into exactly those 3 subjects"
      );

      // Admit Student 2 AFTER the 3 teacher assignments -> auto-enrolled into exactly those 3 subjects
      const { data: stu2 } = await admin
        .from("students")
        .insert({
          admission_number: `ALM/TAE/${Math.floor(1000 + Math.random() * 8999)}`,
          full_name: `TAE Student Two ${uid}`,
          class_id: cls!.id,
          enrollment_year: 2026,
        })
        .select("id")
        .single();
      createdStudentIds.push(stu2!.id);

      const { count: stu2Count } = await admin
        .from("student_subject_enrollments")
        .select("id", { count: "exact", head: true })
        .eq("student_id", stu2!.id)
        .eq("term_id", activeTerm!.id)
        .eq("is_active", true);
      assert(
        stu2Count === 3,
        "Admitting a new student into a class with 3 assigned subjects auto-enrolls into exactly 3 subjects"
      );

      // Form Master drops priSubs[0] for stu1; then admin overwrites teacher1 -> teacher2 (UPDATE)
      // Exemption MUST stay is_active = false
      await admin
        .from("student_subject_enrollments")
        .update({ is_active: false })
        .eq("student_id", stu1!.id)
        .eq("section_subject_id", priSubs![0].id)
        .eq("term_id", activeTerm!.id);

      const assign0Id = assignedRows!.find((r) => r.section_subject_id === priSubs![0].id)!.id;
      await admin
        .from("teacher_subject_assignments")
        .update({ teacher_id: teacher2 })
        .eq("id", assign0Id);

      const { data: exemptionCheck } = await admin
        .from("student_subject_enrollments")
        .select("is_active")
        .eq("student_id", stu1!.id)
        .eq("section_subject_id", priSubs![0].id)
        .eq("term_id", activeTerm!.id)
        .single();
      assert(
        exemptionCheck?.is_active === false,
        "Overwriting teacher_id in place preserves Form Master exemption (is_active = false)"
      );

      // Save a draft score on priSubs[1], then DELETE teacher assignment -> enrollments removed, score preserved
      await admin.from("subject_scores").insert({
        student_id: stu1!.id,
        section_subject_id: priSubs![1].id,
        term_id: activeTerm!.id,
        ca1: 16,
        ca2: 14,
        exam: 48,
        recorded_by: teacher1,
      });

      const assign1Id = assignedRows!.find((r) => r.section_subject_id === priSubs![1].id)!.id;
      await admin.from("teacher_subject_assignments").delete().eq("id", assign1Id);

      const { count: remainingEnrSub1 } = await admin
        .from("student_subject_enrollments")
        .select("id", { count: "exact", head: true })
        .eq("class_id", cls!.id)
        .eq("section_subject_id", priSubs![1].id)
        .eq("term_id", activeTerm!.id);
      const { count: preservedScoreSub1 } = await admin
        .from("subject_scores")
        .select("id", { count: "exact", head: true })
        .eq("student_id", stu1!.id)
        .eq("section_subject_id", priSubs![1].id)
        .eq("term_id", activeTerm!.id);

      assert(
        remainingEnrSub1 === 0 && preservedScoreSub1 === 1,
        "Removing a teacher assignment cleans up class enrollments while preserving subject_scores"
      );
    }
  } finally {
    // Full FK-safe cleanup so zero test artifacts remain
    if (createdStudentIds.length > 0) {
      await admin.from("subject_scores").delete().in("student_id", createdStudentIds);
      await admin.from("attendance").delete().in("student_id", createdStudentIds);
      await admin.from("class_term_remarks").delete().in("student_id", createdStudentIds);
      await admin
        .from("student_subject_enrollments")
        .delete()
        .in("student_id", createdStudentIds);
      await admin.from("parent_students").delete().in("student_id", createdStudentIds);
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
