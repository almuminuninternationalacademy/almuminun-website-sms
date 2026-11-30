import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireAuth } from "@/lib/auth/session";
import { getWorkspaceContext } from "@/lib/portal/workspaces.server";
import {
  WORKSPACE_META,
  listWorkspaces,
  resolveLandingPath,
} from "@/lib/portal/workspaces";
import {
  computeStaffAssignmentSummary,
  formatAcademicSection,
  formatAdminScope,
  formatRoleLabel,
  formatTermName,
} from "@/lib/portal/profile";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft,
  BookOpen,
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  GraduationCap,
  Layers,
  Mail,
  Phone,
  School,
  Settings,
  Shield,
  User,
  AlertCircle,
} from "lucide-react";

export const metadata: Metadata = {
  title: "My Profile | Al-Mu'minun Portal",
  description: "View your institutional profile, roles, and active term assignments.",
};

interface FormMasterItem {
  id: string;
  classId: string;
  className: string;
  academicSection: string;
}

interface SubjectAssignmentItem {
  id: string;
  classId: string;
  className: string;
  academicSection: string;
  subjectCode: string;
  subjectName: string;
  isSubmitted: boolean;
}

interface LinkedChildItem {
  studentId: string;
  fullName: string;
  admissionNumber: string;
  relationship: string;
  className: string;
  academicSection: string;
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-NG", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default async function PortalProfilePage() {
  const [{ user, profile }, { workspaces, lastActiveWorkspace, activeTermId }] = await Promise.all([
    requireAuth(),
    getWorkspaceContext(),
  ]);

  const supabase = await createClient();

  // Fetch active term + session metadata
  let activeTermLabel: string | null = null;
  if (activeTermId) {
    const { data: termRow } = await supabase
      .from("terms")
      .select("name, sessions(name)")
      .eq("id", activeTermId)
      .maybeSingle();

    if (termRow) {
      const sessionObj = Array.isArray(termRow.sessions) ? termRow.sessions[0] : termRow.sessions;
      const sessionName = sessionObj?.name ?? "";
      const termDisplay = formatTermName(termRow.name);
      activeTermLabel = sessionName ? `${sessionName} • ${termDisplay}` : termDisplay;
    }
  }

  // Fetch staff assignments (RLS scopes to auth.uid())
  const formMasterClasses: FormMasterItem[] = [];
  const subjectAssignments: SubjectAssignmentItem[] = [];
  const linkedChildren: LinkedChildItem[] = [];

  if (profile.role !== "parent" && activeTermId) {
    const [fmRes, stRes] = await Promise.all([
      supabase
        .from("class_teachers")
        .select("id, class_id, classes(id, name, academic_section)")
        .eq("teacher_id", user.id)
        .eq("term_id", activeTermId),
      supabase
        .from("teacher_subject_assignments")
        .select(
          "id, class_id, is_submitted, classes(id, name, academic_section), section_subjects(id, code, subjects(name))"
        )
        .eq("teacher_id", user.id)
        .eq("term_id", activeTermId),
    ]);

    for (const row of fmRes.data ?? []) {
      const cls = Array.isArray(row.classes) ? row.classes[0] : row.classes;
      if (cls) {
        formMasterClasses.push({
          id: row.id,
          classId: cls.id,
          className: cls.name,
          academicSection: cls.academic_section,
        });
      }
    }

    for (const row of stRes.data ?? []) {
      const cls = Array.isArray(row.classes) ? row.classes[0] : row.classes;
      const secSub = Array.isArray(row.section_subjects)
        ? row.section_subjects[0]
        : row.section_subjects;
      const subject = secSub
        ? Array.isArray(secSub.subjects)
          ? secSub.subjects[0]
          : secSub.subjects
        : null;

      if (cls && secSub) {
        subjectAssignments.push({
          id: row.id,
          classId: cls.id,
          className: cls.name,
          academicSection: cls.academic_section,
          subjectCode: secSub.code,
          subjectName: subject?.name ?? secSub.code,
          isSubmitted: row.is_submitted,
        });
      }
    }
  } else if (profile.role === "parent") {
    const { data: childrenRows } = await supabase
      .from("parent_students")
      .select(
        "relationship, students(id, full_name, admission_number, classes(name, academic_section))"
      )
      .eq("parent_id", user.id);

    for (const row of childrenRows ?? []) {
      const student = Array.isArray(row.students) ? row.students[0] : row.students;
      if (student) {
        const cls = Array.isArray(student.classes) ? student.classes[0] : student.classes;
        linkedChildren.push({
          studentId: student.id,
          fullName: student.full_name,
          admissionNumber: student.admission_number ?? "Pending",
          relationship: row.relationship ?? "parent",
          className: cls?.name ?? "Unassigned",
          academicSection: cls?.academic_section ?? "",
        });
      }
    }
  }

  const heldWorkspaces = listWorkspaces(workspaces);
  const dashboardHref = resolveLandingPath(profile.role, workspaces, lastActiveWorkspace);
  const assignmentSummary = computeStaffAssignmentSummary({
    role: profile.role,
    hasActiveTerm: Boolean(activeTermId),
    formMasterCount: formMasterClasses.length,
    subjectAssignmentCount: subjectAssignments.length,
  });

