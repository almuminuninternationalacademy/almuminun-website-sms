"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, Printer, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { MissingReportFieldItem } from "@/lib/reports/missing-fields";

interface MissingReportFieldsBannerProps {
  backHref: string;
  missingItems: MissingReportFieldItem[];
}

export function MissingReportFieldsBanner({
  backHref,
  missingItems,
}: MissingReportFieldsBannerProps) {
  const [dismissed, setDismissed] = React.useState(false);

  if (missingItems.length === 0 || dismissed) {
    return null;
  }

  return (
    <div className="print:hidden max-w-5xl mx-auto px-4 pt-4">
      <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-950 shadow-xs">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <p className="text-xs sm:text-sm font-bold text-amber-950">
                Some report card details have not been provided yet
              </p>
              <p className="text-xs text-amber-900">
                Missing fields will appear blank on the printed sheet. You can return to complete them now or go ahead to print as-is.
              </p>
              <ul className="list-disc pl-4 space-y-0.5 text-xs text-amber-900">
                {missingItems.map((item) => (
                  <li key={item.key}>
                    <span className="font-semibold">{item.label}:</span> {item.detail}
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap items-center gap-2 pt-2">
                <Link href={backHref}>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs font-semibold border-amber-400 bg-white hover:bg-amber-100 text-amber-950 gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Return to Complete</span>
                  </Button>
                </Link>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => window.print()}
                  className="h-8 text-xs font-semibold bg-amber-700 hover:bg-amber-800 text-white gap-1.5 cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Go Ahead to Print</span>
                </Button>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Dismiss missing fields notice"
            className="text-amber-700 hover:text-amber-950 p-1 rounded cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
