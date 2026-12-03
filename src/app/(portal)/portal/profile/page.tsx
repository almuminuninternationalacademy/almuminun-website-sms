import type { Metadata } from "next";
import Link from "next/link";
import { requireAuth } from "@/lib/auth/session";
import { getWorkspaceContext } from "@/lib/portal/workspaces.server";
import { listWorkspaces, resolveLandingPath } from "@/lib/portal/workspaces";
import { formatAcademicSection } from "@/lib/portal/profile";
import { getStaffProfileData } from "@/lib/portal/profile.server";
import {
  ProfileBasicInfoCard,
  ProfileHeroCard,
  ProfileLinkedChildrenCard,
  ProfileRoleScopeCard,
} from "@/components/portal/profile-cards";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, BookOpen, School, Settings } from "lucide-react";

export const metadata: Metadata = {
  title: "My Profile | Al-Mu'minun Portal",
  description:
    "View your institutional profile, roles, and active term assignments.",
};

export default async function PortalProfilePage() {
  const [{ user, profile }, { workspaces, lastActiveWorkspace, activeTermId }] =
    await Promise.all([requireAuth(), getWorkspaceContext()]);

  const data = await getStaffProfileData(user.id, activeTermId, {
    authUser: {
      email: user.email,
      last_sign_in_at: user.last_sign_in_at,
    },
  });

  if (!data) {
    return null;
  }

  const heldWorkspaces = listWorkspaces(workspaces);
  const dashboardHref = resolveLandingPath(
    profile.role,
    workspaces,
    lastActiveWorkspace
  );

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">My Profile</h1>
          <p className="text-xs text-muted-foreground mt-1">
            Institutional account information, active role(s), and term
            assignment status.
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
      <ProfileHeroCard
        identity={data.profile}
        termLabel={data.selectedTerm?.displayLabel ?? null}
        assignmentSummary={data.assignmentSummary}
      />

      {/* Basic Profile & Role Details */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <ProfileBasicInfoCard identity={data.profile} />
        <ProfileRoleScopeCard
          identity={data.profile}
          heldWorkspaces={heldWorkspaces}
        />
      </div>

      {/* Staff Assignments Section (Admin & Teacher) */}
      {data.profile.role !== "parent" && (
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
                  {data.formMasterClasses.length}
                </Badge>
              </CardTitle>
              <CardDescription className="text-xs">
                Homeroom classes where you manage daily attendance, enrollments,
                and remarks.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {data.formMasterClasses.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border/80 bg-muted/30 p-4 text-center text-xs text-muted-foreground">
                  Not assigned as a Form Master for the active term.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {data.formMasterClasses.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-lg border border-border/70 bg-background p-3 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-xs font-bold text-foreground">
                          {item.className}
                        </p>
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
                  {data.subjectAssignments.length}
                </Badge>
              </CardTitle>
              <CardDescription className="text-xs">
                Subjects you teach and score for the active academic term.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {data.subjectAssignments.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border/80 bg-muted/30 p-4 text-center text-xs text-muted-foreground">
                  No subject teaching assignments for the active term.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {data.subjectAssignments.map((item) => (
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
                          {item.className} •{" "}
                          {formatAcademicSection(item.academicSection)}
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

      {/* Parent Linked Children Section (pure parent or staff-parent) */}
      {(data.profile.role === "parent" || data.linkedChildren.length > 0) && (
        <ProfileLinkedChildrenCard
          linkedChildren={data.linkedChildren}
          mode="self"
        />
      )}
    </div>
  );
}
