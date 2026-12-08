import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { ClassRosterTable, type ClassRosterStudent } from "@/components/admin/class-roster-table";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowLeft, FileCheck2, GraduationCap, School, UserCheck, Users } from "lucide-react";

export const metadata: Metadata = {
  title: "Class Student Roster | Al-Muminun School",
  description: "View all students enrolled in a specific class arm.",
};

interface PageProps {
  params: Promise<{ classId: string }>;
}

export default async function AdminClassDetailPage({ params }: PageProps) {
  const { profile } = await requireRole(["admin"]);
  const { classId } = await params;
  const supabase = await createClient();

  const { data: cls, error: classErr } = await supabase
    .from("classes")
    .select(`
      id,
      name,
      academic_section,
      session_id,
      sessions (
        label
      )
    `)
    .eq("id", classId)
    .single();

  if (classErr || !cls) {
    notFound();
  }

  // Enforce admin section scope
  if (profile.section_scope === "primary" && cls.academic_section !== "primary") {
    notFound();
  }
  if (
    profile.section_scope === "secondary" &&
    cls.academic_section !== "jss" &&
    cls.academic_section !== "sss"
  ) {
    notFound();
  }
  if (profile.section_scope === "daarul_quran" && cls.academic_section !== "daarul_quran") {
    notFound();
  }

  // Get active term to resolve current Form Master
  const { data: currentTerm } = await supabase
    .from("terms")
    .select("id")
    .eq("is_current", true)
    .maybeSingle();

  let formMasterName: string | null = null;
  if (currentTerm) {
    const { data: fm } = await supabase
      .from("class_teachers")
      .select("profiles ( full_name )")
      .eq("class_id", classId)
      .eq("term_id", currentTerm.id)
      .maybeSingle();
    formMasterName =
      (fm?.profiles as { full_name: string } | null)?.full_name ?? null;
  }

  // Fetch all students in this class including linked parents
  const { data: rawStudents } = await supabase
    .from("students")
    .select(`
      id,
      admission_number,
      full_name,
      enrollment_year,
      student_subject_enrollments (
        id,
        term_id,
        is_active
      ),
      parent_students (
        parent_id,
        relationship,
        profiles:parent_id (
          full_name
        )
      )
    `)
    .eq("class_id", classId)
    .order("full_name", { ascending: true });

  type RawStudent = NonNullable<typeof rawStudents>[number];
  const students: ClassRosterStudent[] = (rawStudents ?? []).map((s: RawStudent) => {
    const enrollments = (s.student_subject_enrollments ?? []) as Array<{
      id: string;
      term_id: string;
      is_active: boolean;
    }>;
    const rawParentLinks = (s.parent_students ?? []) as unknown as Array<{
      parent_id: string;
      relationship: string | null;
      profiles: { full_name: string } | Array<{ full_name: string }> | null;
    }>;
    const activeTermEnrollments = currentTerm
      ? enrollments.filter((e) => e.term_id === currentTerm.id && e.is_active)
      : enrollments.filter((e) => e.is_active);
    return {
      id: s.id,
      admission_number: s.admission_number,
      full_name: s.full_name,
      enrollment_year: s.enrollment_year,
      enrolled_subject_count: activeTermEnrollments.length,
      linked_parents: rawParentLinks.map((pl) => {
        const prof = Array.isArray(pl.profiles) ? pl.profiles[0] : pl.profiles;
        return {
          parentId: pl.parent_id,
          fullName: prof?.full_name ?? "Parent",
          relationship: pl.relationship ?? "parent",
        };
      }),
    };
  });

  const sessionLabel = (cls.sessions as { label: string } | null)?.label ?? "Active Session";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/portal/admin/classes">
          <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5 cursor-pointer">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Classes &amp; Sections</span>
          </Button>
        </Link>

        <div className="flex items-center gap-2">
          <Link href={`/portal/admin/reports?classId=${cls.id}`}>
            <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5 cursor-pointer">
              <FileCheck2 className="h-3.5 w-3.5 text-blue-600" />
              <span>Reports &amp; Publishing</span>
            </Button>
          </Link>
          <Link href="/portal/admin/students">
            <Button size="sm" className="h-8 text-xs gap-1.5 bg-blue-600 hover:bg-blue-700 text-white cursor-pointer">
              <GraduationCap className="h-3.5 w-3.5" />
              <span>Admit Student</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* Class Summary Header */}
      <Card className="border-border/70 shadow-xs">
        <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <School className="h-5 w-5 text-indigo-600" />
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight">{cls.name}</h1>
              <Badge
                variant="outline"
                className="text-[10px] uppercase font-bold text-indigo-600 border-indigo-200"
              >
                {cls.academic_section}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Session: <span className="font-semibold text-foreground">{sessionLabel}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted/40 border border-border/60">
              <Users className="h-4 w-4 text-blue-600" />
              <div>
                <span className="text-muted-foreground block text-[10px]">Enrolled Students</span>
                <span className="font-bold text-foreground">{students.length}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted/40 border border-border/60">
              <UserCheck className="h-4 w-4 text-emerald-600" />
              <div>
                <span className="text-muted-foreground block text-[10px]">Form Master</span>
                <span className="font-bold text-foreground">{formMasterName || "Unassigned"}</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <ClassRosterTable className={cls.name} students={students} />
    </div>
  );
}
