import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getClassReportCardsData } from "@/lib/reports/actions";
import { ReportCardSheet } from "@/components/reports/report-card-sheet";
import { PrintToolbar } from "@/components/reports/print-toolbar";
import { MissingReportFieldsBanner } from "@/components/reports/missing-report-fields-banner";
import { getMissingReportFields } from "@/lib/reports/missing-fields";
import { buildClassReportFilename } from "@/lib/reports/filename";

export const metadata: Metadata = {
  title: "Batch Report Cards Print | Admin Portal",
  description: "Official printable term report sheets for students.",
};

interface PageProps {
  params: Promise<{ classId: string }>;
}

export default async function BatchReportCardsPrintPage({ params }: PageProps) {
  await requireRole(["admin"]);
  const { classId } = await params;
  const supabase = await createClient();

  // Get current active term
  const { data: currentTerm } = await supabase
    .from("terms")
    .select("id, name")
    .eq("is_current", true)
    .single();

  if (!currentTerm) {
    notFound();
  }

  const reportData = await getClassReportCardsData(classId, currentTerm.id);
  if (!reportData) {
    notFound();
  }

  const missingItems = getMissingReportFields({
    academicSection: reportData.academicSection,
    nextTermBegins: reportData.nextTermBegins,
    students: reportData.students,
    signatures: reportData.signatures,
  });

  const pdfDocumentTitle = buildClassReportFilename({
    className: reportData.className,
    termName: reportData.termName,
    sessionLabel: reportData.sessionLabel,
  });

  return (
    <div className="min-h-screen bg-slate-100 print:bg-white print:min-h-0">
      <PrintToolbar
        backHref={`/portal/admin/reports?classId=${classId}`}
        title={`Batch Report Cards: ${reportData.className}`}
        subtitle={`${reportData.sessionLabel} • ${reportData.termName.toUpperCase()} TERM`}
        documentCount={reportData.students.length}
        documentTitle={pdfDocumentTitle}
      />

      <MissingReportFieldsBanner
        backHref={`/portal/admin/reports?classId=${classId}`}
        missingItems={missingItems}
      />

      <div className="py-6 print:py-0 space-y-8 print:space-y-0">
        {reportData.students.length === 0 ? (
          <div className="max-w-md mx-auto p-8 text-center bg-white rounded-lg border border-slate-300">
            <p className="text-sm font-semibold text-slate-700">No students found in this class.</p>
          </div>
        ) : (
          reportData.students.map((student, idx) => (
            <ReportCardSheet
              key={student.studentId}
              classInfo={reportData}
              student={student}
              pageBreakAfter={idx < reportData.students.length - 1}
            />
          ))
        )}
      </div>
    </div>
  );
}
