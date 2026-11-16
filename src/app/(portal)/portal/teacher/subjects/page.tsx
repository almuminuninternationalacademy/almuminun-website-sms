import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { resolveLandingPath } from "@/lib/portal/workspaces";
import { getWorkspaceContext } from "@/lib/portal/workspaces.server";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BookOpen, CheckCircle2, Clock, PenTool } from "lucide-react";

export const metadata: Metadata = {
  title: "Assigned Subjects Overview | Subject Teacher Workspace",
  description: "Subject Teacher workspace overview for continuous assessment (CA1, CA2) and terminal examination score entry.",
};

export default async function SubjectTeacherOverviewPage() {
  const [{ profile }, { workspaces, lastActiveWorkspace, activeTermId }] = await Promise.all([
    requireRole(["teacher", "admin"]),
    getWorkspaceContext(),
  ]);

  if (!workspaces.hasSubjectTeacherRole || !activeTermId) {
    redirect(resolveLandingPath(profile.role, workspaces, lastActiveWorkspace));
  }

  const supabase = await createClient();

  const { data: rawAssignments } = await supabase
    .from("teacher_subject_assignments")
    .select(`
      id,
      is_submitted,
      submitted_at,
      classes (
        id,
        name,
        academic_section
      ),
      section_subjects (
        id,
        code,
        subjects (
          name
        )
      )
    `)
    .eq("teacher_id", profile.id)
    .eq("term_id", activeTermId);

  const assignments = (rawAssignments ?? []).map((a) => {
    const cls = a.classes as { id: string; name: string; academic_section: string } | null;
    const secSub = a.section_subjects as {
      id: string;
      code: string;
      subjects: { name: string } | null;
    } | null;
    return {
      id: a.id,
      className: cls?.name ?? "Class",
      academicSection: cls?.academic_section ?? "",
      subjectCode: secSub?.code ?? "",
      subjectName: secSub?.subjects?.name ?? secSub?.code ?? "Subject",
      isSubmitted: a.is_submitted,
    };
  });

  const submittedCount = assignments.filter((a) => a.isSubmitted).length;

  return (
    <div className="space-y-8 animate-in fade-in-50 duration-300">
      {/* Subject Teacher Welcome Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-teal-900 via-cyan-900 to-slate-900 p-6 sm:p-8 text-white shadow-lg">
        <div className="relative z-10 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="bg-teal-400 text-slate-950 hover:bg-teal-400 font-bold text-xs">
              Subject Teacher Workspace
            </Badge>
            <span className="text-xs text-teal-200 font-medium">
              {assignments.length} Assigned Subject{assignments.length === 1 ? "" : "s"} • {submittedCount}/{assignments.length} Submitted
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Assalamu Alaikum, {profile.full_name}
          </h1>

          <p className="text-sm text-slate-300 max-w-2xl">
            Enter 1st CA (0–20), 2nd CA (0–20), and Terminal Exam (0–60) scores for your assigned classes and submit completed scoresheets for report card compilation.
          </p>
        </div>
      </div>

      {/* Assigned Subjects Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold tracking-tight">Assigned Subject Offerings</h2>
          <Link
            href="/portal/teacher/scores"
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors"
          >
            <PenTool className="h-3.5 w-3.5" />
            <span>Open All Scoresheets</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {assignments.map((item) => (
            <Card key={item.id} className="border-border/70 hover:border-teal-500/50 transition-all">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="outline" className="text-[10px] font-bold text-teal-700 dark:text-teal-300">
                    {item.subjectCode}
                  </Badge>
                  {item.isSubmitted ? (
                    <Badge className="bg-emerald-600 text-white text-[10px] flex items-center gap-1">
                      <CheckCircle2 className="h-3 w-3" />
                      <span>Submitted</span>
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-[10px] text-amber-600 border-amber-400/50 flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      <span>In Progress</span>
                    </Badge>
                  )}
                </div>
                <CardTitle className="text-sm font-bold mt-2 flex items-center gap-1.5">
                  <BookOpen className="h-4 w-4 text-teal-600 shrink-0" />
                  <span>{item.subjectName}</span>
                </CardTitle>
                <CardDescription className="text-xs">
                  Class: <span className="font-semibold text-foreground">{item.className}</span> ({item.academicSection.toUpperCase()})
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Link
                  href={`/portal/teacher/scores?assignment=${item.id}`}
                  className="w-full inline-flex items-center justify-center rounded-lg h-8 px-2.5 text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white transition-colors"
                >
                  {item.isSubmitted ? "View Submitted Scoresheet" : "Enter CA & Exam Scores"}
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
