import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { countActiveStudents } from "@/lib/students/active-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  GraduationCap,
  School,
  BookOpen,
  Users,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Admin Dashboard | Al-Muminun School",
  description: "Executive and administrative dashboard for Al-Muminun International Academy.",
};

export default async function AdminDashboardPage() {
  const { profile } = await requireRole(["admin"]);
  const supabase = await createClient();

  // Query live counts for dashboard overview metrics (active students only)
  const [
    studentCount,
    { count: classCount },
    { count: subjectCount },
    { count: staffCount },
  ] = await Promise.all([
    countActiveStudents(supabase),
    supabase.from("classes").select("*", { count: "exact", head: true }),
    supabase.from("subjects").select("*", { count: "exact", head: true }),
    supabase.from("profiles").select("*", { count: "exact", head: true }),
  ]);

  const scopeLabel =
    profile.section_scope === "primary"
      ? "Primary Section (Head of Primary)"
      : profile.section_scope === "secondary"
      ? "Secondary Section — JSS & SSS (Principal)"
      : profile.section_scope === "daarul_quran"
      ? "Daarul-Qur'an Section (Head of Daarul-Qur'an)"
      : "School-Wide (Director / Full Administration)";

  return (
    <div className="space-y-8 animate-in fade-in-50 duration-300">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 p-6 sm:p-8 text-white shadow-lg">
        <div className="relative z-10 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="bg-amber-400 text-slate-950 hover:bg-amber-400 font-bold text-xs">
              {profile.job_title || "Administrator"}
            </Badge>
            <span className="text-xs text-blue-200 font-medium">
              Al-Muminun International Academy
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Welcome back, {profile.full_name}
          </h1>

          <p className="text-sm text-slate-300 max-w-2xl">
            Administrative scope:{" "}
            <span className="font-semibold text-white">{scopeLabel}</span>. All
            underlying tables and Row-Level Security policies are actively enforced.
          </p>
        </div>

        <div className="absolute right-4 bottom-[-20%] opacity-10 pointer-events-none">
          <ShieldCheck className="h-64 w-64 text-white" />
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-border/70 hover:border-blue-500/50 transition-all">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Enrolled Students
            </CardTitle>
            <GraduationCap className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{studentCount ?? 0}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Active student records
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/70 hover:border-indigo-500/50 transition-all">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Classes & Arms
            </CardTitle>
            <School className="h-4 w-4 text-indigo-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{classCount ?? 0}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Primary, JSS, and SSS
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/70 hover:border-emerald-500/50 transition-all">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Subject Catalog
            </CardTitle>
            <BookOpen className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{subjectCount ?? 0}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Catalog & Section offerings
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/70 hover:border-amber-500/50 transition-all">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Staff & Teachers
            </CardTitle>
            <Users className="h-4 w-4 text-amber-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{staffCount ?? 0}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Provisioned portal profiles
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Core Workflow Links */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold tracking-tight">Administrative Modules</h2>
          <span className="text-xs text-muted-foreground font-medium">
            Core Operational Workflows
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="border-border/70 hover:shadow-md transition-all group">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <Badge variant="outline" className="text-xs font-medium text-emerald-600 border-emerald-200">
                  Active
                </Badge>
                <BookOpen className="h-4 w-4 text-muted-foreground group-hover:text-emerald-600 transition-colors" />
              </div>
              <CardTitle className="text-sm font-bold mt-2">
                Subject Catalog & Offerings
              </CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                Manage global master catalog, section offerings (Primary, JSS, SSS), and auto-generated codes.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link
                href="/portal/admin/subjects"
                className={buttonVariants({
                  variant: "outline",
                  size: "sm",
                  className: "w-full text-xs font-semibold group-hover:border-emerald-600 group-hover:text-emerald-600",
                })}
              >
                <span>Open Subject Manager</span>
                <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </Link>
            </CardContent>
          </Card>

          <Card className="border-border/70 hover:shadow-md transition-all group">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <Badge variant="outline" className="text-xs font-medium text-blue-600 border-blue-200">
                  Active
                </Badge>
                <Users className="h-4 w-4 text-muted-foreground group-hover:text-blue-600 transition-colors" />
              </div>
              <CardTitle className="text-sm font-bold mt-2">
                Teacher Assignments
              </CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                Provision teachers and assign per-term Form Master and Subject Teacher responsibilities.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link
                href="/portal/admin/teachers"
                className={buttonVariants({
                  variant: "outline",
                  size: "sm",
                  className: "w-full text-xs font-semibold group-hover:border-blue-600 group-hover:text-blue-600",
                })}
              >
                <span>Manage Teachers</span>
                <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </Link>
            </CardContent>
          </Card>

          <Card className="border-border/70 hover:shadow-md transition-all group">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <Badge variant="outline" className="text-xs font-medium text-indigo-600 border-indigo-200">
                  Active
                </Badge>
                <GraduationCap className="h-4 w-4 text-muted-foreground group-hover:text-indigo-600 transition-colors" />
              </div>
              <CardTitle className="text-sm font-bold mt-2">
                Student Admissions & CSV
              </CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                Individual and bulk CSV onboarding with atomic immutable ALM/YYYY/XXXX numbers.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link
                href="/portal/admin/students"
                className={buttonVariants({
                  variant: "outline",
                  size: "sm",
                  className: "w-full text-xs font-semibold group-hover:border-indigo-600 group-hover:text-indigo-600",
                })}
              >
                <span>Open Student Onboarding</span>
                <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* System Status Card */}
      <Card className="border-emerald-500/30 bg-emerald-500/5">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            <CardTitle className="text-sm font-bold text-emerald-900 dark:text-emerald-300">
              Admin Core Workflows Ready
            </CardTitle>
          </div>
          <CardDescription className="text-xs text-emerald-700/80 dark:text-emerald-400/80">
            Sessions, term activation, two-layer subject catalog, section offerings, class roster, teacher assignments, and atomic student onboarding are operational.
          </CardDescription>
        </CardHeader>
      </Card>
    </div>
  );
}
