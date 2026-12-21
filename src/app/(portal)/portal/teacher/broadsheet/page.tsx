import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAuth } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getClassReportCardsData } from "@/lib/reports/actions";
import { buildClassBroadsheet } from "@/lib/reports/broadsheet";
import { getCanonicalSchoolIdentity } from "@/lib/settings/school-identity.server";
import { sanitizePdfFilenamePart } from "@/lib/reports/filename";
import { ClassBroadsheetTable } from "@/components/reports/class-broadsheet-table";
import { BroadsheetPrintToolbar } from "@/components/reports/broadsheet-print-toolbar";

export const metadata: Metadata = {
  title: "Class Broadsheet (A4 Landscape) | Form Master Workspace",
  description: "Printable A4 landscape broadsheet for your homeroom class.",
};

interface PageProps {
  searchParams: Promise<{ classId?: string; drafts?: string }>;
}

export default async function TeacherClassBroadsheetPage({
  searchParams,
}: PageProps) {
  const { user, profile } = await requireAuth();
  const query = await searchParams;
  const includeDrafts = query.drafts === "1";
  const supabase = await createClient();

  const { data: currentTerm } = await supabase
    .from("terms")
    .select("id, name")
    .eq("is_current", true)
    .single();

  if (!currentTerm) {
    notFound();
  }

  let classId = query.classId;
  if (!classId) {
    const { data: fmRow } = await supabase
      .from("class_teachers")
      .select("class_id")
      .eq("teacher_id", user.id)
      .eq("term_id", currentTerm.id)
      .limit(1)
      .maybeSingle();
    classId = fmRow?.class_id;
  }

  if (!classId) {
    notFound();
  }

  // Authorize: must be Form Master of this class+term OR an admin
  if (profile.role !== "admin") {
    const { data: fmCheck } = await supabase
      .from("class_teachers")
      .select("id")
      .eq("teacher_id", user.id)
      .eq("class_id", classId)
      .eq("term_id", currentTerm.id)
      .maybeSingle();
    if (!fmCheck) {
      notFound();
    }
  }

  const [calc, schoolIdentity] = await Promise.all([
    getClassReportCardsData(classId, currentTerm.id, { includeDrafts }),
    getCanonicalSchoolIdentity(),
  ]);

  if (!calc) {
    notFound();
  }

  const broadsheet = buildClassBroadsheet(calc, {
    includesDrafts: includeDrafts,
  });
  const docTitle = `${sanitizePdfFilenamePart(calc.className)}_Broadsheet_${sanitizePdfFilenamePart(
    `${calc.termName}-${calc.sessionLabel}`
  )}${includeDrafts ? "_DRAFT-PREVIEW" : ""}`;

  return (
    <div className="min-h-screen bg-slate-100 print:bg-white print:min-h-0">
      <BroadsheetPrintToolbar
        backHref={`/portal/teacher/remarks?classId=${classId}`}
        title={`Broadsheet: ${calc.className}`}
        subtitle={`${calc.sessionLabel} • ${calc.termName.toUpperCase()} TERM${
          includeDrafts ? " • DRAFT PREVIEW" : " • Submitted Scores Only"
        }`}
        includesDrafts={includeDrafts}
        draftToggleHref={
          includeDrafts
            ? `/portal/teacher/broadsheet?classId=${classId}`
            : `/portal/teacher/broadsheet?classId=${classId}&drafts=1`
        }
        documentTitle={docTitle}
      />

      <div className="max-w-[1400px] mx-auto p-3 sm:p-6 print:p-0 print:max-w-none">
        <div className="bg-white text-slate-900 rounded-lg border border-slate-300 p-4 sm:p-6 print:border-none print:rounded-none print:p-2 space-y-3">
          <header className="text-center border-b-2 border-slate-900 pb-2">
            <p dir="rtl" className="text-sm font-bold text-blue-900 font-serif">
              {schoolIdentity.schoolNameAr}
            </p>
            <h2 className="text-sm sm:text-base font-black text-blue-950 uppercase tracking-tight">
              {schoolIdentity.schoolNameEn}
            </h2>
            <p className="text-[10px] text-slate-600 uppercase font-semibold">
              {calc.sessionLabel} • {calc.termName.toUpperCase()} TERM • CLASS BROADSHEET
              {includeDrafts ? " (DRAFT PREVIEW — NOT OFFICIAL)" : " (SUBMITTED SCORES ONLY)"}
            </p>
          </header>

          <ClassBroadsheetTable data={broadsheet} defaultExpanded printMode />
        </div>
      </div>
    </div>
  );
}