  const assignmentBadgeClass =
    assignmentSummary.status === "assigned"
      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
      : assignmentSummary.status === "unassigned" || assignmentSummary.status === "no_active_term"
        ? "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30"
        : "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30";

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">My Profile</h1>
          <p className="text-xs text-muted-foreground mt-1">
            Institutional account information, active role(s), and term assignment status.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={dashboardHref}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border/70 bg-background px-3 text-xs font-semibold text-foreground hover:bg-accent transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Dashboard</span>
          </Link>
          <Link
            href="/portal/settings"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-3.5 text-xs font-semibold text-white hover:bg-[#1E3A8A]/90 transition-colors"
          >
            <Settings className="h-3.5 w-3.5" />
            <span>Account Settings</span>
          </Link>
        </div>
      </div>

      {/* Hero Identity Banner */}
      <Card className="border-border/70 shadow-xs overflow-hidden">
        <div className="bg-gradient-to-r from-[#1E3A8A] via-[#1E40AF] to-[#0F172A] px-6 py-6 text-white">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-2xl font-bold ring-2 ring-white/25">
              {profile.full_name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold tracking-tight truncate">{profile.full_name}</h2>
                <Badge className="bg-[#D97706] text-white border-0 text-[10px] font-bold uppercase tracking-wide">
                  {profile.job_title || formatRoleLabel(profile.role)}
                </Badge>
              </div>
              <p className="text-xs text-blue-100/90 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="inline-flex items-center gap-1">
                  <Mail className="h-3.5 w-3.5" />
                  {user.email || "No email on file"}
                </span>
                {activeTermLabel && (
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    {activeTermLabel}
                  </span>
                )}
              </p>
            </div>
          </div>
        </div>

        {/* Assignment Status Strip */}
        <CardContent className="p-4 sm:px-6 bg-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2.5">
            {assignmentSummary.status === "assigned" ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5 sm:mt-0" />
            ) : assignmentSummary.status === "unassigned" ||
              assignmentSummary.status === "no_active_term" ? (
              <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
            ) : (
              <Shield className="h-4 w-4 text-blue-600 shrink-0 mt-0.5 sm:mt-0" />
            )}
            <p className="text-xs text-muted-foreground leading-relaxed">
              {assignmentSummary.description}
            </p>
          </div>
          <Badge
            variant="outline"
            className={`shrink-0 text-[11px] font-semibold px-2.5 py-0.5 ${assignmentBadgeClass}`}
          >
            {assignmentSummary.badgeLabel}
          </Badge>
        </CardContent>
      </Card>

      {/* Basic Profile & Role Details */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="border-border/70 shadow-xs">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <User className="h-4 w-4 text-[#1E3A8A]" />
              <span>Basic Information</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Core contact and account details registered in the portal.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3.5 text-xs">
            <div className="flex items-start justify-between gap-4 border-b border-border/50 pb-2.5">
              <span className="text-muted-foreground">Full Name</span>
              <span className="font-semibold text-foreground text-right">{profile.full_name}</span>
            </div>
            <div className="flex items-start justify-between gap-4 border-b border-border/50 pb-2.5">
              <span className="text-muted-foreground inline-flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5" />
                Email Address
              </span>
              <span className="font-semibold text-foreground text-right break-all">
                {user.email || "—"}
              </span>
            </div>
            <div className="flex items-start justify-between gap-4 border-b border-border/50 pb-2.5">
              <span className="text-muted-foreground inline-flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5" />
                Phone Number
              </span>
              <span className="font-semibold text-foreground font-mono text-right">
                {profile.phone || "Not provided"}
              </span>
            </div>
            <div className="flex items-start justify-between gap-4 border-b border-border/50 pb-2.5">
              <span className="text-muted-foreground inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" />
                Account Created
              </span>
              <span className="font-medium text-foreground text-right">
                {formatDate(profile.created_at)}
              </span>
            </div>
            <div className="flex items-start justify-between gap-4">
              <span className="text-muted-foreground">Last Sign-In</span>
              <span className="font-medium text-foreground text-right">
                {formatDate(user.last_sign_in_at)}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/70 shadow-xs">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-[#0284C7]" />
              <span>Role &amp; Access Scope</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Institutional role, designation, and active portal workspaces.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3.5 text-xs">
            <div className="flex items-start justify-between gap-4 border-b border-border/50 pb-2.5">
              <span className="text-muted-foreground">Account Role</span>
              <Badge variant="secondary" className="uppercase text-[10px] font-bold">
                {formatRoleLabel(profile.role)}
              </Badge>
            </div>
            <div className="flex items-start justify-between gap-4 border-b border-border/50 pb-2.5">
              <span className="text-muted-foreground">Job Title / Designation</span>
              <span className="font-semibold text-foreground text-right">
                {profile.job_title || "Not specified"}
              </span>
            </div>
            {profile.role === "admin" && (
              <div className="flex items-start justify-between gap-4 border-b border-border/50 pb-2.5">
                <span className="text-muted-foreground inline-flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5" />
                  Section Scope
                </span>
                <span className="font-semibold text-foreground text-right">
                  {formatAdminScope(profile.section_scope)}
                </span>
              </div>
            )}
            <div className="flex items-start justify-between gap-4">
              <span className="text-muted-foreground">Active Workspaces</span>
              <div className="flex flex-wrap justify-end gap-1.5">
                {profile.role === "parent" ? (
                  <Badge variant="outline" className="text-[10px] font-semibold">
                    Parent Portal
                  </Badge>
                ) : heldWorkspaces.length > 0 ? (
                  heldWorkspaces.map((ws) => (
                    <Link key={ws} href={WORKSPACE_META[ws].homeHref}>
                      <Badge
                        variant="outline"
                        className="text-[10px] font-semibold bg-blue-500/5 text-blue-700 dark:text-blue-400 border-blue-500/20 hover:bg-blue-500/15 transition-colors"
                      >
                        {WORKSPACE_META[ws].label}
                      </Badge>
                    </Link>
                  ))
                ) : (
                  <Badge
                    variant="outline"
                    className="text-[10px] font-semibold bg-amber-500/10 text-amber-800 border-amber-500/30"
                  >
                    Unassigned
                  </Badge>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Staff Assignments Section (Admin & Teacher) */}
      {profile.role !== "parent" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Form Master Homeroom Assignments */}
          <Card className="border-border/70 shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-bold flex items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <School className="h-4 w-4 text-[#1E3A8A]" />
                  <span>Form Master Classes</span>
                </span>
                <Badge variant="secondary" className="text-[10px] font-bold">
                  {formMasterClasses.length}
                </Badge>
              </CardTitle>
              <CardDescription className="text-xs">
                Homeroom classes where you manage daily attendance, enrollments, and remarks.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {formMasterClasses.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border/80 bg-muted/30 p-4 text-center text-xs text-muted-foreground">
                  Not assigned as a Form Master for the active term.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {formMasterClasses.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-lg border border-border/70 bg-background p-3 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-xs font-bold text-foreground">{item.className}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {formatAcademicSection(item.academicSection)}
                        </p>
                      </div>
                      <Link
                        href={`/portal/teacher/attendance?classId=${item.classId}`}
                        className="text-[11px] font-semibold text-blue-600 hover:underline shrink-0"
                      >
                        Attendance →
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Subject Teacher Assignments */}
          <Card className="border-border/70 shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-bold flex items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-[#0284C7]" />
                  <span>Subject Assignments</span>
                </span>
                <Badge variant="secondary" className="text-[10px] font-bold">
                  {subjectAssignments.length}
                </Badge>
              </CardTitle>
              <CardDescription className="text-xs">
                Subjects you teach and score for the active academic term.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {subjectAssignments.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border/80 bg-muted/30 p-4 text-center text-xs text-muted-foreground">
                  No subject teaching assignments for the active term.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {subjectAssignments.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-lg border border-border/70 bg-background p-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-slate-300">
                            {item.subjectCode}
                          </span>
                          <p className="text-xs font-bold text-foreground truncate">
                            {item.subjectName}
                          </p>
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          {item.className} • {formatAcademicSection(item.academicSection)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Badge
                          variant="outline"
                          className={`text-[10px] font-semibold ${
                            item.isSubmitted
                              ? "bg-emerald-500/10 text-emerald-700 border-emerald-500/30"
                              : "bg-amber-500/10 text-amber-700 border-amber-500/30"
                          }`}
                        >
                          {item.isSubmitted ? "Submitted" : "In Progress"}
                        </Badge>
                        <Link
                          href={`/portal/teacher/scores?assignmentId=${item.id}`}
                          className="text-[11px] font-semibold text-blue-600 hover:underline"
                        >
                          Scores →
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Parent Linked Children Section */}
      {profile.role === "parent" && (
        <Card className="border-border/70 shadow-xs">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-bold flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-[#1E3A8A]" />
                <span>Linked Students</span>
              </span>
              <Badge variant="secondary" className="text-[10px] font-bold">
                {linkedChildren.length}
              </Badge>
            </CardTitle>
            <CardDescription className="text-xs">
              Students linked to your parent portal account.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {linkedChildren.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border/80 bg-muted/30 p-4 text-center text-xs text-muted-foreground">
                No students are currently linked to this account.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {linkedChildren.map((child) => (
                  <Link
                    key={child.studentId}
                    href={`/portal/parent/${child.studentId}`}
                    className="rounded-lg border border-border/70 bg-background p-3 hover:border-blue-500/40 hover:bg-accent/40 transition-colors flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-xs font-bold text-foreground">{child.fullName}</p>
                      <p className="text-[11px] text-muted-foreground font-mono">
                        {child.admissionNumber}
                      </p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        {child.className}
                        {child.academicSection
                          ? ` • ${formatAcademicSection(child.academicSection)}`
                          : ""}
                      </p>
                    </div>
                    <span className="text-[11px] font-semibold text-blue-600 shrink-0">
                      View →
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
