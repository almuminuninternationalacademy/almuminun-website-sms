import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { resolveLandingPath } from "@/lib/portal/workspaces";
import { getWorkspaceContext } from "@/lib/portal/workspaces.server";
import { createClient } from "@/lib/supabase/server";
import { countActiveStudents } from "@/lib/students/active-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  BookOpen,
  CalendarCheck,
  ListChecks,
  MessageSquare,
  School,
  Users,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Homeroom Overview | Form Master Workspace",
  description: "Form Master homeroom dashboard for daily attendance, subject enrollment exemptions, and term remarks.",
};

export default async function FormMasterOverviewPage() {
  const [{ profile }, { workspaces, lastActiveWorkspace, activeTermId }] = await Promise.all([
    requireRole(["teacher", "admin"]),
    getWorkspaceContext(),
  ]);

  if (!workspaces.hasFormMasterRole || !activeTermId) {
    redirect(resolveLandingPath(profile.role, workspaces, lastActiveWorkspace));
  }

  const supabase = await createClient();

  const { data: formMasterRows } = await supabase
    .from("class_teachers")
    .select(`
      id,
      class_id,
      classes (
        id,
        name,
        academic_section
      )
    `)
    .eq("teacher_id", profile.id)
    .eq("term_id", activeTermId);

  const assignedClasses = (formMasterRows ?? [])
    .map((row) => row.classes as { id: string; name: string; academic_section: string } | null)
    .filter((cls): cls is { id: string; name: string; academic_section: string } => cls !== null);

  const primaryClass = assignedClasses[0];

  const studentCount = primaryClass
    ? await countActiveStudents(supabase, primaryClass.id)
    : 0;

  return (
    <div className="space-y-8 animate-in fade-in-50 duration-300">
      {/* Form Master Welcome Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 p-6 sm:p-8 text-white shadow-lg">
        <div className="relative z-10 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="bg-emerald-400 text-slate-950 hover:bg-emerald-400 font-bold text-xs">
              Form Master Workspace
            </Badge>
            {primaryClass && (
              <span className="text-xs text-emerald-200 font-medium">
                Homeroom: {primaryClass.name} ({primaryClass.academic_section.toUpperCase()})
              </span>
            )}
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Assalamu Alaikum, {profile.full_name}
          </h1>

          <p className="text-sm text-slate-300 max-w-2xl">
            Manage daily morning attendance, review per-student subject enrollment exemptions, and write terminal report card remarks for your homeroom class.
          </p>
        </div>
      </div>

      {/* Assigned Homeroom Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="border-border/70">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <Badge variant="outline" className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 border-emerald-300">
                Homeroom Class
              </Badge>
              <School className="h-4 w-4 text-emerald-600" />
            </div>
            <CardTitle className="text-lg font-bold mt-2">
              {assignedClasses.map((c) => c.name).join(", ")}
            </CardTitle>
            <CardDescription className="text-xs capitalize">
              Academic Section: {primaryClass?.academic_section}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="border-border/70">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <Badge variant="outline" className="text-xs font-semibold text-blue-700 dark:text-blue-400 border-blue-300">
                Class Roster
              </Badge>
              <Users className="h-4 w-4 text-blue-600" />
            </div>
            <CardTitle className="text-lg font-bold mt-2">
              {studentCount ?? 0} Enrolled Student{studentCount === 1 ? "" : "s"}
            </CardTitle>
            <CardDescription className="text-xs">
              Active students registered in {primaryClass?.name} for this term
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      {/* Form Master Modules */}
      <div className="space-y-4">
        <h2 className="text-lg font-bold tracking-tight">Homeroom Modules</h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="border-border/70 hover:shadow-xs transition-all">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <Badge variant="outline" className="text-[10px] font-bold text-emerald-600 bg-emerald-500/5">
                  Daily Register
                </Badge>
                <CalendarCheck className="h-4 w-4 text-emerald-600" />
              </div>
              <CardTitle className="text-sm font-bold mt-2">Attendance Register</CardTitle>
              <CardDescription className="text-xs">
                Mark daily student attendance for {primaryClass?.name}.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link
                href={primaryClass ? `/portal/teacher/attendance?classId=${primaryClass.id}` : "/portal/teacher/attendance"}
                className="w-full inline-flex items-center justify-center rounded-lg h-8 px-2.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
              >
                Open Register
              </Link>
            </CardContent>
          </Card>

          <Card className="border-border/70 hover:shadow-xs transition-all">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <Badge variant="outline" className="text-[10px] font-bold text-blue-600 bg-blue-500/5">
                  Exemptions
                </Badge>
                <ListChecks className="h-4 w-4 text-blue-600" />
              </div>
              <CardTitle className="text-sm font-bold mt-2">Subject Enrollment Exemptions</CardTitle>
              <CardDescription className="text-xs">
                Review and toggle non-default subject drops for students in {primaryClass?.name}.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link
                href={primaryClass ? `/portal/teacher/enrollments?classId=${primaryClass.id}` : "/portal/teacher/enrollments"}
                className="w-full inline-flex items-center justify-center rounded-lg h-8 px-2.5 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-colors"
              >
                Manage Exemptions
              </Link>
            </CardContent>
          </Card>

          <Card className="border-border/70 hover:shadow-xs transition-all">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <Badge variant="outline" className="text-[10px] font-bold text-purple-600 bg-purple-500/5">
                  Report Cards
                </Badge>
                <MessageSquare className="h-4 w-4 text-purple-600" />
              </div>
              <CardTitle className="text-sm font-bold mt-2">Term Remarks</CardTitle>
              <CardDescription className="text-xs">
                Write qualitative Form Master remarks for student report cards.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link
                href={primaryClass ? `/portal/teacher/remarks?classId=${primaryClass.id}` : "/portal/teacher/remarks"}
                className="w-full inline-flex items-center justify-center rounded-lg h-8 px-2.5 text-xs font-semibold bg-purple-600 hover:bg-purple-700 text-white transition-colors"
              >
                Write Remarks
              </Link>
            </CardContent>
          </Card>

          {assignedClasses.some((c) => c.academic_section === "daarul_quran") && (
            <Card className="border-emerald-300/70 bg-emerald-50/30 dark:bg-emerald-950/10 hover:shadow-xs transition-all">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <Badge variant="outline" className="text-[10px] font-bold text-emerald-700 bg-emerald-500/10 border-emerald-300">
                    Daarul-Qur&apos;an
                  </Badge>
                  <BookOpen className="h-4 w-4 text-emerald-700" />
                </div>
                <CardTitle className="text-sm font-bold mt-2">
                  Qur&apos;an Memorization (Hifz) &amp; Planner
                </CardTitle>
                <CardDescription className="text-xs">
                  Record term Hizb/Surah memorization progress, ratings, and print Holiday Muroja&apos;ah Planners.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Link
                  href={`/portal/teacher/hifz?classId=${
                    assignedClasses.find((c) => c.academic_section === "daarul_quran")?.id ?? ""
                  }`}
                  className="w-full inline-flex items-center justify-center rounded-lg h-8 px-2.5 text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white transition-colors"
                >
                  Open Hifz &amp; Planner
                </Link>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
