import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getClassReportCardsData } from "@/lib/reports/actions";
import { PrintableReportView } from "@/components/reports/printable-report-view";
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
    <PrintableReportView
      backHref={`/portal/admin/reports?classId=${classId}`}
      title={`Batch Report Cards: ${reportData.className}`}
      subtitle={`${reportData.sessionLabel} • ${reportData.termName.toUpperCase()} TERM`}
      documentCount={reportData.students.length}
      documentTitle={pdfDocumentTitle}
      missingItems={missingItems}
      classInfo={reportData}
      students={reportData.students}
    />
  );
}
