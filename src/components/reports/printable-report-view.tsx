"use client";

import * as React from "react";
import { PrintToolbar } from "@/components/reports/print-toolbar";
import { ReportCardSheet } from "@/components/reports/report-card-sheet";
import { MissingReportFieldsBanner } from "@/components/reports/missing-report-fields-banner";
import type { MissingReportFieldItem } from "@/lib/reports/missing-fields";
import type {
  ClassReportCardsCalculation,
  StudentReportCalculation,
} from "@/lib/reports/engine";

interface PrintableReportViewProps {
  backHref: string;
  title: string;
  subtitle?: string;
  documentCount: number;
  basePdfHref?: string;
  documentTitle?: string;
  missingItems: MissingReportFieldItem[];
  classInfo: Omit<ClassReportCardsCalculation, "students">;
  students: StudentReportCalculation[];
  emptyMessage?: string;
}

/**
 * Interactive client wrapper for Admin/Staff report card print views.
 * Lets admins toggle Position and Attendance ON/OFF before printing or
 * downloading the official PDF.
 */
export function PrintableReportView({
  backHref,
  title,
  subtitle,
  documentCount,
  basePdfHref,
  documentTitle,
  missingItems,
  classInfo,
  students,
  emptyMessage = "No students found in this class.",
}: PrintableReportViewProps) {
  const [showPosition, setShowPosition] = React.useState(true);
  const [showAttendance, setShowAttendance] = React.useState(true);

  const downloadPdfHref = React.useMemo(() => {
    if (!basePdfHref) return undefined;
    if (showPosition && showAttendance) return basePdfHref;
    const params = new URLSearchParams();
    params.set("showPosition", showPosition ? "1" : "0");
    params.set("showAttendance", showAttendance ? "1" : "0");
    return `${basePdfHref}?${params.toString()}`;
  }, [basePdfHref, showPosition, showAttendance]);

  return (
    <div className="min-h-screen bg-slate-100 print:bg-white print:min-h-0">
      <PrintToolbar
        backHref={backHref}
        title={title}
        subtitle={subtitle}
        documentCount={documentCount}
        downloadPdfHref={downloadPdfHref}
        documentTitle={documentTitle}
        showPosition={showPosition}
        onTogglePosition={() => setShowPosition((p) => !p)}
        showAttendance={showAttendance}
        onToggleAttendance={() => setShowAttendance((a) => !a)}
      />

      <MissingReportFieldsBanner backHref={backHref} missingItems={missingItems} />

      <div
        className={
          students.length > 1
            ? "py-6 print:py-0 space-y-8 print:space-y-0"
            : "py-6 print:py-0"
        }
      >
        {students.length === 0 ? (
          <div className="max-w-md mx-auto p-8 text-center bg-white rounded-lg border border-slate-300">
            <p className="text-sm font-semibold text-slate-700">{emptyMessage}</p>
          </div>
        ) : (
          students.map((student, idx) => (
            <ReportCardSheet
              key={student.studentId}
              classInfo={classInfo}
              student={student}
              pageBreakAfter={idx < students.length - 1}
              showPosition={showPosition}
              showAttendance={showAttendance}
            />
          ))
        )}
      </div>
    </div>
  );
}
