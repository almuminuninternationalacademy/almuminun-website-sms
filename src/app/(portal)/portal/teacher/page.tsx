import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  CalendarCheck,
  PenTool,
  MessageSquare,
  School,
  BookOpen,
  Info,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Teacher Workspace | Al-Muminun School",
  description: "Teacher portal for attendance, subject scores, and form master remarks.",
};

export default async function TeacherDashboardPage() {
  const { profile } = await requireRole(["teacher", "admin"]);
  const supabase = await createClient();

  // Query Form Master assignment (class_teachers)
  const { data: formMasterAssignments } = await supabase
    .from("class_teachers")
    .select(`
      id,
      class_id,
      classes (
        name,
        academic_section
      )
    `)
    .eq("teacher_id", profile.id);

  // Query Subject Teacher assignments (teacher_subject_assignments)
  const { data: subjectAssignments } = await supabase
    .from("teacher_subject_assignments")
    .select(`
      id,
      classes (
        name
      ),
      section_subjects (
        code,
        academic_section
      )
    `)
    .eq("teacher_id", profile.id);

  const formMasterClass = formMasterAssignments?.[0]?.classes;
  const totalSubjectClasses = subjectAssignments?.length ?? 0;

  return (
    <div className="space-y-8 animate-in fade-in-50 duration-300">
      {/* Teacher Welcome Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 p-6 sm:p-8 text-white shadow-lg">
        <div className="relative z-10 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="bg-emerald-400 text-slate-950 hover:bg-emerald-400 font-bold text-xs">
              Teacher Workspace
            </Badge>
            <span className="text-xs text-emerald-200 font-medium">
              Al-Muminun International Academy
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Assalamu Alaikum, {profile.full_name}
          </h1>

          <p className="text-sm text-slate-300 max-w-2xl">
            Welcome to your teaching workspace. Manage class attendance, score entry for continuous assessments & examinations, and term remarks.
          </p>
        </div>
      </div>

      {/* Role Assignment Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Form Master Role */}
        <Card className="border-border/70 hover:border-emerald-500/50 transition-all">
          <CardHeader>
            <div className="flex items-center justify-between">
              <Badge variant="outline" className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 border-emerald-300">
                Form Master Role
              </Badge>
              <School className="h-4 w-4 text-emerald-600" />
            </div>
            <CardTitle className="text-base font-bold mt-2">
              Assigned Homeroom Class
            </CardTitle>
            <CardDescription className="text-xs">
              As Form Master, you own daily attendance, subject enrollment drops, and term remark writing.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {formMasterClass ? (
              <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-foreground">{formMasterClass.name}</p>
                  <p className="text-xs text-muted-foreground capitalize">
                    Section: {formMasterClass.academic_section}
                  </p>
                </div>
                <Badge className="bg-emerald-600 text-white text-xs">Active</Badge>
              </div>
            ) : (
              <div className="p-3 rounded-lg bg-muted/60 border border-border flex items-center gap-2 text-xs text-muted-foreground">
                <Info className="h-4 w-4 shrink-0" />
                <span>No homeroom class assigned yet by administration for this term.</span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Subject Teacher Role */}
        <Card className="border-border/70 hover:border-teal-500/50 transition-all">
          <CardHeader>
            <div className="flex items-center justify-between">
              <Badge variant="outline" className="text-xs font-semibold text-teal-700 dark:text-teal-400 border-teal-300">
                Subject Teacher Role
              </Badge>
              <BookOpen className="h-4 w-4 text-teal-600" />
            </div>
            <CardTitle className="text-base font-bold mt-2">
              Assigned Subjects & Classes
            </CardTitle>
            <CardDescription className="text-xs">
              Enter CA (1st CA: 20, 2nd CA: 20) and Exam (60) scores for enrolled students in your subjects.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="p-3 rounded-lg bg-teal-500/10 border border-teal-500/20 flex items-center justify-between">
              <div>
                <p className="text-sm font-bold text-foreground">
                  {totalSubjectClasses} Subject Assignment{totalSubjectClasses === 1 ? "" : "s"}
                </p>
                <p className="text-xs text-muted-foreground">
                  Assigned across teaching periods
                </p>
              </div>
              <Badge variant="outline" className="text-xs font-semibold">
                {totalSubjectClasses} Classes
              </Badge>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Teaching Workflows */}
      <div className="space-y-4">
        <h2 className="text-lg font-bold tracking-tight">Active Teaching Modules</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="border-border/70 hover:shadow-xs transition-all group">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <Badge variant="outline" className="text-[10px] font-bold text-emerald-600 bg-emerald-500/5">
                  Form Master
                </Badge>
                <CalendarCheck className="h-4 w-4 text-emerald-600" />
              </div>
              <CardTitle className="text-sm font-bold mt-2">Daily Attendance</CardTitle>
              <CardDescription className="text-xs">
                Mark daily student attendance for your assigned homeroom class.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link
                href="/portal/teacher/attendance"
                className="w-full inline-flex items-center justify-center rounded-lg h-8 px-2.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors cursor-pointer"
              >
                Open Register
              </Link>
            </CardContent>
          </Card>

          <Card className="border-border/70 hover:shadow-xs transition-all group">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <Badge variant="outline" className="text-[10px] font-bold text-teal-600 bg-teal-500/5">
                  Subject Teacher
                </Badge>
                <PenTool className="h-4 w-4 text-teal-600" />
              </div>
              <CardTitle className="text-sm font-bold mt-2">Score Entry</CardTitle>
              <CardDescription className="text-xs">
                Enter CA1, CA2, and Exam scores for your enrolled subjects.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link
                href="/portal/teacher/scores"
                className="w-full inline-flex items-center justify-center rounded-lg h-8 px-2.5 text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white transition-colors cursor-pointer"
              >
                Open Scoresheet
              </Link>
            </CardContent>
          </Card>

          <Card className="border-border/70 hover:shadow-xs transition-all group">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <Badge variant="outline" className="text-[10px] font-bold text-blue-600 bg-blue-500/5">
                  Form Master
                </Badge>
                <School className="h-4 w-4 text-blue-600" />
              </div>
              <CardTitle className="text-sm font-bold mt-2">Subject Enrollments</CardTitle>
              <CardDescription className="text-xs">
                Manage subject offering exemptions and enrollments per student.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link
                href="/portal/teacher/enrollments"
                className="w-full inline-flex items-center justify-center rounded-lg h-8 px-2.5 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer"
              >
                Manage Offerings
              </Link>
            </CardContent>
          </Card>

          <Card className="border-border/70 hover:shadow-xs transition-all group">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <Badge variant="outline" className="text-[10px] font-bold text-purple-600 bg-purple-500/5">
                  Form Master
                </Badge>
                <MessageSquare className="h-4 w-4 text-purple-600" />
              </div>
              <CardTitle className="text-sm font-bold mt-2">Term Remarks</CardTitle>
              <CardDescription className="text-xs">
                Write Form Master qualitative remarks for student report cards.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link
                href="/portal/teacher/remarks"
                className="w-full inline-flex items-center justify-center rounded-lg h-8 px-2.5 text-xs font-semibold bg-purple-600 hover:bg-purple-700 text-white transition-colors cursor-pointer"
              >
                Write Remarks
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
