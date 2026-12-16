"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Printer, FileDown } from "lucide-react";

interface PrintToolbarProps {
  backHref: string;
  title: string;
  subtitle?: string;
  documentCount?: number;
  downloadPdfHref?: string;
  /** Exact document.title applied for Chrome's Save as PDF filename (restored on unmount). */
  documentTitle?: string;
}

export function PrintToolbar({
  backHref,
  title,
  subtitle,
  documentCount,
  downloadPdfHref,
  documentTitle,
}: PrintToolbarProps) {
  React.useEffect(() => {
    if (!documentTitle) return;
    const previousTitle = document.title;
    document.title = documentTitle;
    return () => {
      document.title = previousTitle;
    };
  }, [documentTitle]);

  const handlePrint = () => {
    if (documentTitle) {
      document.title = documentTitle;
    }
    window.print();
  };

  return (
    <div className="print:hidden sticky top-0 z-50 bg-slate-900/95 backdrop-blur-md text-white border-b border-slate-800 px-4 py-3 shadow-lg">
      <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href={backHref}>
            <Button
              variant="outline"
              size="sm"
              className="bg-slate-800 hover:bg-slate-700 text-white border-slate-700 h-8 gap-1.5"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </Button>
          </Link>
          <div>
            <h1 className="text-sm font-bold text-white flex items-center gap-2">
              <span>{title}</span>
              {documentCount !== undefined && (
                <span className="text-[10px] bg-blue-600 px-2 py-0.5 rounded-full font-medium">
                  {documentCount} {documentCount === 1 ? "sheet" : "sheets"}
                </span>
              )}
            </h1>
            {subtitle && <p className="text-[11px] text-slate-400">{subtitle}</p>}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {downloadPdfHref ? (
            <a href={downloadPdfHref} download>
              <Button
                size="sm"
                className="bg-blue-600 hover:bg-blue-500 text-white font-semibold gap-1.5 shadow-sm"
              >
                <FileDown className="h-4 w-4" />
                <span>Download Official PDF</span>
              </Button>
            </a>
          ) : null}

          <Button
            onClick={handlePrint}
            variant={downloadPdfHref ? "outline" : "default"}
            size="sm"
            className={
              downloadPdfHref
                ? "bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700 font-medium gap-1.5"
                : "bg-blue-600 hover:bg-blue-500 text-white font-semibold gap-1.5 shadow-sm"
            }
          >
            <Printer className="h-4 w-4" />
            <span>{downloadPdfHref ? "Print Directly" : "Print Report Cards"}</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
