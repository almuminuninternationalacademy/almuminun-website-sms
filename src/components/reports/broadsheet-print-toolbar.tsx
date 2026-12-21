"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Eye, EyeOff, Printer } from "lucide-react";

interface BroadsheetPrintToolbarProps {
  backHref: string;
  title: string;
  subtitle: string;
  includesDrafts: boolean;
  draftToggleHref: string;
  documentTitle: string;
}

export function BroadsheetPrintToolbar({
  backHref,
  title,
  subtitle,
  includesDrafts,
  draftToggleHref,
  documentTitle,
}: BroadsheetPrintToolbarProps) {
  React.useEffect(() => {
    const previousTitle = document.title;
    document.title = documentTitle;
    return () => {
      document.title = previousTitle;
    };
  }, [documentTitle]);

  return (
    <>
      <style>{`@media print { @page { size: A4 landscape; margin: 6mm; } }`}</style>
      <div className="print:hidden sticky top-0 z-30 bg-slate-900 text-white border-b border-slate-700 px-3 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link href={backHref}>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-8 px-2 text-xs text-slate-200 hover:bg-slate-800 hover:text-white cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5 mr-1" />
              Back
            </Button>
          </Link>
          <div className="min-w-0">
            <h1 className="text-xs sm:text-sm font-bold truncate">{title}</h1>
            <p className="text-[10px] text-slate-400 truncate">{subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link href={draftToggleHref}>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className={`h-8 text-xs font-semibold cursor-pointer ${
                includesDrafts
                  ? "border-amber-400 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30"
                  : "border-slate-600 bg-slate-800 text-slate-100 hover:bg-slate-700"
              }`}
            >
              {includesDrafts ? (
                <>
                  <EyeOff className="h-3.5 w-3.5 mr-1" />
                  Submitted Only
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5 mr-1" />
                  Preview Drafts
                </>
              )}
            </Button>
          </Link>

          <Button
            type="button"
            size="sm"
            onClick={() => window.print()}
            className="h-8 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5 mr-1" />
            Print A4 Landscape
          </Button>
        </div>
      </div>
    </>
  );
}
