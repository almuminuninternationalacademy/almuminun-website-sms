import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  UNASSIGNED_TEACHER_HREF,
  WORKSPACE_META,
  getNavItemsForWorkspace,
  getSidebarNav,
  getWorkspaceForPath,
  listWorkspaces,
  resolveActiveWorkspace,
  resolveAdminGuardRedirect,
  resolveAuthenticatedLoginRedirect,
  resolveLandingPath,
  resolvePrimaryWorkspace,
  resolveTeachingLandingPath,
  resolveUserWorkspaces,
  shouldShowWorkspaceSwitcher,
  type AssignmentCounter,
  type UserWorkspaces,
} from "../src/lib/portal/workspaces";
import { WorkspaceTabs } from "../src/components/portal/workspace-switcher";

async function runTests() {
  console.log("==================================================");
  console.log("  AL-MUMINUN MULTI-ROLE WORKSPACE TEST SUITE      ");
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

  function makeCounter(fmCount: number, stCount: number): AssignmentCounter {
    return async (table) => (table === "class_teachers" ? fmCount : stCount);
  }

  // ----------------------------------------------------
  // GROUP 1: Active-Role Discovery (All 6 Edge Cases)
  // ----------------------------------------------------
  console.log("\n[Group 1] Active-Role Discovery (resolveUserWorkspaces):");

  const adminOnly = await resolveUserWorkspaces("admin", "u-admin", "term-1", makeCounter(0, 0));
  assert(
    adminOnly.hasAdminRole && !adminOnly.hasFormMasterRole && !adminOnly.hasSubjectTeacherRole,
    "Edge Case 1: Admin-only user resolves { admin: true, fm: false, st: false }"
  );

  const stOnly = await resolveUserWorkspaces("teacher", "u-st", "term-1", makeCounter(0, 3));
  assert(
    !stOnly.hasAdminRole && !stOnly.hasFormMasterRole && stOnly.hasSubjectTeacherRole,
    "Edge Case 2: Teacher with only Subject Teacher assignments resolves { admin: false, fm: false, st: true }"
  );

  const fmOnly = await resolveUserWorkspaces("teacher", "u-fm", "term-1", makeCounter(1, 0));
  assert(
    !fmOnly.hasAdminRole && fmOnly.hasFormMasterRole && !fmOnly.hasSubjectTeacherRole,
    "Edge Case 3: Teacher with only Form Master assignment resolves { admin: false, fm: true, st: false }"
  );

  const fmAndSt = await resolveUserWorkspaces("teacher", "u-both", "term-1", makeCounter(1, 4));
  assert(
    !fmAndSt.hasAdminRole && fmAndSt.hasFormMasterRole && fmAndSt.hasSubjectTeacherRole,
    "Edge Case 4: Teacher with both FM and ST resolves { admin: false, fm: true, st: true }"
  );

  const unassignedTeacher = await resolveUserWorkspaces("teacher", "u-none", "term-1", makeCounter(0, 0));
  assert(
    !unassignedTeacher.hasAdminRole &&
      !unassignedTeacher.hasFormMasterRole &&
      !unassignedTeacher.hasSubjectTeacherRole,
    "Edge Case 5: Provisioned teacher with zero assignments resolves all false"
  );

  const tripleRole = await resolveUserWorkspaces("admin", "u-principal", "term-1", makeCounter(1, 2));
  assert(
    tripleRole.hasAdminRole && tripleRole.hasFormMasterRole && tripleRole.hasSubjectTeacherRole,
    "Edge Case 6a: Admin + Form Master + Subject Teacher resolves all three true"
  );

  const adminAndFm = await resolveUserWorkspaces("admin", "u-admin-fm", "term-1", makeCounter(1, 0));
  assert(
    adminAndFm.hasAdminRole && adminAndFm.hasFormMasterRole && !adminAndFm.hasSubjectTeacherRole,
    "Edge Case 6b: Admin + Form Master resolves { admin: true, fm: true, st: false }"
  );

  const adminAndSt = await resolveUserWorkspaces("admin", "u-admin-st", "term-1", makeCounter(0, 2));
  assert(
    adminAndSt.hasAdminRole && !adminAndSt.hasFormMasterRole && adminAndSt.hasSubjectTeacherRole,
    "Edge Case 6c: Admin + Subject Teacher resolves { admin: true, fm: false, st: true }"
  );

  const noActiveTerm = await resolveUserWorkspaces("teacher", "u-both", null, makeCounter(2, 5));
  assert(
    !noActiveTerm.hasFormMasterRole && !noActiveTerm.hasSubjectTeacherRole,
    "When no active term is configured, teaching workspaces resolve false without querying"
  );

  const parentAccount = await resolveUserWorkspaces("parent", "u-parent", "term-1", makeCounter(1, 1));
  assert(
    !parentAccount.hasAdminRole && !parentAccount.hasFormMasterRole && !parentAccount.hasSubjectTeacherRole,
    "Parent account never resolves staff workspaces"
  );

  // ----------------------------------------------------
  // GROUP 2: Workspace Tab Switcher Visibility & Markup
  // ----------------------------------------------------
  console.log("\n[Group 2] Workspace Tab Switcher Visibility & Rendering:");

  assert(!shouldShowWorkspaceSwitcher(adminOnly), "Switcher hidden for Admin-only user");
  assert(!shouldShowWorkspaceSwitcher(stOnly), "Switcher hidden for Subject-Teacher-only user");
  assert(!shouldShowWorkspaceSwitcher(fmOnly), "Switcher hidden for Form-Master-only user");
  assert(!shouldShowWorkspaceSwitcher(unassignedTeacher), "Switcher hidden for unassigned teacher");

  assert(
    renderToStaticMarkup(React.createElement(WorkspaceTabs, { workspaces: adminOnly, activeWorkspace: "admin" })) === "",
    "WorkspaceTabs renders empty markup for Admin-only user"
  );
  assert(
    renderToStaticMarkup(React.createElement(WorkspaceTabs, { workspaces: stOnly, activeWorkspace: "subject_teacher" })) === "",
    "WorkspaceTabs renders empty markup for Subject-Teacher-only user"
  );
  assert(
    renderToStaticMarkup(React.createElement(WorkspaceTabs, { workspaces: fmOnly, activeWorkspace: "form_master" })) === "",
    "WorkspaceTabs renders empty markup for Form-Master-only user"
  );
  assert(
    renderToStaticMarkup(React.createElement(WorkspaceTabs, { workspaces: unassignedTeacher, activeWorkspace: null })) === "",
    "WorkspaceTabs renders empty markup for unassigned teacher"
  );

  assert(shouldShowWorkspaceSwitcher(fmAndSt), "Switcher shown for Teacher holding FM + ST");
  assert(
    JSON.stringify(listWorkspaces(fmAndSt)) === JSON.stringify(["form_master", "subject_teacher"]),
    "Teacher with FM + ST lists exactly [form_master, subject_teacher]"
  );
  const twoTabHtml = renderToStaticMarkup(
    React.createElement(WorkspaceTabs, { workspaces: fmAndSt, activeWorkspace: "form_master" })
  );
  assert(
    twoTabHtml.includes("Form Master") &&
      twoTabHtml.includes("Subject Teacher") &&
      !twoTabHtml.includes(">Admin<"),
    "WorkspaceTabs for FM + ST renders Form Master and Subject Teacher tabs, not Admin"
  );

  assert(shouldShowWorkspaceSwitcher(tripleRole), "Switcher shown for Admin + FM + ST");
  assert(
    JSON.stringify(listWorkspaces(tripleRole)) ===
      JSON.stringify(["admin", "form_master", "subject_teacher"]),
    "Admin + FM + ST lists [admin, form_master, subject_teacher] in canonical order"
  );
  const threeTabHtml = renderToStaticMarkup(
    React.createElement(WorkspaceTabs, { workspaces: tripleRole, activeWorkspace: "form_master" })
  );
  assert(
    threeTabHtml.includes(">Admin<") &&
      threeTabHtml.includes("Form Master") &&
      threeTabHtml.includes("Subject Teacher") &&
      threeTabHtml.includes('data-workspace="form_master" aria-current="page"'),
    "WorkspaceTabs for Admin + FM + ST renders all 3 tabs and marks active tab with aria-current"
  );

  // ----------------------------------------------------
  // GROUP 3: Sidebar Regrouping & Link Scoping
  // ----------------------------------------------------
  console.log("\n[Group 3] Sidebar Link Scoping per Active Workspace:");

  const adminNav = getSidebarNav("admin", "admin");
  assert(adminNav.links.length === 10, "Admin workspace sidebar has all 10 admin links");
  assert(
    adminNav.links.every((l) => l.href.startsWith("/portal/admin")),
    "Admin workspace sidebar contains only /portal/admin* links"
  );

  const fmNav = getSidebarNav("teacher", "form_master");
  const fmHrefs = fmNav.links.map((l) => l.href);
  assert(
    JSON.stringify(fmHrefs) ===
      JSON.stringify([
        "/portal/teacher/homeroom",
        "/portal/teacher/attendance",
        "/portal/teacher/enrollments",
        "/portal/teacher/remarks",
      ]),
    "Form Master sidebar scopes strictly to Homeroom Overview, Attendance, Enrollments, and Remarks"
  );
  assert(
    !fmHrefs.includes("/portal/teacher/scores") && !fmHrefs.some((h) => h.startsWith("/portal/admin")),
    "Form Master sidebar excludes Scoresheet and Admin links"
  );

  const stNav = getSidebarNav("teacher", "subject_teacher");
  const stHrefs = stNav.links.map((l) => l.href);
  assert(
    JSON.stringify(stHrefs) ===
      JSON.stringify(["/portal/teacher/subjects", "/portal/teacher/scores"]),
    "Subject Teacher sidebar scopes strictly to Assigned Subjects Overview and CA & Exam Scoresheets"
  );
  assert(
    !stHrefs.includes("/portal/teacher/attendance") &&
      !stHrefs.includes("/portal/teacher/enrollments") &&
      !stHrefs.includes("/portal/teacher/remarks"),
    "Subject Teacher sidebar excludes all Form Master links (Attendance, Enrollments, Remarks)"
  );

  const unassignedNav = getSidebarNav("teacher", null);
  assert(
    unassignedNav.links.length === 1 && unassignedNav.links[0].href === UNASSIGNED_TEACHER_HREF,
    "Unassigned teacher sidebar shows only Teacher Overview, hiding both FM and ST links"
  );

  assert(
    getNavItemsForWorkspace("admin").length === 10 &&
      getNavItemsForWorkspace("form_master").length === 4 &&
      getNavItemsForWorkspace("subject_teacher").length === 2,
    "getNavItemsForWorkspace returns exact link counts (10 Admin, 4 FM, 2 ST)"
  );

  // ----------------------------------------------------
  // GROUP 4: Routing, Tie-Break & Remembered Workspace
  // ----------------------------------------------------
  console.log("\n[Group 4] Routing, Tie-Break & Remembered Workspace:");

  assert(
    resolveLandingPath("admin", adminOnly, null) === "/portal/admin",
    "Admin-only lands on /portal/admin"
  );
  assert(
    resolveLandingPath("teacher", fmOnly, null) === "/portal/teacher/homeroom",
    "Form-Master-only lands on /portal/teacher/homeroom"
  );
  assert(
    resolveLandingPath("teacher", stOnly, null) === "/portal/teacher/subjects",
    "Subject-Teacher-only lands on /portal/teacher/subjects"
  );
  assert(
    resolveLandingPath("teacher", fmAndSt, null) === "/portal/teacher/homeroom",
    "Tie-break: Teacher with both FM and ST (no cookie) lands on Form Master (/portal/teacher/homeroom)"
  );
  assert(
    resolveLandingPath("teacher", fmAndSt, "subject_teacher") === "/portal/teacher/subjects",
    "Teacher with both FM and ST remembers lastActive=subject_teacher (/portal/teacher/subjects)"
  );
  assert(
    resolveLandingPath("admin", tripleRole, null) === "/portal/admin",
    "Admin + FM + ST (no cookie) lands on primary workspace /portal/admin"
  );
  assert(
    resolveLandingPath("admin", tripleRole, "form_master") === "/portal/teacher/homeroom",
    "Principal (Admin + FM + ST) who last worked in Form Master lands on /portal/teacher/homeroom"
  );
  assert(
    resolveLandingPath("admin", tripleRole, "subject_teacher") === "/portal/teacher/subjects",
    "Principal (Admin + FM + ST) who last worked in Subject Teacher lands on /portal/teacher/subjects"
  );
  assert(
    resolveLandingPath("teacher", stOnly, "form_master") === "/portal/teacher/subjects",
    "Stale cookie for a role the user does not hold is ignored and falls back to held workspace"
  );
  assert(
    resolveLandingPath("teacher", unassignedTeacher, "form_master") === UNASSIGNED_TEACHER_HREF,
    "Provisioned teacher with zero assignments lands on /portal/teacher ('not yet assigned' screen)"
  );
  assert(
    resolveLandingPath("parent", parentAccount, "admin") === "/portal/parent",
    "Parent always lands on /portal/parent regardless of cookie"
  );

  // Active workspace derivation from current URL
  assert(
    getWorkspaceForPath("/portal/teacher/attendance") === "form_master" &&
      getWorkspaceForPath("/portal/teacher/enrollments") === "form_master" &&
      getWorkspaceForPath("/portal/teacher/remarks") === "form_master" &&
      getWorkspaceForPath("/portal/teacher/homeroom") === "form_master",
    "Form Master paths map to form_master workspace"
  );
  assert(
    getWorkspaceForPath("/portal/teacher/scores") === "subject_teacher" &&
      getWorkspaceForPath("/portal/teacher/subjects") === "subject_teacher",
    "Subject Teacher paths map to subject_teacher workspace"
  );
  assert(
    resolveActiveWorkspace("/portal/teacher/scores", tripleRole, "admin") === "subject_teacher",
    "Visiting /portal/teacher/scores activates subject_teacher workspace tab for dual-role admin"
  );
  assert(
    resolveActiveWorkspace("/portal/teacher/attendance", stOnly, null) === "subject_teacher",
    "If ST-only user visits an FM URL directly, active sidebar stays scoped to subject_teacher"
  );
  assert(
    resolvePrimaryWorkspace(unassignedTeacher, null) === null &&
      resolveTeachingLandingPath(unassignedTeacher, null) === null,
    "Unassigned teacher resolves null primary and teaching workspace"
  );
  assert(
    resolveTeachingLandingPath(tripleRole, "subject_teacher") === WORKSPACE_META.subject_teacher.homeHref,
    "resolveTeachingLandingPath honors remembered teaching tab for Admin+FM+ST"
  );

  // ----------------------------------------------------
  // GROUP 5: Route Guards (/portal/admin/* vs Teacher Routes)
  // ----------------------------------------------------
  console.log("\n[Group 5] Route Guards (/portal/admin/* vs Form Master & Subject Teacher Routes):");

  assert(
    resolveAdminGuardRedirect("/portal/admin", "teacher") === "/portal/teacher" &&
      resolveAdminGuardRedirect("/portal/admin/teachers", "teacher") === "/portal/teacher" &&
      resolveAdminGuardRedirect("/portal/admin/reports", "teacher") === "/portal/teacher",
    "/portal/admin/* guard blocks teacher and redirects to /portal/teacher"
  );
  assert(
    resolveAdminGuardRedirect("/portal/admin", "parent") === "/portal/parent",
    "/portal/admin/* guard blocks parent and redirects to /portal/parent"
  );
  assert(
    resolveAdminGuardRedirect("/portal/admin", "admin") === null &&
      resolveAdminGuardRedirect("/portal/admin/classes", "admin") === null,
    "/portal/admin/* guard allows admin"
  );
  assert(
    resolveAdminGuardRedirect("/portal/teacher/homeroom", "admin") === null &&
      resolveAdminGuardRedirect("/portal/teacher/attendance", "admin") === null &&
      resolveAdminGuardRedirect("/portal/teacher/enrollments", "admin") === null &&
      resolveAdminGuardRedirect("/portal/teacher/remarks", "admin") === null &&
      resolveAdminGuardRedirect("/portal/teacher/subjects", "admin") === null &&
      resolveAdminGuardRedirect("/portal/teacher/scores", "admin") === null,
    "Admin remains completely unblocked on all Form Master and Subject Teacher routes"
  );
  assert(
    resolveAuthenticatedLoginRedirect("admin") === "/portal" &&
      resolveAuthenticatedLoginRedirect("teacher") === "/portal" &&
      resolveAuthenticatedLoginRedirect("parent") === "/portal/parent",
    "/login redirect sends staff to /portal (for workspace resolution) and parents to /portal/parent"
  );

  const _checkexhaustive: UserWorkspaces = tripleRole;
  void _checkexhaustive;

  console.log("\n==================================================");
  console.log(`Test Results: ${passed} Passed, ${failed} Failed`);
  console.log("==================================================");

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error("Unexpected test error:", err);
  process.exit(1);
});
