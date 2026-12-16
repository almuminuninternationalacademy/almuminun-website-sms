import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/portal/workspaces.server";
import { resolveLandingPath } from "@/lib/portal/workspaces";
import {
  STUDENT_STATUS_META,
  isActiveStudentStatus,
  normalizeStudentStatus,
} from "@/lib/students/status";
import { isMissingStatusSchemaError } from "@/lib/students/active-query";
import { Button } from "@/components/ui/button";
import {
  GraduationCap,
  ChevronRight,
  HeartHandshake,
  User,
  AlertCircle,
} from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "My Children | Parent Portal",
  description: "View published report cards, academic grades, and daily attendance records for your enrolled children.",
};

export default async function ParentPortalDashboard() {
  const [{ user, profile }, { workspaces, lastActiveWorkspace }] = await Promise.all([
    requireAuth(),
    getWorkspaceContext(),
  ]);

  // Allow pure parents AND any staff member who holds the derived Parent workspace
  if (profile.role !== "parent" && !workspaces.hasParentRole) {
    redirect(resolveLandingPath(profile.role, workspaces, lastActiveWorkspace));
  }

  const supabase = await createClient();

  // Fetch children linked to this parent account via parent_students
  let linkedRes = await supabase
    .from("parent_students")
    .select(`
      id,
      relationship,
      created_at,
      students (
        id,
        full_name,
        admission_number,
        enrollment_year,
        status,
        classes (
          id,
          name,
          academic_section,
          sessions (
            label
          )
        )
      )
    `)
    .eq("parent_id", user.id);

  if (isMissingStatusSchemaError(linkedRes.error)) {
    const fb = await supabase
      .from("parent_students")
      .select(`
        id,
        relationship,
        created_at,
        students (
          id,
          full_name,
          admission_number,
          enrollment_year,
          classes (
            id,
            name,
            academic_section,
            sessions (
              label
            )
          )
        )
      `)
      .eq("parent_id", user.id);
    linkedRes = fb as unknown as typeof linkedRes;
  }

  const linkedChildren = linkedRes.data;

  const children = (linkedChildren ?? [])
    .map((item) => {
      const s = item.students as unknown as {
        id: string;
        full_name: string;
        admission_number: string;
        enrollment_year: number;
        status?: string | null;
        classes: {
          id: string;
          name: string;
          academic_section: "primary" | "jss" | "sss" | "daarul_quran";
          sessions: { label: string } | null;
        } | null;
      } | null;

      if (!s) return null;

      const status = normalizeStudentStatus(s.status);
      return {
        linkId: item.id,
        relationship: item.relationship || "Parent/Guardian",
        studentId: s.id,
        fullName: s.full_name,
        admissionNumber: s.admission_number,
        enrollmentYear: s.enrollment_year,
        status,
        isActive: isActiveStudentStatus(status),
        className: s.classes?.name || "Assigned Class",
        section: s.classes?.academic_section || "primary",
        sessionLabel: s.classes?.sessions?.label || "2026/2027",
      };
    })
    .filter((c): c is NonNullable<typeof c> => c !== null);

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-blue-900 via-blue-950 to-slate-900 text-white p-6 sm:p-8 shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-12 -translate-y-12 w-64 h-64 rounded-full bg-blue-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-amber-300 text-xs font-semibold backdrop-blur-xs">
            <HeartHandshake className="h-3.5 w-3.5" />
            <span>Al-Mu’minun Family Portal</span>
          </div>

          <h1 className="text-xl sm:text-2xl md:text-3xl font-black tracking-tight">
            Welcome to the Parent Portal
          </h1>

          <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
            Monitor your children&apos;s academic journey at Al-Mu’minun International Academy. Access official published term report sheets, review continuous assessment scores, and track attendance.
          </p>
        </div>
      </div>

      {/* Children Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-border/60 pb-3">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-5 w-5 text-blue-600" />
            <h2 className="text-base font-bold text-foreground">My Enrolled Children</h2>
          </div>
          <span className="text-xs font-semibold text-muted-foreground">
            {children.length} {children.length === 1 ? "child linked" : "children linked"}
          </span>
        </div>

        {children.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-8 text-center space-y-3 bg-card">
            <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mx-auto text-muted-foreground">
              <User className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h3 className="font-bold text-sm text-foreground">No Children Linked Yet</h3>
              <p className="text-xs text-muted-foreground max-w-md mx-auto">
                No children are linked to your account yet. Please contact the school office.
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {children.map((child) => child && (
              <div
                key={child.studentId}
                className="rounded-2xl border border-border/80 bg-card p-5 sm:p-6 shadow-sm hover:shadow-md hover:border-blue-500/50 transition-all flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300">
                          {child.section.toUpperCase()}
                        </span>
                        <span className="text-[10px] font-semibold text-muted-foreground">
                          {child.relationship}
                        </span>
                        {!child.isActive && (
                          <span
                            className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${STUDENT_STATUS_META[child.status].badgeClass}`}
                          >
                            {STUDENT_STATUS_META[child.status].label} • Past Records
                          </span>
                        )}
                      </div>
                      <h3 className="text-base sm:text-lg font-black text-foreground">
                        {child.fullName}
                      </h3>
                    </div>

                    <div className="text-right">
                      <span className="text-[9.5px] uppercase font-bold text-muted-foreground block">
                        Admission No.
                      </span>
                      <span className="font-mono font-bold text-xs text-foreground bg-muted px-2 py-0.5 rounded">
                        {child.admissionNumber}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs p-3 rounded-xl bg-muted/30 border border-border/40">
                    <div>
                      <span className="text-[10px] text-muted-foreground uppercase font-bold block">
                        Assigned Class
                      </span>
                      <span className="font-semibold text-foreground">{child.className}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-muted-foreground uppercase font-bold block">
                        Academic Session
                      </span>
                      <span className="font-semibold text-foreground">{child.sessionLabel}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-border/40 flex items-center justify-between gap-2">
                  <Link href={`/portal/parent/${child.studentId}`} className="w-full">
                    <Button className="w-full bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs gap-1.5 py-2">
                      <span>
                        {child.isActive
                          ? "View Academic Records & Attendance"
                          : "View Past Academic Records"}
                      </span>
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Support / Enrolment Note */}
      <div className="p-4 rounded-xl border border-border/60 bg-muted/30 flex items-start gap-3 text-xs text-muted-foreground">
        <AlertCircle className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
        <p leading-relaxed>
          <strong>Need assistance or enrolling another child?</strong> Sibling applications submitted via the Admissions form using this same email address will automatically be linked to your portal upon administrative approval. For enquiries, contact <a href="tel:07066650238" className="text-blue-600 dark:text-sky-400 font-semibold hover:underline">07066650238</a>.
        </p>
      </div>
    </div>
  );
}
