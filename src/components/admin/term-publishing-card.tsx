"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Printer,
  Calendar,
  Lock,
  Unlock,
  Sparkles,
  ExternalLink,
} from "lucide-react";
import { publishTermAction, unpublishTermAction } from "@/lib/reports/actions";
import { formatShortDate } from "@/lib/academic/school-days";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";

interface TermPublishingCardProps {
  classId: string;
  className: string;
  termId: string;
  termName: string;
  sessionLabel: string;
  termStatus: "scores_pending" | "scores_complete" | "published";
  nextTermBegins: string | null;
  totalStudents: number;
  unsubmittedCount: number;
}

export function TermPublishingCard({
  classId,
  className,
  termId,
  termName,
  sessionLabel,
  termStatus,
  nextTermBegins,
  totalStudents,
  unsubmittedCount,
}: TermPublishingCardProps) {
  const router = useRouter();
  const [isPublishConfirmOpen, setIsPublishConfirmOpen] = React.useState(false);
  const [isUnpublishConfirmOpen, setIsUnpublishConfirmOpen] = React.useState(false);

  const isPublished = termStatus === "published";
  const isReady = termStatus === "scores_complete";
  const formattedResumption = nextTermBegins ? formatShortDate(nextTermBegins) : null;

  const handleConfirmPublish = async () => {
    const res = await publishTermAction({
      classId,
      termId,
      nextTermBegins: nextTermBegins && nextTermBegins.trim() ? nextTermBegins.trim() : undefined,
    });

    if (!res.success) {
      return { error: res.error || "Failed to publish term results." };
    }

    toast.success(res.message || `Published ${className} (${termName} Term) results.`);
    router.refresh();
  };

  const handleConfirmUnpublish = async () => {
    const res = await unpublishTermAction({
      classId,
      termId,
    });

    if (!res.success) {
      return { error: res.error || "Failed to unpublish." };
    }

    toast.success(res.message || `Unpublished ${className} (${termName} Term).`);
    router.refresh();
  };

  return (
    <Card className="border-border/70 shadow-xs overflow-hidden">
      <CardHeader className="p-4 sm:p-5 bg-muted/20 border-b border-border/70 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <CardTitle className="text-base sm:text-lg font-bold flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-blue-600" />
              <span>Term Publishing & Official Report Cards</span>
            </CardTitle>
            <Badge
              variant="outline"
              className={`text-[11px] font-semibold uppercase tracking-wider ${
                isPublished
                  ? "bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300"
                  : isReady
                  ? "bg-sky-50 text-sky-800 border-sky-300 dark:bg-sky-950/40 dark:text-sky-300"
                  : "bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/40 dark:text-amber-300"
              }`}
            >
              {isPublished ? "Published" : isReady ? "Scores Complete" : "Scores Pending"}
            </Badge>
          </div>
          <CardDescription className="text-xs mt-0.5">
            {className} • {sessionLabel} ({termName.toUpperCase()} TERM)
          </CardDescription>
        </div>

        {/* Action Shortcuts */}
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/portal/admin/reports/${classId}/print`} target="_blank">
            <Button
              variant="outline"
              size="sm"
              className="h-8 gap-1.5 text-xs font-semibold bg-card hover:bg-muted border-border/80"
            >
              <Printer className="h-3.5 w-3.5 text-blue-600" />
              <span>Batch Print Report Cards</span>
              <ExternalLink className="h-3 w-3 text-muted-foreground ml-0.5" />
            </Button>
          </Link>
        </div>
      </CardHeader>

      <CardContent className="p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          {/* School-Wide Resumption Date Summary (Configured in Sessions & Terms) */}
          <div className="md:col-span-5 space-y-1.5">
            <div className="rounded-lg border border-border/70 bg-muted/30 px-3 py-2.5 flex items-center justify-between gap-2">
              <div className="space-y-0.5">
                <p className="text-[11px] font-bold flex items-center gap-1.5 text-slate-800 dark:text-slate-200">
                  <Calendar className="h-3.5 w-3.5 text-blue-600" />
                  <span>Next Term Resumption Date</span>
                </p>
                <p className="text-xs font-semibold text-foreground">
                  {formattedResumption ? (
                    <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                      <Lock className="h-3 w-3" />
                      {formattedResumption}
                    </span>
                  ) : (
                    <span className="text-amber-700 dark:text-amber-400">
                      Not set yet (school-wide)
                    </span>
                  )}
                </p>
              </div>
              <Link
                href="/portal/admin/sessions"
                className="text-[11px] font-semibold text-blue-700 dark:text-blue-400 hover:underline shrink-0"
              >
                {formattedResumption ? "View in Sessions →" : "Set in Sessions →"}
              </Link>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Managed school-wide in Sessions &amp; Terms and printed on all report cards as &quot;NEXT TERM BEGINS&quot;.
            </p>
          </div>

          {/* Publishing Information / Status */}
          <div className="md:col-span-3 flex flex-col justify-end text-xs space-y-1">
            <div className="flex items-center justify-between text-muted-foreground">
              <span>Total Students:</span>
              <span className="font-semibold text-foreground">{totalStudents}</span>
            </div>
            <div className="flex items-center justify-between text-muted-foreground">
              <span>Pending Sheets:</span>
              <span className={`font-semibold ${unsubmittedCount > 0 ? "text-amber-600" : "text-emerald-600"}`}>
                {unsubmittedCount === 0 ? "All Submitted" : `${unsubmittedCount} Pending`}
              </span>
            </div>
          </div>

          {/* Publish / Unpublish Actions */}
          <div className="md:col-span-4 flex items-center gap-2 justify-end">
            {isPublished ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsUnpublishConfirmOpen(true)}
                className="h-9 text-xs font-semibold text-amber-700 hover:text-amber-800 border-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 gap-1.5 cursor-pointer"
              >
                <Unlock className="h-3.5 w-3.5" />
                <span>Unpublish Term</span>
              </Button>
            ) : (
              <Button
                onClick={() => setIsPublishConfirmOpen(true)}
                size="sm"
                className="h-9 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shadow-xs cursor-pointer"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>Publish Term Results</span>
              </Button>
            )}
          </div>
        </div>
      </CardContent>

      <ConfirmDialog
        open={isPublishConfirmOpen}
        onOpenChange={setIsPublishConfirmOpen}
        title={`Publish ${className} results?`}
        description={`Results and report cards for ${className} (${sessionLabel}, ${termName} Term) will become visible to parents immediately and score editing will be locked.`}
        details={[
          { label: "Class", value: className },
          { label: "Session & Term", value: `${sessionLabel} • ${termName} Term` },
          { label: "Students", value: `${totalStudents}` },
          { label: "Resumption Date", value: formattedResumption || "Not set" },
        ]}
        confirmLabel="Publish Results"
        onConfirm={handleConfirmPublish}
      />

      <ConfirmDialog
        open={isUnpublishConfirmOpen}
        onOpenChange={setIsUnpublishConfirmOpen}
        title={`Unpublish ${className} results?`}
        description={`Are you sure you want to unpublish ${className} (${sessionLabel}, ${termName} Term)? Parents will no longer see these results until they are published again.`}
        details={[
          { label: "Class", value: className },
          { label: "Session & Term", value: `${sessionLabel} • ${termName} Term` },
        ]}
        confirmLabel="Yes, Unpublish"
        variant="destructive"
        onConfirm={handleConfirmUnpublish}
      />
    </Card>
  );
}
