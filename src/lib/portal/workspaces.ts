/**
 * Multi-role workspace model (pure, framework-free so it is unit-testable).
 *
 * A single staff account can hold several functional roles at once:
 *   - Admin            → profiles.role = 'admin'
 *   - Form Master      → ≥1 class_teachers row for the active term
 *   - Subject Teacher  → ≥1 teacher_subject_assignments row for the active term
 *
 * Each held role is surfaced as a "workspace" with its own scoped sidebar.
 * Access control itself stays in RLS + server actions; this module only decides
 * what navigation a user is shown and where they land.
 */

export type WorkspaceId = "admin" | "form_master" | "subject_teacher" | "parent";

export interface UserWorkspaces {
  hasAdminRole: boolean;
  hasFormMasterRole: boolean;
  hasSubjectTeacherRole: boolean;
  hasParentRole?: boolean;
}

export type StaffRole = "admin" | "teacher" | "parent";

/**
 * Display + tie-break order. Admin first; Form Master before Subject Teacher;
 * Parent ("My Children") derived from ≥1 row in parent_students.
 */
export const WORKSPACE_ORDER: readonly WorkspaceId[] = [
  "admin",
  "form_master",
  "subject_teacher",
  "parent",
];

export const WORKSPACE_META: Record<WorkspaceId, { label: string; homeHref: string }> = {
  admin: { label: "Admin", homeHref: "/portal/admin" },
  form_master: { label: "Form Master", homeHref: "/portal/teacher/homeroom" },
  subject_teacher: { label: "Subject Teacher", homeHref: "/portal/teacher/subjects" },
  parent: { label: "My Children", homeHref: "/portal/parent" },
};

/** Non-HttpOnly UI preference; always re-validated against held roles on read. */
export const WORKSPACE_COOKIE = "alm_active_workspace";

/** Landing page for a teacher account with no assignments in the active term. */
export const UNASSIGNED_TEACHER_HREF = "/portal/teacher";

export type NavIconKey =
  | "dashboard"
  | "applications"
  | "sessions"
  | "subjects"
  | "classes"
  | "teachers"
  | "admissions"
  | "parents"
  | "reports"
  | "restrictions"
  | "signatures"
  | "homeroom"
  | "attendance"
  | "enrollments"
  | "remarks"
  | "assignedSubjects"
  | "scoresheets"
  | "children";

export interface WorkspaceNavLink {
  title: string;
  href: string;
  icon: NavIconKey;
}

const ADMIN_NAV: readonly WorkspaceNavLink[] = [
  { title: "Dashboard Overview", href: "/portal/admin", icon: "dashboard" },
  { title: "Online Applications", href: "/portal/admin/applications", icon: "applications" },
  { title: "Sessions & Terms", href: "/portal/admin/sessions", icon: "sessions" },
  { title: "Subject Catalog", href: "/portal/admin/subjects", icon: "subjects" },
  { title: "Classes & Sections", href: "/portal/admin/classes", icon: "classes" },
  { title: "Teacher Assignments", href: "/portal/admin/teachers", icon: "teachers" },
  { title: "Student Admissions", href: "/portal/admin/students", icon: "admissions" },
  { title: "Parents", href: "/portal/admin/parents", icon: "parents" },
  { title: "Reports & Publishing", href: "/portal/admin/reports", icon: "reports" },
  { title: "Report Signatures", href: "/portal/admin/signatures", icon: "signatures" },
  { title: "Result Restrictions", href: "/portal/admin/restrictions", icon: "restrictions" },
];

const FORM_MASTER_NAV: readonly WorkspaceNavLink[] = [
  { title: "Homeroom Overview", href: "/portal/teacher/homeroom", icon: "homeroom" },
  { title: "Attendance Register", href: "/portal/teacher/attendance", icon: "attendance" },
  { title: "Subject Enrollment Exemptions", href: "/portal/teacher/enrollments", icon: "enrollments" },
  { title: "Term Remarks", href: "/portal/teacher/remarks", icon: "remarks" },
];

