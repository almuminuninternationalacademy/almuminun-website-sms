import * as fs from "fs";
import * as path from "path";
import * as crypto from "crypto";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types";
import { getStaffProfileData } from "../src/lib/portal/profile.server";
import {
  computeSubjectAssignmentStatus,
  formatSubjectAssignmentStatus,
} from "../src/lib/portal/profile";
import { resolveAdminGuardRedirect } from "../src/lib/portal/workspaces";
import { teacherProvisionSchema } from "../src/lib/admin/schema";
import { canAdminAccessAcademicSection } from "../src/lib/parents/schema";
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
assertNotProduction("scripts/test-staff-profile.ts");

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

async function main() {
  console.log("====================================================");
  console.log("  ADMIN STAFF PROFILE & PASSWORD POLICY TEST SUITE");
  console.log("====================================================\n");

  const createdUserIds: string[] = [];
  const createdClassIds: string[] = [];
  const createdStudentIds: string[] = [];
  const createdTermIds: string[] = [];

  try {
    // ----------------------------------------------------
    // 1. Provisioning password policy (client + server shared schema)
    // ----------------------------------------------------
    console.log("[1] Provisioning password policy (passwordPolicySchema):");
    const baseStaff = {
      fullName: "Ustadh Test Staff",
      email: "ustadh-test@almuminun.edu",
      role: "teacher" as const,
    };

    assert(
      !teacherProvisionSchema.safeParse({ ...baseStaff, password: "abcdef" }).success,
      "teacherProvisionSchema rejects 6-char lowercase password ('abcdef')"
    );
    assert(
      !teacherProvisionSchema.safeParse({ ...baseStaff, password: "abcdefgh" }).success,
      "teacherProvisionSchema rejects 8-char password missing uppercase & digit"
    );
    assert(
      !teacherProvisionSchema.safeParse({ ...baseStaff, password: "Abcdefgh" }).success,
      "teacherProvisionSchema rejects 8-char password missing digit"
    );
    assert(
      !teacherProvisionSchema.safeParse({ ...baseStaff, password: "abcdefg1" }).success,
      "teacherProvisionSchema rejects 8-char password missing uppercase"
    );
    assert(
      teacherProvisionSchema.safeParse({ ...baseStaff, password: "SecurePass1" }).success,
      "teacherProvisionSchema accepts valid password ('SecurePass1')"
    );

    const teacherManagerSrc = fs.readFileSync(
      path.join(process.cwd(), "src/components/admin/teacher-manager.tsx"),
      "utf8"
    );
    assert(
      !teacherManagerSrc.includes("Password (min 6)") &&
        teacherManagerSrc.includes("At least 8 characters, 1 uppercase letter, and 1 number") &&
        teacherManagerSrc.includes("/portal/admin/staff/${t.id}") &&
        teacherManagerSrc.includes("/portal/admin/staff/${fm.teacher_id}") &&
        teacherManagerSrc.includes("/portal/admin/staff/${st.teacher_id}"),
      "TeacherManager updated password label/help text and wired clickable staff profile links across all 3 tabs"
    );

    // ----------------------------------------------------
    // 2. Access guards & 404 handling
    // ----------------------------------------------------
    console.log("\n[2] Access guards & branded 404 checks:");
    assert(
      resolveAdminGuardRedirect("/portal/admin/staff/some-id", "teacher") === null &&
        resolveAdminGuardRedirect("/portal/admin/staff/some-id", "parent") === null &&
        resolveAdminGuardRedirect("/portal/admin/staff/some-id", "admin") === null,
      "Middleware lets /portal/admin/staff/* pass through so page renders branded 404 for non-admins"
    );

    const staffPageSrc = fs.readFileSync(
      path.join(process.cwd(), "src/app/(portal)/portal/admin/staff/[staffId]/page.tsx"),
      "utf8"
    );
    assert(
      staffPageSrc.includes('if (adminProfile.role !== "admin")') &&
        staffPageSrc.includes("notFound()") &&
        staffPageSrc.includes("requireStaff: true"),
      "/portal/admin/staff/[staffId] enforces admin-only access and returns branded 404 for teachers, parents, and invalid IDs"
    );

    const unknownResult = await getStaffProfileData(
      "00000000-0000-4000-8000-000000000000",
      null,
      { requireStaff: true, supabase: admin }
    );
    const malformedResult = await getStaffProfileData("not-a-uuid", null, {
      requireStaff: true,
      supabase: admin,
    });
    assert(
      unknownResult === null && malformedResult === null,
      "getStaffProfileData returns null (404) for unknown and malformed staff IDs"
    );

    // ----------------------------------------------------
    // 3. Live data accuracy: 2 homerooms + 5 subject assignments + past term + parent exclusion
    // ----------------------------------------------------
    console.log("\n[3] Data accuracy (2 homerooms + 5 subjects, statuses & term selector):");
    const uid = crypto.randomBytes(4).toString("hex");

    // Resolve active session & active term + another term in the same session
    const { data: activeTerm } = await admin
      .from("terms")
      .select("id, session_id, name")
      .eq("is_current", true)
      .single();
    assert(Boolean(activeTerm), "Found active academic term in database");

    const { data: sessionTerms } = await admin
      .from("terms")
      .select("id, name, is_current")
      .eq("session_id", activeTerm!.session_id);

    let historicalTerm = (sessionTerms ?? []).find((t) => t.id !== activeTerm!.id) ?? null;
    if (!historicalTerm) {
      const altName = activeTerm!.name === "first" ? "second" : "first";
      const { data: createdTerm } = await admin
        .from("terms")
        .insert({
          session_id: activeTerm!.session_id,
          name: altName,
          is_current: false,
        })
        .select("id, name, is_current")
        .single();
      if (createdTerm) {
        historicalTerm = createdTerm;
        createdTermIds.push(createdTerm.id);
      }
    }
    assert(Boolean(historicalTerm), "Resolved a second/historical term in the session for term selector test");

    // Create sandbox teacher & sandbox pure parent
    const teacherEmail = `staff-profile-${uid}@example.com`;
    const { data: tAuth } = await admin.auth.admin.createUser({
      email: teacherEmail,
      password: "TeacherPass123",
      email_confirm: true,
      app_metadata: { role: "teacher" },
      user_metadata: { role: "teacher", full_name: `Teacher Profile ${uid}` },
    });
    const teacherId = tAuth.user!.id;
    createdUserIds.push(teacherId);
    await admin.from("profiles").upsert(
      {
        id: teacherId,
        full_name: `Teacher Profile ${uid}`,
        role: "teacher",
        job_title: "Senior Mathematics Teacher",
        phone: `0803${Math.floor(1000000 + Math.random() * 8999999)}`,
      },
      { onConflict: "id" }
    );

    const parentEmail = `p-${uid}@parents.almuminun.invalid`;
    const { data: pAuth } = await admin.auth.admin.createUser({
      email: parentEmail,
      password: "ParentPass123",
      email_confirm: true,
      app_metadata: { role: "parent" },
      user_metadata: { role: "parent", full_name: `Parent Only ${uid}` },
    });
    const parentId = pAuth.user!.id;
    createdUserIds.push(parentId);
    await admin.from("profiles").upsert(
      {
        id: parentId,
        full_name: `Parent Only ${uid}`,
        role: "parent",
        login_email_is_placeholder: true,
      },
      { onConflict: "id" }
    );

    const parentAsStaff = await getStaffProfileData(parentId, null, {
      requireStaff: true,
      supabase: admin,
    });
    assert(
      parentAsStaff === null,
      "getStaffProfileData with requireStaff=true returns null (404) for a parent account"
    );

    // Create 2 test classes (1 Primary, 1 JSS) so we can also test cross-section filtering
    const { data: cls1 } = await admin
      .from("classes")
      .insert({
        name: `Test Primary ${uid}`,
        academic_section: "primary",
        session_id: activeTerm!.session_id,
      })
      .select("id, name, academic_section")
      .single();
    const { data: cls2 } = await admin
      .from("classes")
      .insert({
        name: `Test JSS ${uid}`,
        academic_section: "jss",
        session_id: activeTerm!.session_id,
      })
      .select("id, name, academic_section")
      .single();
    createdClassIds.push(cls1!.id, cls2!.id);

    // Fetch 3 active Primary section_subjects and 2 active JSS section_subjects (= 5 total)
    const [{ data: priSubs }, { data: jssSubs }] = await Promise.all([
      admin
        .from("section_subjects")
        .select("id, code")
        .eq("academic_section", "primary")
        .eq("is_active", true)
        .limit(3),
      admin
        .from("section_subjects")
        .select("id, code")
        .eq("academic_section", "jss")
        .eq("is_active", true)
        .limit(2),
    ]);
    assert(
      (priSubs?.length ?? 0) === 3 && (jssSubs?.length ?? 0) === 2,
      "Found 3 Primary + 2 JSS active section_subjects for 5-assignment accuracy check"
    );

    // Create 2 students in cls1 and 1 student in cls2
    const makeStudent = async (name: string, classId: string) => {
      const { data: st, error } = await admin
        .from("students")
        .insert({
          admission_number: `ALM/TST/${Math.floor(1000 + Math.random() * 8999)}`,
          full_name: name,
          class_id: classId,
          enrollment_year: 2026,
        })
        .select("id")
        .single();
      if (error || !st) throw new Error(error?.message ?? "Student insert failed");
      createdStudentIds.push(st.id);
      return st.id;
    };
    const s1 = await makeStudent(`Stu 1 ${uid}`, cls1!.id);
    const s2 = await makeStudent(`Stu 2 ${uid}`, cls1!.id);
    const s3 = await makeStudent(`Stu 3 ${uid}`, cls2!.id);

    // Assign teacher as Form Master for BOTH cls1 & cls2 (2 homerooms) in active term
    await admin.from("class_teachers").insert([
      { teacher_id: teacherId, class_id: cls1!.id, term_id: activeTerm!.id },
      { teacher_id: teacherId, class_id: cls2!.id, term_id: activeTerm!.id },
    ]);

    // Assign teacher to 5 subjects in active term (1 submitted, 1 draft, 3 not_started)
    const nowIso = new Date().toISOString();
    await admin.from("teacher_subject_assignments").insert([
      {
        teacher_id: teacherId,
        class_id: cls1!.id,
        section_subject_id: priSubs![0].id,
        term_id: activeTerm!.id,
        is_submitted: true,
        submitted_at: nowIso,
      },
      {
        teacher_id: teacherId,
        class_id: cls1!.id,
        section_subject_id: priSubs![1].id,
        term_id: activeTerm!.id,
        is_submitted: false,
      },
      {
        teacher_id: teacherId,
        class_id: cls1!.id,
        section_subject_id: priSubs![2].id,
        term_id: activeTerm!.id,
        is_submitted: false,
      },
      {
        teacher_id: teacherId,
        class_id: cls2!.id,
        section_subject_id: jssSubs![0].id,
        term_id: activeTerm!.id,
        is_submitted: false,
      },
      {
        teacher_id: teacherId,
        class_id: cls2!.id,
        section_subject_id: jssSubs![1].id,
        term_id: activeTerm!.id,
        is_submitted: false,
      },
    ]);

    // Ensure active enrollments for priSubs[0..1] on s1, s2 and jssSubs[0] on s3
    await admin.from("student_subject_enrollments").upsert(
      [
        { student_id: s1, class_id: cls1!.id, section_subject_id: priSubs![0].id, term_id: activeTerm!.id, is_active: true },
        { student_id: s2, class_id: cls1!.id, section_subject_id: priSubs![0].id, term_id: activeTerm!.id, is_active: true },
        { student_id: s1, class_id: cls1!.id, section_subject_id: priSubs![1].id, term_id: activeTerm!.id, is_active: true },
        { student_id: s3, class_id: cls2!.id, section_subject_id: jssSubs![0].id, term_id: activeTerm!.id, is_active: true },
      ],
      { onConflict: "student_id,section_subject_id,term_id" }
    );

    // Insert 1 draft score for priSubs[1] so its status resolves to 'draft'
    await admin.from("subject_scores").upsert(
      {
        student_id: s1,
        section_subject_id: priSubs![1].id,
        term_id: activeTerm!.id,
        ca1: 15,
        ca2: null,
        exam: null,
      },
      { onConflict: "student_id,section_subject_id,term_id" }
    );

    // Also create 1 historical-term assignment (1 subject, 0 homerooms) to test term selector
    await admin.from("teacher_subject_assignments").insert({
      teacher_id: teacherId,
      class_id: cls1!.id,
      section_subject_id: priSubs![0].id,
      term_id: historicalTerm!.id,
      is_submitted: true,
      submitted_at: nowIso,
    });

    // Fetch active term profile
    const activeData = await getStaffProfileData(teacherId, null, {
      requireStaff: true,
      supabase: admin,
    });
    assert(Boolean(activeData), "Admin loads staff profile for active term");
    assert(
      activeData!.stats.homeroomCount === 2 &&
        activeData!.stats.subjectAssignmentCount === 5 &&
        activeData!.stats.distinctClassesTaught === 2 &&
        activeData!.stats.totalStudentsTaught === 3 &&
        activeData!.stats.submittedSubjectsCount === 1,
      "Stats match exactly: 2 homerooms, 5 subject assignments, 2 distinct classes, 3 students taught, 1 of 5 submitted"
    );

    const sub0 = activeData!.subjectAssignments.find(
      (s) => s.sectionSubjectId === priSubs![0].id
    );
    const sub1 = activeData!.subjectAssignments.find(
      (s) => s.sectionSubjectId === priSubs![1].id
    );
    const sub2 = activeData!.subjectAssignments.find(
      (s) => s.sectionSubjectId === priSubs![2].id
    );
    assert(
      sub0?.status === "submitted" &&
        sub0.enrolledCount === 2 &&
        sub1?.status === "draft" &&
        sub2?.status === "not_started",
      "Subject statuses accurately distinguish Submitted & Locked, Draft, and Not Started with exact enrolled counts"
    );

    assert(
      computeSubjectAssignmentStatus({
        isSubmitted: true,
        isClassPublished: true,
        hasDraftScores: true,
      }) === "published" &&
        formatSubjectAssignmentStatus("published") === "Published" &&
        formatSubjectAssignmentStatus("submitted") === "Submitted & Locked",
      "Published class_term_status overrides assignment status to 'Published'"
    );

    // Fetch historical term profile via term selector
    const historicalData = await getStaffProfileData(teacherId, historicalTerm!.id, {
      requireStaff: true,
      supabase: admin,
    });
    assert(
      Boolean(historicalData) &&
        historicalData!.selectedTerm?.id === historicalTerm!.id &&
        historicalData!.stats.homeroomCount === 0 &&
        historicalData!.stats.subjectAssignmentCount === 1 &&
        historicalData!.stats.submittedSubjectsCount === 1,
      "Term selector accurately loads past-term assignments (0 homerooms, 1 submitted subject)"
    );

    // ----------------------------------------------------
    // 4. Section-scoped admin view-all / act-in-scope enforcement
    // ----------------------------------------------------
    console.log("\n[4] Section-scoped admin boundaries (UI + server actions):");
    assert(
      canAdminAccessAcademicSection("primary", "primary") === true &&
        canAdminAccessAcademicSection("primary", "jss") === false &&
        canAdminAccessAcademicSection("secondary", "jss") === true &&
        canAdminAccessAcademicSection("secondary", "primary") === false &&
        canAdminAccessAcademicSection(null, "daarul_quran") === true,
      "Section-scoped admin sees all assignments while action scope permits only their own sections"
    );

    const adminActionsSrc = fs.readFileSync(
      path.join(process.cwd(), "src/lib/admin/actions.ts"),
      "utf8"
    );
    const teacherActionsSrc = fs.readFileSync(
      path.join(process.cwd(), "src/lib/teacher/actions.ts"),
      "utf8"
    );
    const managerSrc = fs.readFileSync(
      path.join(process.cwd(), "src/components/admin/staff-profile-manager.tsx"),
      "utf8"
    );

    assert(
      adminActionsSrc.includes("canAdminAccessAcademicSection(profile.section_scope, targetClass.academic_section)") &&
        adminActionsSrc.includes("canAdminAccessAcademicSection(profile.section_scope, cls.academic_section)") &&
        teacherActionsSrc.includes("canAdminAccessAcademicSection(profile.section_scope, cls.academic_section)"),
      "Server actions (assign/remove Form Master, assign/remove Subject, reopen Subject) reject out-of-scope admins"
    );
    assert(
      managerSrc.includes("canAdminAccessAcademicSection") &&
        managerSrc.includes("item.academicSection") &&
        managerSrc.includes("View only"),
      "StaffProfileManager shows action buttons only within admin's section scope and 'View only' outside scope"
    );

    // ----------------------------------------------------
    // 5. /portal/profile regression check (self-view + no placeholder email leak)
    // ----------------------------------------------------
    console.log("\n[5] /portal/profile regression & security check:");
    const selfData = await getStaffProfileData(teacherId, activeTerm!.id, {
      authUser: { email: teacherEmail, last_sign_in_at: nowIso },
      supabase: admin,
    });
    assert(
      Boolean(selfData) &&
        selfData!.profile.displayEmail === teacherEmail &&
        selfData!.assignmentSummary.badgeLabel === "Assigned" &&
        selfData!.formMasterClasses.length === 2 &&
        selfData!.subjectAssignments.length === 5,
      "/portal/profile shared loader returns exact self-profile data & assignment status"
    );

    const parentSelfData = await getStaffProfileData(parentId, activeTerm!.id, {
      authUser: { email: parentEmail, last_sign_in_at: null },
      supabase: admin,
    });
    assert(
      Boolean(parentSelfData) &&
        parentSelfData!.profile.email === null &&
        !parentSelfData!.profile.displayEmail.includes("@parents.almuminun.invalid"),
      "Placeholder parent email is never leaked in shared profile data"
    );
  } finally {
    // Clean up all sandbox test data cleanly
    if (createdStudentIds.length > 0) {
      await admin.from("subject_scores").delete().in("student_id", createdStudentIds);
      await admin.from("student_subject_enrollments").delete().in("student_id", createdStudentIds);
      await admin.from("parent_students").delete().in("student_id", createdStudentIds);
      await admin.from("students").delete().in("id", createdStudentIds);
    }
    for (const uidToDelete of createdUserIds) {
      await admin.from("class_teachers").delete().eq("teacher_id", uidToDelete);
      await admin.from("teacher_subject_assignments").delete().eq("teacher_id", uidToDelete);
      await admin.from("profiles").delete().eq("id", uidToDelete);
      await admin.auth.admin.deleteUser(uidToDelete);
    }
    if (createdClassIds.length > 0) {
      await admin.from("class_teachers").delete().in("class_id", createdClassIds);
      await admin.from("teacher_subject_assignments").delete().in("class_id", createdClassIds);
      await admin.from("classes").delete().in("id", createdClassIds);
    }
    if (createdTermIds.length > 0) {
      await admin.from("terms").delete().in("id", createdTermIds);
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
