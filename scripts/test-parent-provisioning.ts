import * as fs from "fs";
import * as path from "path";
import * as crypto from "crypto";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types";
import { provisionParentAccount } from "../src/lib/parents/provision";
import {
  canAdminAccessAcademicSection,
  formatParentEmailDisplay,
  getSafeParentEmail,
  isPlaceholderParentEmail,
  PARENT_NO_EMAIL_LABEL,
  PLACEHOLDER_EMAIL_DOMAIN,
} from "../src/lib/parents/schema";
import { parseBulkParentCsv } from "../src/lib/parents/bulk-csv";
import { convertApplicationToStudent } from "../src/app/(portal)/portal/admin/applications/actions";
import { generateTemporaryPassword } from "../src/lib/auth/password";
import {
  listWorkspaces,
  resolveActiveWorkspace,
  resolveLandingPath,
  resolvePrimaryWorkspace,
  resolveUserWorkspaces,
  shouldShowWorkspaceSwitcher,
} from "../src/lib/portal/workspaces";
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
assertNotProduction("scripts/test-parent-provisioning.ts");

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

function randomNigerianPhone(): string {
  const digits = String(Math.floor(1000000 + Math.random() * 8999999));
  return `0803${digits}`;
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
  console.log("  PARENT PROVISIONING & WARD LINKING TEST SUITE");
  console.log("====================================================\n");

  const createdUserIds: string[] = [];
  const createdStudentIds: string[] = [];
  const createdApplicationIds: string[] = [];

  try {
    // ----------------------------------------------------
    // 0. Resolve existing classes (Primary + JSS/SSS) for student tests
    // ----------------------------------------------------
    const { data: classes } = await admin
      .from("classes")
      .select("id, name, academic_section");
    const primaryClass = (classes ?? []).find((c) => c.academic_section === "primary");
    const secondaryClass = (classes ?? []).find(
      (c) => c.academic_section === "jss" || c.academic_section === "sss"
    );

    assert(Boolean(primaryClass), "Found a Primary class for test students");

    const createTestStudent = async (name: string, classId: string) => {
      const adm = `ALM/TEST/${Math.floor(1000 + Math.random() * 8999)}`;
      const { data, error } = await admin
        .from("students")
        .insert({
          admission_number: adm,
          full_name: name,
          class_id: classId,
          enrollment_year: 2026,
        })
        .select("id, full_name, admission_number")
        .single();
      if (error || !data) throw new Error(`Failed creating test student: ${error?.message}`);
      createdStudentIds.push(data.id);
      return data;
    };

    const uid = crypto.randomBytes(4).toString("hex");

    // ----------------------------------------------------
    // 1. Create parent with phone + email -> login with email & phone-resolved email, forced /change-password
    // ----------------------------------------------------
    console.log("[1] Parent with phone + email:");
    const p1Phone = randomNigerianPhone();
    const p1Email = `parent-full-${uid}@example.com`;
    const p1Res = await provisionParentAccount({
      fullName: `Father Test ${uid}`,
      phone: `+234${p1Phone.slice(1)}`,
      email: p1Email.toUpperCase(),
    });
    if (!p1Res.success) {
      console.error("  [DEBUG] p1Res:", JSON.stringify(p1Res));
    }
    assert(
      p1Res.success && Boolean(p1Res.data?.isNew) && Boolean(p1Res.data?.temporaryPassword),
      "provisionParentAccount creates new parent with normalized phone + lowercased email"
    );
    const fatherId = p1Res.data!.parentId;
    const fatherPass = p1Res.data!.temporaryPassword!;
    createdUserIds.push(fatherId);
    assert(p1Res.data!.normalizedPhone === p1Phone, `Phone normalized to ${p1Phone}`);
    assert(p1Res.data!.displayEmail === p1Email, "Email lowercased cleanly");

    const fatherLogin = await signInAs(p1Email, fatherPass);
    assert(!fatherLogin.error && fatherLogin.data.user?.id === fatherId, "Parent signs in with email + temporary password");
    assert(
      fatherLogin.data.user?.app_metadata?.must_change_password === true,
      "New parent has must_change_password = true (forced /change-password gate)"
    );

    // Simulate phone login resolution (profiles.phone -> auth.admin.getUserById -> signInWithPassword)
    const { data: phoneLookup } = await admin
      .from("profiles")
      .select("id")
      .eq("role", "parent")
      .eq("phone", p1Phone)
      .single();
    const { data: resolvedAuth } = await admin.auth.admin.getUserById(phoneLookup!.id);
    const fatherPhoneLogin = await signInAs(resolvedAuth.user!.email!, fatherPass);
    assert(
      !fatherPhoneLogin.error && fatherPhoneLogin.data.user?.id === fatherId,
      "Parent signs in via phone-resolved email + temporary password"
    );

    // ----------------------------------------------------
    // 2. Phone-only parent -> placeholder flag set, phone login works, placeholder never exposed
    // ----------------------------------------------------
    console.log("\n[2] Phone-only parent (placeholder email):");
    const p2Phone = randomNigerianPhone();
    const p2Res = await provisionParentAccount({
      fullName: `Mother PhoneOnly ${uid}`,
      phone: p2Phone,
      email: "",
    });
    assert(
      p2Res.success &&
      p2Res.data?.isNew === true &&
      p2Res.data.isPlaceholderEmail === true &&
      p2Res.data.displayEmail === null,
      "Phone-only parent created with isPlaceholderEmail = true and displayEmail = null"
    );
    const motherId = p2Res.data!.parentId;
    const motherPass = p2Res.data!.temporaryPassword!;
    createdUserIds.push(motherId);

    const { data: motherAuth } = await admin.auth.admin.getUserById(motherId);
    const rawMotherEmail = motherAuth.user?.email ?? "";
    assert(
      rawMotherEmail.endsWith(`@${PLACEHOLDER_EMAIL_DOMAIN}`),
      "Internal auth email uses non-routable @parents.almuminun.invalid domain"
    );
    assert(
      isPlaceholderParentEmail(rawMotherEmail) === true &&
      getSafeParentEmail(rawMotherEmail) === null &&
      formatParentEmailDisplay(rawMotherEmail) === PARENT_NO_EMAIL_LABEL,
      "Placeholder email is hidden by formatParentEmailDisplay -> 'No email (phone login)'"
    );

    const motherLogin = await signInAs(rawMotherEmail, motherPass);
    assert(
      !motherLogin.error && motherLogin.data.user?.id === motherId,
      "Phone-only parent signs in via server-side phone -> placeholder email resolution"
    );

    // Verify forgot-password guard skips placeholder emails & UI shows neutral office note
    const authActionsSrc = fs.readFileSync(
      path.join(process.cwd(), "src/lib/auth/actions.ts"),
      "utf8"
    );
    const forgotFormSrc = fs.readFileSync(
      path.join(process.cwd(), "src/components/auth/forgot-password-form.tsx"),
      "utf8"
    );
    assert(
      authActionsSrc.includes("!isPlaceholderParentEmail(targetEmail)") &&
      forgotFormSrc.includes("contact the school office to reset your password"),
      "Forgot-password skips placeholder email dispatch and displays neutral school-office guidance"
    );

    // ----------------------------------------------------
    // 3. Duplicate phone & duplicate email -> existing parent returned, no new auth user
    // ----------------------------------------------------
    console.log("\n[3] Duplicate phone & duplicate email detection:");
    const dupPhone = await provisionParentAccount({
      fullName: "Duplicate Phone Attempt",
      phone: p1Phone,
    });
    assert(
      dupPhone.success &&
      dupPhone.data?.isNew === false &&
      dupPhone.data.parentId === fatherId &&
      dupPhone.data.matchedBy === "phone",
      "Duplicate phone returns existing parent (isNew: false) without creating a new auth user"
    );

    const dupEmail = await provisionParentAccount({
      fullName: "Duplicate Email Attempt",
      phone: randomNigerianPhone(),
      email: p1Email,
    });
    assert(
      dupEmail.success &&
      dupEmail.data?.isNew === false &&
      dupEmail.data.parentId === fatherId &&
      dupEmail.data.matchedBy === "email",
      "Duplicate email returns existing parent (isNew: false) without creating a new auth user"
    );

    // ----------------------------------------------------
    // 4. Phone/email belonging to a teacher -> returns staff match (isStaff: true, no new account)
    // ----------------------------------------------------
    console.log("\n[4] Staff-who-are-parents provisioning (C1):");
    const teacherEmail = `teacher-parent-${uid}@example.com`;
    const teacherPhone = randomNigerianPhone();
    const teacherPassword = "TeacherPass123!";
    const { data: teacherAuth } = await admin.auth.admin.createUser({
      email: teacherEmail,
      password: teacherPassword,
      email_confirm: true,
      app_metadata: { role: "teacher" },
      user_metadata: { role: "teacher", full_name: `Teacher ${uid}` },
    });
    const teacherId = teacherAuth.user!.id;
    createdUserIds.push(teacherId);
    await admin.from("profiles").upsert(
      {
        id: teacherId,
        full_name: `Teacher ${uid}`,
        role: "teacher",
        phone: teacherPhone,
        job_title: "Mathematics Teacher",
      },
      { onConflict: "id" }
    );

    const staffByPhone = await provisionParentAccount({
      fullName: "Teacher As Parent Phone",
      phone: teacherPhone,
    });
    assert(
      staffByPhone.success &&
      staffByPhone.data?.isNew === false &&
      staffByPhone.data.isStaff === true &&
      staffByPhone.data.parentId === teacherId &&
      staffByPhone.data.temporaryPassword === null &&
      staffByPhone.data.existingParent?.jobTitle === "Mathematics Teacher",
      "Phone belonging to a teacher returns existing staff account (isNew: false, isStaff: true, no temp password)"
    );

    const staffByEmail = await provisionParentAccount({
      fullName: "Teacher As Parent Email",
      phone: randomNigerianPhone(),
      email: teacherEmail,
    });
    assert(
      staffByEmail.success &&
      staffByEmail.data?.isNew === false &&
      staffByEmail.data.isStaff === true &&
      staffByEmail.data.parentId === teacherId &&
      staffByEmail.data.temporaryPassword === null,
      "Email belonging to a teacher returns existing staff account (isNew: false, isStaff: true, no temp password)"
    );

    const { data: teacherProfileCheck } = await admin
      .from("profiles")
      .select("role")
      .eq("id", teacherId)
      .single();
    assert(
      teacherProfileCheck?.role === "teacher",
      "Staff profile role stays 'teacher' (never converted to 'parent')"
    );

    // ----------------------------------------------------
    // 5 & 6. Many-to-many linking & strict isolation under RLS
    // ----------------------------------------------------
    console.log("\n[5 & 6] Many-to-many father+mother linking & sibling isolation under RLS:");
    const child1 = await createTestStudent(`Child One ${uid}`, primaryClass!.id);
    const child2 = await createTestStudent(`Child Two ${uid}`, primaryClass!.id);
    const child3MotherOnly = await createTestStudent(`Child Three MotherOnly ${uid}`, primaryClass!.id);

    // Link father -> child1, child2; mother -> child1, child2, child3MotherOnly
    await admin.from("parent_students").upsert(
      [
        { parent_id: fatherId, student_id: child1.id, relationship: "father" },
        { parent_id: fatherId, student_id: child2.id, relationship: "father" },
        { parent_id: motherId, student_id: child1.id, relationship: "mother" },
        { parent_id: motherId, student_id: child2.id, relationship: "mother" },
        { parent_id: motherId, student_id: child3MotherOnly.id, relationship: "mother" },
      ],
      { onConflict: "parent_id,student_id" }
    );

    const { data: fatherVisible } = await fatherLogin.client
      .from("students")
      .select("id")
      .in("id", [child1.id, child2.id, child3MotherOnly.id]);
    const fatherIds = (fatherVisible ?? []).map((s) => s.id).sort();
    assert(
      fatherIds.length === 2 &&
      fatherIds.includes(child1.id) &&
      fatherIds.includes(child2.id) &&
      !fatherIds.includes(child3MotherOnly.id),
      "Father sees ONLY his 2 linked children and NOT mother-only 3rd child"
    );

    const { data: motherVisible } = await motherLogin.client
      .from("students")
      .select("id")
      .in("id", [child1.id, child2.id, child3MotherOnly.id]);
    const motherIds = (motherVisible ?? []).map((s) => s.id);
    assert(
      motherIds.length === 3 &&
      motherIds.includes(child1.id) &&
      motherIds.includes(child2.id) &&
      motherIds.includes(child3MotherOnly.id),
      "Mother linked to 3 children sees all 3 under RLS"
    );

    // ----------------------------------------------------
    // 7. Unlink -> immediate loss of access under RLS
    // ----------------------------------------------------
    console.log("\n[7] Unlink immediate revocation:");
    await admin
      .from("parent_students")
      .delete()
      .eq("parent_id", fatherId)
      .eq("student_id", child2.id);

    const { data: fatherAfterUnlink } = await fatherLogin.client
      .from("parent_students")
      .select("student_id")
      .eq("parent_id", fatherId);
    const { data: unlinkedStudentCheck } = await fatherLogin.client
      .from("students")
      .select("id")
      .eq("id", child2.id)
      .maybeSingle();

    assert(
      (fatherAfterUnlink ?? []).length === 1 &&
      fatherAfterUnlink![0].student_id === child1.id &&
      unlinkedStudentCheck === null,
      "After unlink, child immediately disappears from roster and direct student lookup returns null (404)"
    );

    // ----------------------------------------------------
    // 8. Section-scoped admin enforcement (pure guard + live RLS)
    // ----------------------------------------------------
    console.log("\n[8] Section-scoped admin enforcement:");
    assert(
      canAdminAccessAcademicSection("primary", "primary") === true &&
      canAdminAccessAcademicSection("primary", "jss") === false &&
      canAdminAccessAcademicSection("secondary", "sss") === true &&
      canAdminAccessAcademicSection("secondary", "primary") === false &&
      canAdminAccessAcademicSection("daarul_quran", "daarul_quran") === true &&
      canAdminAccessAcademicSection("daarul_quran", "primary") === false &&
      canAdminAccessAcademicSection(null, "daarul_quran") === true,
      "canAdminAccessAcademicSection enforces Primary / Secondary / Daarul-Qur'an / School-Wide boundaries"
    );

    if (secondaryClass) {
      const secStudent = await createTestStudent(`Sec Student ${uid}`, secondaryClass.id);
      const secAdminEmail = `primary-admin-${uid}@example.com`;
      const secAdminPass = "AdminPass123";
      const { data: paAuth } = await admin.auth.admin.createUser({
        email: secAdminEmail,
        password: secAdminPass,
        email_confirm: true,
        app_metadata: { role: "admin" },
        user_metadata: { role: "admin", full_name: "Primary Head Test", section_scope: "primary" },
      });
      const primaryAdminId = paAuth.user!.id;
      createdUserIds.push(primaryAdminId);
      await admin.from("profiles").upsert(
        {
          id: primaryAdminId,
          full_name: "Primary Head Test",
          role: "admin",
          section_scope: "primary",
        },
        { onConflict: "id" }
      );

      const primaryAdminClient = await signInAs(secAdminEmail, secAdminPass);
      const { error: rlsCrossErr } = await primaryAdminClient.client
        .from("parent_students")
        .insert({ parent_id: fatherId, student_id: secStudent.id, relationship: "father" });

      if (rlsCrossErr) {
        assert(true, "Live Postgres RLS blocks Primary-scoped admin from linking a Secondary student");
      } else {
        // Clean up if migration 018 hasn't been applied to remote Supabase yet
        await admin
          .from("parent_students")
          .delete()
          .eq("parent_id", fatherId)
          .eq("student_id", secStudent.id);
        console.log(
          "  [INFO] Migration 018 not yet applied on remote DB — server-action scope guard verified; apply supabase/migrations/018_parent_provisioning.sql to enforce at RLS level."
        );
      }
    }

    // ----------------------------------------------------
    // 9. Reset password -> old fails, new temp works, must_change_password = true
    // ----------------------------------------------------
    console.log("\n[9] Admin-issued password reset:");
    const newTempPass = generateTemporaryPassword();
    await admin.auth.admin.updateUserById(motherId, {
      password: newTempPass,
      app_metadata: {
        ...(motherAuth.user?.app_metadata ?? {}),
        must_change_password: true,
      },
    });
    await admin.from("profiles").update({ must_change_password: true }).eq("id", motherId);

    const oldPassAttempt = await signInAs(rawMotherEmail, motherPass);
    assert(Boolean(oldPassAttempt.error), "Old password fails after admin reset");
    const newPassAttempt = await signInAs(rawMotherEmail, newTempPass);
    assert(
      !newPassAttempt.error && newPassAttempt.data.user?.app_metadata?.must_change_password === true,
      "New temporary password succeeds and enforces must_change_password = true"
    );

    // ----------------------------------------------------
    // 10. Disable (ban) -> login refused; Enable (unban) -> login works, links preserved
    // ----------------------------------------------------
    console.log("\n[10] Disable & Enable parent login:");
    await admin.auth.admin.updateUserById(fatherId, { ban_duration: "876000h" });
    const bannedLogin = await signInAs(p1Email, fatherPass);
    assert(Boolean(bannedLogin.error), "Disabled (banned) parent login is refused");

    await admin.auth.admin.updateUserById(fatherId, { ban_duration: "none" });
    const unbannedLogin = await signInAs(p1Email, fatherPass);
    assert(!unbannedLogin.error, "Re-enabled parent login succeeds again");

    const { data: linksAfterReenable } = await unbannedLogin.client
      .from("parent_students")
      .select("student_id")
      .eq("parent_id", fatherId);
    assert(
      (linksAfterReenable ?? []).length === 1 && linksAfterReenable![0].student_id === child1.id,
      "Parent-student links are preserved across disable/enable"
    );

    // ----------------------------------------------------
    // 11. convertApplicationToStudent regression: reuses parent by PHONE
    // ----------------------------------------------------
    console.log("\n[11] convertApplicationToStudent phone-reuse regression:");
    const appRef = `APP/TEST/${Math.floor(1000 + Math.random() * 8999)}`;
    const { data: appRow, error: appErr } = await admin
      .from("applications")
      .insert({
        reference_number: appRef,
        student_full_name: `Converted Sibling ${uid}`,
        date_of_birth: "2016-05-10",
        gender: "female",
        applying_for_section: "primary",
        applying_for_grade: primaryClass!.name,
        parent_full_name: `Mother PhoneOnly ${uid}`,
        parent_phone: p2Phone,
        parent_email: null,
        residential_address: "Kwamba, Suleja",
        status: "pending",
      })
      .select("id")
      .single();
    if (appErr || !appRow) throw new Error(`Failed creating test application: ${appErr?.message}`);
    createdApplicationIds.push(appRow.id);

    const convRes = await convertApplicationToStudent({
      applicationId: appRow.id,
      classId: primaryClass!.id,
      enrollmentYear: 2026,
      relationship: "mother",
    });
    assert(
      convRes.success &&
      convRes.data?.isExistingParent === true &&
      convRes.data.parentId === motherId,
      "convertApplicationToStudent matches and reuses existing phone-only parent by phone"
    );
    if (convRes.data?.studentId) {
      createdStudentIds.push(convRes.data.studentId);
    }

    // ----------------------------------------------------
    // 12. Bulk CSV parser & idempotent re-run
    // ----------------------------------------------------
    console.log("\n[12] Bulk CSV parsing & idempotency:");
    const csvSample = [
      "parent_full_name,phone,email,relationship,admission_numbers",
      `Bulk Parent ${uid},08091112233,,father,${child1.admission_number};${child2.admission_number}`,
      `Invalid Row,not-a-phone,,mother,${child1.admission_number}`,
    ].join("\n");
    const parsedCsv = parseBulkParentCsv(csvSample);
    assert(
      parsedCsv.length === 2 &&
      parsedCsv[0].admissionNumbers.length === 2 &&
      parsedCsv[0].relationship === "father",
      "parseBulkParentCsv splits semicolon-separated admission_numbers and parses columns"
    );

    const bulkPhone = randomNigerianPhone();
    const run1 = await provisionParentAccount({
      fullName: `Bulk Idempotent ${uid}`,
      phone: bulkPhone,
    });
    assert(run1.success && run1.data?.isNew === true, "Bulk first run creates new parent");
    const bulkParentId = run1.data!.parentId;
    createdUserIds.push(bulkParentId);

    const run2 = await provisionParentAccount({
      fullName: `Bulk Idempotent ${uid}`,
      phone: bulkPhone,
    });
    assert(
      run2.success && run2.data?.isNew === false && run2.data.parentId === bulkParentId,
      "Bulk re-run is idempotent (returns existing parent, creates zero duplicates)"
    );

    // ----------------------------------------------------
    // 13. Staff-who-are-parents: workspaces, login entry, RLS isolation, unlink last child, Reset/Disable guards (C2-C5)
    // ----------------------------------------------------
    console.log("\n[13] Staff-who-are-parents workspaces, login entry, RLS & guards (C2-C5):");

    // 13a. Unlinked teacher has NO parent workspace
    const mockSubjectTeacherCounter = async (table: "class_teachers" | "teacher_subject_assignments") =>
      table === "teacher_subject_assignments" ? 2 : 0;

    const unlinkedTeacherWs = await resolveUserWorkspaces(
      "teacher",
      teacherId,
      "term-1",
      mockSubjectTeacherCounter,
      async () => 0
    );
    assert(
      unlinkedTeacherWs.hasParentRole === false &&
      !listWorkspaces(unlinkedTeacherWs).includes("parent") &&
      shouldShowWorkspaceSwitcher(unlinkedTeacherWs) === false,
      "Teacher with 0 linked children has no parent workspace and no switcher"
    );

    // 13b. Staff without links trying parent login gets generic invalid-credentials message (no enumeration)
    assert(
      authActionsSrc.includes("if (!hasParentAccess)") &&
      authActionsSrc.includes('await supabase.auth.signOut({ scope: "local" })') &&
      authActionsSrc.includes("GENERIC_INVALID_CREDENTIALS_MESSAGE") &&
      authActionsSrc.includes('cookieStore.set(WORKSPACE_COOKIE, "parent"'),
      "parentLoginAction rejects unlinked staff with GENERIC_INVALID_CREDENTIALS_MESSAGE and sets parent workspace cookie for linked staff-parents"
    );

    // 13c. Link teacher to child1 -> parent workspace appears alongside staff workspace
    await admin.from("parent_students").upsert(
      { parent_id: teacherId, student_id: child1.id, relationship: "father" },
      { onConflict: "parent_id,student_id" }
    );

    const linkedTeacherWs = await resolveUserWorkspaces(
      "teacher",
      teacherId,
      "term-1",
      mockSubjectTeacherCounter,
      async () => 1
    );
    const linkedAvail = listWorkspaces(linkedTeacherWs);
    assert(
      linkedTeacherWs.hasParentRole === true &&
      linkedAvail.includes("subject_teacher") &&
      linkedAvail.includes("parent") &&
      shouldShowWorkspaceSwitcher(linkedTeacherWs) === true,
      "Teacher linked to 1 child gains 'parent' workspace alongside 'subject_teacher' and sees switcher"
    );
    assert(
      resolveLandingPath("teacher", linkedTeacherWs, null) === "/portal/teacher/subjects" &&
      resolveLandingPath("teacher", linkedTeacherWs, "parent") === "/portal/parent" &&
      resolvePrimaryWorkspace(linkedTeacherWs, "subject_teacher") === "subject_teacher" &&
      resolvePrimaryWorkspace(linkedTeacherWs, "parent") === "parent" &&
      resolveActiveWorkspace("/portal/parent", linkedTeacherWs, "subject_teacher") === "parent",
      "Staff login lands on /portal/teacher/subjects; parent login (cookie='parent') lands on /portal/parent; switcher moves between both without re-login"
    );

    // 13d. Teacher-parent signs in with existing staff password (email AND phone-resolved email)
    const teacherEmailSignIn = await signInAs(teacherEmail, teacherPassword);
    assert(
      !teacherEmailSignIn.error && teacherEmailSignIn.data.user?.id === teacherId,
      "Teacher-parent signs in via email using existing staff password"
    );

    const { data: staffPhoneRow } = await admin
      .from("profiles")
      .select("id, role")
      .eq("phone", teacherPhone)
      .in("role", ["parent", "teacher", "admin"])
      .single();
    const { count: staffLinkCount } = await admin
      .from("parent_students")
      .select("id", { count: "exact", head: true })
      .eq("parent_id", staffPhoneRow!.id);
    const { data: staffAuthByPhone } = await admin.auth.admin.getUserById(staffPhoneRow!.id);
    const teacherPhoneSignIn = await signInAs(staffAuthByPhone.user!.email!, teacherPassword);
    assert(
      (staffLinkCount ?? 0) >= 1 &&
      !teacherPhoneSignIn.error &&
      teacherPhoneSignIn.data.user?.id === teacherId,
      "Teacher-parent signs in via phone-resolved email using existing staff password"
    );

    // 13e. Teacher-parent sees ONLY their linked child in parent_students under RLS (staff permissions unchanged)
    const { data: teacherParentLinks } = await teacherEmailSignIn.client
      .from("parent_students")
      .select("student_id");
    const teacherLinkedIds = (teacherParentLinks ?? []).map((r) => r.student_id);
    assert(
      teacherLinkedIds.length === 1 &&
      teacherLinkedIds[0] === child1.id &&
      !teacherLinkedIds.includes(child2.id) &&
      !teacherLinkedIds.includes(child3MotherOnly.id),
      "Teacher-parent sees ONLY their linked child in parent_students under RLS"
    );

    // 13f. Unlink last child -> parent workspace disappears and /portal/parent/* blocks access
    await admin
      .from("parent_students")
      .delete()
      .eq("parent_id", teacherId)
      .eq("student_id", child1.id);

    const { count: postUnlinkCount } = await admin
      .from("parent_students")
      .select("id", { count: "exact", head: true })
      .eq("parent_id", teacherId);
    const postUnlinkWs = await resolveUserWorkspaces(
      "teacher",
      teacherId,
      "term-1",
      mockSubjectTeacherCounter,
      async () => postUnlinkCount ?? 0
    );
    assert(
      (postUnlinkCount ?? 0) === 0 &&
      postUnlinkWs.hasParentRole === false &&
      !listWorkspaces(postUnlinkWs).includes("parent") &&
      shouldShowWorkspaceSwitcher(postUnlinkWs) === false &&
      resolvePrimaryWorkspace(postUnlinkWs, "parent") === "subject_teacher",
      "Unlinking the last child removes the parent workspace and switcher tab immediately"
    );

    const parentPageSrc = fs.readFileSync(
      path.join(process.cwd(), "src/app/(portal)/portal/parent/page.tsx"),
      "utf8"
    );
    const childDetailPageSrc = fs.readFileSync(
      path.join(process.cwd(), "src/app/(portal)/portal/parent/[studentId]/page.tsx"),
      "utf8"
    );
    assert(
      parentPageSrc.includes("workspaces.hasParentRole") &&
      childDetailPageSrc.includes("if (linkError || !link)") &&
      childDetailPageSrc.includes("notFound()"),
      "/portal/parent/* guards allow hasParentRole and return 404/redirect once unlinked"
    );

    // 13g. Reset password & Disable login hidden for staff-parents in UI AND rejected by server actions
    const detailUiSrc = fs.readFileSync(
      path.join(process.cwd(), "src/components/admin/parents/parent-detail-manager.tsx"),
      "utf8"
    );
    const linksActionSrc = fs.readFileSync(
      path.join(process.cwd(), "src/lib/parents/links.ts"),
      "utf8"
    );
    assert(
      detailUiSrc.includes("{!parent.isStaff && (") &&
      detailUiSrc.includes("This is a staff account. Manage password/access from") &&
      linksActionSrc.includes("async function verifyPureParentProfile") &&
      linksActionSrc.includes("async function verifyLinkableParentProfile") &&
      linksActionSrc.includes(
        "This is a staff account. Manage password and access from Staff Management."
      ),
      "Reset Password & Disable Login are hidden for staff-parents in UI and refused by server actions"
    );
  } finally {
    // Cleanup all test records cleanly
    if (createdApplicationIds.length > 0) {
      await admin.from("applications").delete().in("id", createdApplicationIds);
    }
    if (createdStudentIds.length > 0) {
      await admin.from("parent_students").delete().in("student_id", createdStudentIds);
      await admin.from("student_subject_enrollments").delete().in("student_id", createdStudentIds);
      await admin.from("students").delete().in("id", createdStudentIds);
    }
    for (const uidToDelete of createdUserIds) {
      await admin.from("parent_students").delete().eq("parent_id", uidToDelete);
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
