import * as fs from "fs";
import * as path from "path";
import {
  computeStaffAssignmentSummary,
  formatAcademicSection,
  formatAdminScope,
  formatRoleLabel,
  formatTermName,
} from "../src/lib/portal/profile";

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

console.log("=== Staff Profile & Branded 404 Test Suite ===\n");

// 1. Formatting helpers
assert(formatAcademicSection("primary") === "Primary & Nursery", "formatAcademicSection(primary)");
assert(formatAcademicSection("jss") === "Junior Secondary (JSS)", "formatAcademicSection(jss)");
assert(formatAcademicSection("sss") === "Senior Secondary (SSS)", "formatAcademicSection(sss)");
assert(formatAcademicSection("daarul_quran") === "Daarul-Qur'an", "formatAcademicSection(daarul_quran)");
assert(formatAcademicSection(null) === "—", "formatAcademicSection(null) returns dash");

assert(
  formatAdminScope("primary") === "Primary Section (Head of Primary)",
  "formatAdminScope(primary)"
);
assert(
  formatAdminScope("secondary") === "Secondary Section (Principal — JSS & SSS)",
  "formatAdminScope(secondary)"
);
assert(
  formatAdminScope("daarul_quran") === "Daarul-Qur'an Section (Head of Daarul-Qur'an)",
  "formatAdminScope(daarul_quran)"
);
assert(
  formatAdminScope(null) === "Full Access (All Sections)",
  "formatAdminScope(null) returns Full Access"
);

assert(formatTermName("first") === "1st Term", "formatTermName(first)");
assert(formatTermName("second") === "2nd Term", "formatTermName(second)");
assert(formatTermName("third") === "3rd Term", "formatTermName(third)");
assert(formatTermName(null) === "—", "formatTermName(null) returns dash");

assert(formatRoleLabel("admin") === "Administrator", "formatRoleLabel(admin)");
assert(formatRoleLabel("teacher") === "Teacher", "formatRoleLabel(teacher)");
assert(formatRoleLabel("parent") === "Parent / Guardian", "formatRoleLabel(parent)");

// 2. Assignment status computation
const assignedTeacher = computeStaffAssignmentSummary({
  role: "teacher",
  hasActiveTerm: true,
  formMasterCount: 1,
  subjectAssignmentCount: 3,
});
assert(
  assignedTeacher.status === "assigned" &&
    assignedTeacher.badgeLabel === "Assigned" &&
    assignedTeacher.totalTeachingAssignments === 4 &&
    assignedTeacher.description.includes("Form Master for 1 class") &&
    assignedTeacher.description.includes("Subject Teacher for 3 subjects"),
  "computeStaffAssignmentSummary: teacher with Form Master + Subject assignments"
);

const unassignedTeacher = computeStaffAssignmentSummary({
  role: "teacher",
  hasActiveTerm: true,
  formMasterCount: 0,
  subjectAssignmentCount: 0,
});
assert(
  unassignedTeacher.status === "unassigned" &&
    unassignedTeacher.badgeLabel === "Not Yet Assigned" &&
    unassignedTeacher.totalTeachingAssignments === 0,
  "computeStaffAssignmentSummary: unassigned teacher"
);

const noTermTeacher = computeStaffAssignmentSummary({
  role: "teacher",
  hasActiveTerm: false,
  formMasterCount: 0,
  subjectAssignmentCount: 0,
});
assert(
  noTermTeacher.status === "no_active_term" && noTermTeacher.badgeLabel === "No Active Term",
  "computeStaffAssignmentSummary: teacher with no active term"
);

const adminOnly = computeStaffAssignmentSummary({
  role: "admin",
  hasActiveTerm: true,
  formMasterCount: 0,
  subjectAssignmentCount: 0,
});
assert(
  adminOnly.status === "admin_only" && adminOnly.badgeLabel === "Administrative Role",
  "computeStaffAssignmentSummary: admin without teaching duties"
);

const dualRoleAdmin = computeStaffAssignmentSummary({
  role: "admin",
  hasActiveTerm: true,
  formMasterCount: 1,
  subjectAssignmentCount: 2,
});
assert(
  dualRoleAdmin.status === "assigned" &&
    dualRoleAdmin.badgeLabel === "Admin + Assigned" &&
    dualRoleAdmin.totalTeachingAssignments === 3,
  "computeStaffAssignmentSummary: dual-role admin with teaching assignments"
);

const parentSummary = computeStaffAssignmentSummary({
  role: "parent",
  hasActiveTerm: true,
  formMasterCount: 0,
  subjectAssignmentCount: 0,
});
assert(
  parentSummary.status === "parent" && parentSummary.badgeLabel === "Parent Account",
  "computeStaffAssignmentSummary: parent role"
);

// 3. File existence & structural wiring checks
const rootNotFound = path.join(process.cwd(), "src/app/not-found.tsx");
const marketingNotFound = path.join(process.cwd(), "src/app/(marketing)/not-found.tsx");
const portalNotFound = path.join(process.cwd(), "src/app/(portal)/portal/not-found.tsx");
const notFoundView = path.join(process.cwd(), "src/components/shared/not-found-view.tsx");
const profilePage = path.join(process.cwd(), "src/app/(portal)/portal/profile/page.tsx");
const portalHeader = path.join(process.cwd(), "src/components/portal/portal-header.tsx");
const portalSidebar = path.join(process.cwd(), "src/components/portal/portal-sidebar.tsx");

assert(
  fs.existsSync(rootNotFound) &&
    fs.existsSync(marketingNotFound) &&
    fs.existsSync(portalNotFound) &&
    fs.existsSync(notFoundView),
  "All branded 404 files exist (root, marketing, portal, shared view)"
);

const notFoundViewSrc = fs.readFileSync(notFoundView, "utf8");
assert(
  notFoundViewSrc.includes("ERROR 404") &&
    notFoundViewSrc.includes("الصفحة غير موجودة") &&
    notFoundViewSrc.includes("/brand-logo.png"),
  "NotFoundView renders Al-Mu'minun branding and bilingual 404 heading"
);

assert(fs.existsSync(profilePage), "/portal/profile page exists");
const profilePageSrc = fs.readFileSync(profilePage, "utf8");
const profileServerSrc = fs.readFileSync(
  path.join(process.cwd(), "src/lib/portal/profile.server.ts"),
  "utf8"
);
assert(
  profilePageSrc.includes("requireAuth") &&
    profilePageSrc.includes("getStaffProfileData") &&
    profileServerSrc.includes("class_teachers") &&
    profileServerSrc.includes("teacher_subject_assignments"),
  "/portal/profile enforces auth and loads Form Master & Subject Teacher assignments via shared getStaffProfileData"
);

const headerSrc = fs.readFileSync(portalHeader, "utf8");
assert(
  headerSrc.includes('href="/portal/profile"') &&
    headerSrc.includes("<DropdownMenuGroup>") &&
    headerSrc.includes('href="/portal/settings"') &&
    headerSrc.includes("signOutAction"),
  "PortalHeader links avatar to /portal/profile, wraps DropdownMenuLabel in DropdownMenuGroup, and keeps settings/signOut"
);

const sidebarSrc = fs.readFileSync(portalSidebar, "utf8");
assert(
  sidebarSrc.includes('href="/portal/profile"') && sidebarSrc.includes('href="/portal/settings"'),
  "PortalSidebar exposes both /portal/profile and /portal/settings under Account"
);

console.log(`\nResults: ${passed} passed, ${failed} failed.`);
if (failed > 0) {
  process.exit(1);
}
