"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  CheckCircle2,
  AlertCircle,
  Loader2,
  Printer,
  Calendar,
  Lock,
  Unlock,
  Sparkles,
  ExternalLink,
} from "lucide-react";
import { publishTermAction, unpublishTermAction } from "@/lib/reports/actions";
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
  const [resumptionDate, setResumptionDate] = React.useState(nextTermBegins ?? "");
  const [isPublishConfirmOpen, setIsPublishConfirmOpen] = React.useState(false);
  const [isUnpublishing, setIsUnpublishing] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ type: "success" | "error"; text: string } | null>(null);

  const isPublished = termStatus === "published";
  const isReady = termStatus === "scores_complete";

  const handleConfirmPublish = async () => {
    setFeedback(null);

    const res = await publishTermAction({
      classId,
      termId,
      nextTermBegins: resumptionDate.trim() ? resumptionDate.trim() : undefined,
    });

    if (!res.success) {
      return { error: res.error || "Failed to publish term results." };
    }

    const msg = res.message || `Published ${className} (${termName} Term) results.`;
    setFeedback({ type: "success", text: msg });
    toast.success(msg);
    router.refresh();
  };

  const handleUnpublish = async () => {
    setIsUnpublishing(true);
    setFeedback(null);

    const res = await unpublishTermAction({
      classId,
      termId,
    });

    setIsUnpublishing(false);
    if (res.success) {
      const msg = res.message || `Unpublished ${className} (${termName} Term).`;
      setFeedback({ type: "success", text: msg });
      toast.success(msg);
      router.refresh();
    } else {
      const errMsg = res.error || "Failed to unpublish.";
      setFeedback({ type: "error", text: errMsg });
      toast.error(errMsg);
    }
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
        {feedback && (
          <div
            className={`p-3 rounded-lg border text-xs flex items-center gap-2 ${
              feedback.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200"
                : "bg-red-50 border-red-200 text-red-900 dark:bg-red-950/40 dark:border-red-800 dark:text-red-200"
            }`}
          >
            {feedback.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          {/* Resumption Date Input */}
          <div className="md:col-span-5 space-y-1.5">
            <Label htmlFor="resumptionDate" className="text-xs font-bold flex items-center gap-1.5 text-slate-800 dark:text-slate-200">
              <Calendar className="h-3.5 w-3.5 text-blue-600" />
              <span>Next Term Resumption Date (Optional)</span>
            </Label>
            <Input
              id="resumptionDate"
              type="date"
              value={resumptionDate}
              onChange={(e) => setResumptionDate(e.target.value)}
              disabled={isUnpublishing}
              className="h-9 text-xs"
              placeholder="YYYY-MM-DD"
            />
            <p className="text-[11px] text-muted-foreground">
              Will appear on printed report sheets as &quot;NEXT TERM BEGINS&quot;.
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
                onClick={handleUnpublish}
                disabled={isUnpublishing}
                className="h-9 text-xs font-semibold text-amber-700 hover:text-amber-800 border-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 gap-1.5 cursor-pointer"
              >
                {isUnpublishing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Unlock className="h-3.5 w-3.5" />
                )}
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
          { label: "Resumption Date", value: resumptionDate.trim() || "Not set" },
        ]}
        confirmLabel="Publish Results"
        onConfirm={handleConfirmPublish}
      />
    </Card>
  );
}
