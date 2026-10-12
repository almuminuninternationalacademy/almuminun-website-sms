import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getStudentReportCardData } from "@/lib/reports/actions";
import { ReportCardSheet } from "@/components/reports/report-card-sheet";
import { PrintToolbar } from "@/components/reports/print-toolbar";

export const metadata: Metadata = {
  title: "Student Report Card Print | Admin Portal",
  description: "Official printable student term report sheet.",
};

interface PageProps {
  params: Promise<{ classId: string; studentId: string }>;
}

export default async function StudentReportCardPrintPage({ params }: PageProps) {
  await requireRole(["admin"]);
  const { classId, studentId } = await params;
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

  const data = await getStudentReportCardData(studentId, classId, currentTerm.id);
  if (!data) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-slate-100 print:bg-white print:min-h-0">
      <PrintToolbar
        backHref={`/portal/admin/reports?classId=${classId}`}
        title={`${data.student.fullName} (${data.student.admissionNumber})`}
        subtitle={`${data.classInfo.className} • ${data.classInfo.termName.toUpperCase()} TERM • Position: ${data.student.positionOrdinal}`}
        documentCount={1}
        downloadPdfHref={`/api/pdf/report-card/${studentId}/${currentTerm.id}`}
      />

      <div className="py-6 print:py-0">
        <ReportCardSheet
          classInfo={data.classInfo}
          student={data.student}
          pageBreakAfter={false}
        />
      </div>
    </div>
  );
}