const SUBJECT_TEACHER_NAV: readonly WorkspaceNavLink[] = [
  { title: "Assigned Subjects Overview", href: "/portal/teacher/subjects", icon: "assignedSubjects" },
  { title: "CA & Exam Scoresheets", href: "/portal/teacher/scores", icon: "scoresheets" },
];

export const PARENT_NAV: readonly WorkspaceNavLink[] = [
  { title: "My Children", href: "/portal/parent", icon: "children" },
];

const NAV_BY_WORKSPACE: Record<WorkspaceId, readonly WorkspaceNavLink[]> = {
  admin: ADMIN_NAV,
  form_master: FORM_MASTER_NAV,
  subject_teacher: SUBJECT_TEACHER_NAV,
  parent: PARENT_NAV,
};

export const UNASSIGNED_TEACHER_NAV: readonly WorkspaceNavLink[] = [
  { title: "Teacher Overview", href: UNASSIGNED_TEACHER_HREF, icon: "dashboard" },
];

export function isWorkspaceId(value: unknown): value is WorkspaceId {
  return typeof value === "string" && (WORKSPACE_ORDER as readonly string[]).includes(value);
}

export function listWorkspaces(workspaces: UserWorkspaces): WorkspaceId[] {
  const held: Record<WorkspaceId, boolean> = {
    admin: workspaces.hasAdminRole,
    form_master: workspaces.hasFormMasterRole,
    subject_teacher: workspaces.hasSubjectTeacherRole,
    parent: Boolean(workspaces.hasParentRole),
  };
  return WORKSPACE_ORDER.filter((id) => held[id]);
}

/** The switcher only exists for people juggling two or more roles. */
export function shouldShowWorkspaceSwitcher(workspaces: UserWorkspaces): boolean {
  return listWorkspaces(workspaces).length >= 2;
}

export function getNavItemsForWorkspace(workspace: WorkspaceId): readonly WorkspaceNavLink[] {
  return NAV_BY_WORKSPACE[workspace];
}

function matchesRoute(pathname: string, route: string): boolean {
  return pathname === route || pathname.startsWith(`${route}/`);
}

export interface SidebarNav {
  heading: string;
  links: readonly WorkspaceNavLink[];
}

/** The sidebar shows only the links of the active workspace. */
export function getSidebarNav(role: StaffRole, activeWorkspace: WorkspaceId | null): SidebarNav {
  if (role === "parent") {
    return { heading: "Parent Portal", links: PARENT_NAV };
  }
  if (!activeWorkspace) {
    return { heading: "Teacher Workspace", links: UNASSIGNED_TEACHER_NAV };
  }
  const headings: Record<WorkspaceId, string> = {
    admin: "Administration",
    form_master: "Form Master Workspace",
    subject_teacher: "Subject Teacher Workspace",
    parent: "Parent Portal",
  };
  return { heading: headings[activeWorkspace], links: NAV_BY_WORKSPACE[activeWorkspace] };
}

/** Maps a URL to the workspace that owns it, or null for shared/neutral routes. */
export function getWorkspaceForPath(pathname: string): WorkspaceId | null {
  for (const id of WORKSPACE_ORDER) {
    if (NAV_BY_WORKSPACE[id].some((link) => matchesRoute(pathname, link.href))) {
      return id;
    }
  }
  return null;
}

/** Last-active workspace if still held, otherwise the first held one in WORKSPACE_ORDER. */
export function resolvePrimaryWorkspace(
  workspaces: UserWorkspaces,
  lastActive?: string | null
): WorkspaceId | null {
  const held = listWorkspaces(workspaces);
  if (isWorkspaceId(lastActive) && held.includes(lastActive)) {
    return lastActive;
  }
  return held[0] ?? null;
}

/**
 * The workspace whose sidebar should be shown for the current URL. A URL that
 * belongs to a workspace the user does not hold (e.g. typed by hand) falls back
 * to their primary workspace, so they never see links for a role they lack.
 */
