import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { resolveTeachingLandingPath } from "@/lib/portal/workspaces";
import { getWorkspaceContext } from "@/lib/portal/workspaces.server";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CalendarClock, Shield } from "lucide-react";

export const metadata: Metadata = {
  title: "Teacher Workspace | Al-Muminun School",
  description: "Teacher portal for homeroom and subject teaching assignments.",
};

export default async function TeacherDashboardPage() {
  const [{ profile }, { workspaces, lastActiveWorkspace }] = await Promise.all([
    requireRole(["teacher", "admin"]),
    getWorkspaceContext(),
  ]);

  // If the user holds Form Master and/or Subject Teacher assignments for the active term,
  // route them directly into their active teaching workspace.
  const teachingTarget = resolveTeachingLandingPath(workspaces, lastActiveWorkspace);
  if (teachingTarget) {
    redirect(teachingTarget);
  }

  // Edge Case: A provisioned teacher (or admin visiting /portal/teacher) with zero
  // teaching assignments for the active term sees a clear "not yet assigned" state.
  return (
    <div className="space-y-6 animate-in fade-in-50 duration-300" data-testid="unassigned-teacher-state">
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-slate-900 via-slate-800 to-zinc-900 p-6 sm:p-8 text-white shadow-lg">
        <div className="relative z-10 space-y-2">
          <Badge className="bg-amber-400 text-slate-950 hover:bg-amber-400 font-bold text-xs">
            Awaiting Term Assignment
          </Badge>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Assalamu Alaikum, {profile.full_name}
          </h1>
          <p className="text-sm text-slate-300 max-w-2xl">
            Your staff account is active, but you have not yet been assigned as a Form Master or Subject Teacher for the current academic term.
          </p>
        </div>
      </div>

      <Card className="border-border/70">
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600">
              <CalendarClock className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base font-bold">
                Not Yet Assigned This Term
              </CardTitle>
              <CardDescription className="text-xs">
                Form Master and Subject Teacher roles are assigned per term by the school administration.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 text-xs text-muted-foreground leading-relaxed">
          <p>
            Once an administrator assigns you to a homeroom class (Form Master) or one or more subject offerings (Subject Teacher) for the active term, your workspace tabs and teaching modules will appear automatically.
          </p>

          {profile.role === "admin" && (
            <div className="pt-2">
              <Link
                href="/portal/admin/teachers"
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-3 py-2 text-xs font-semibold text-white transition-colors"
              >
                <Shield className="h-3.5 w-3.5" />
                <span>Go to Teacher Assignments (Admin)</span>
              </Link>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