export function resolveActiveWorkspace(
  pathname: string,
  workspaces: UserWorkspaces,
  lastActive?: string | null
): WorkspaceId | null {
  const fromPath = getWorkspaceForPath(pathname);
  if (fromPath && listWorkspaces(workspaces).includes(fromPath)) {
    return fromPath;
  }
  return resolvePrimaryWorkspace(workspaces, lastActive);
}

export function resolveLandingPath(
  role: StaffRole,
  workspaces: UserWorkspaces,
  lastActive?: string | null
): string {
  if (role === "parent") {
    return "/portal/parent";
  }
  const primary = resolvePrimaryWorkspace(workspaces, lastActive);
  return primary ? WORKSPACE_META[primary].homeHref : UNASSIGNED_TEACHER_HREF;
}

/** Like resolveLandingPath, but restricted to teaching workspaces (used by /portal/teacher). */
export function resolveTeachingLandingPath(
  workspaces: UserWorkspaces,
  lastActive?: string | null
): string | null {
  const teaching: UserWorkspaces = {
    ...workspaces,
    hasAdminRole: false,
    hasParentRole: false,
  };
  const primary = resolvePrimaryWorkspace(teaching, lastActive);
  return primary ? WORKSPACE_META[primary].homeHref : null;
}

/**
 * Middleware guard: non-admins may not enter /portal/admin/*. Admins are never
 * blocked from teacher routes; those pages and RLS enforce assignment scope.
 * /portal/admin/staff/* is allowed through so the page renders a branded 404
 * for non-admins (no enumeration / role-leak redirect).
 */
export function resolveAdminGuardRedirect(pathname: string, role: string | undefined): string | null {
  if (!matchesRoute(pathname, "/portal/admin")) {
    return null;
  }
  if (!role || role === "admin") {
    return null;
  }
  if (matchesRoute(pathname, "/portal/admin/staff")) {
    return null;
  }
  if (role === "teacher") return "/portal/teacher";
  if (role === "parent") return "/portal/parent";
  return "/portal";
}

/** Where an already-authenticated user visiting /login is sent. */
export function resolveAuthenticatedLoginRedirect(role: string | undefined): string {
  return role === "parent" ? "/portal/parent" : "/portal";
}

export type AssignmentTable = "class_teachers" | "teacher_subject_assignments";

/** Counts a user's rows in an assignment table for a term. Injected for testability. */
export type AssignmentCounter = (table: AssignmentTable, userId: string, termId: string) => Promise<number>;

/** Counts how many children are linked to a user in parent_students. */
export type LinkedChildrenCounter = (userId: string) => Promise<number>;

export async function resolveUserWorkspaces(
  role: StaffRole,
  userId: string,
  activeTermId: string | null,
  countAssignments: AssignmentCounter,
  countLinkedChildren?: LinkedChildrenCounter
): Promise<UserWorkspaces> {
  const hasAdminRole = role === "admin";

  // Pure parents only ever hold the Parent workspace (no staff workspaces, no switcher).
  if (role === "parent") {
    return {
      hasAdminRole: false,
      hasFormMasterRole: false,
      hasSubjectTeacherRole: false,
      hasParentRole: true,
    };
  }

  const linkedChildrenPromise = countLinkedChildren
    ? countLinkedChildren(userId)
    : Promise.resolve(0);

  if (!activeTermId) {
    const linkedCount = await linkedChildrenPromise;
    return {
      hasAdminRole,
      hasFormMasterRole: false,
      hasSubjectTeacherRole: false,
      hasParentRole: linkedCount > 0,
    };
  }

  const [formMasterCount, subjectTeacherCount, linkedCount] = await Promise.all([
    countAssignments("class_teachers", userId, activeTermId),
    countAssignments("teacher_subject_assignments", userId, activeTermId),
    linkedChildrenPromise,
  ]);

  return {
    hasAdminRole,
    hasFormMasterRole: formMasterCount > 0,
    hasSubjectTeacherRole: subjectTeacherCount > 0,
    hasParentRole: linkedCount > 0,
  };
}
