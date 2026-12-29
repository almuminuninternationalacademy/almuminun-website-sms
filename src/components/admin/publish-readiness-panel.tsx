"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Loader2,
  Lock,
} from "lucide-react";

export interface ClassPendingSubjectDetail {
  subjectCode: string;
  subjectName: string;
  teacherName: string;
}

export interface ClassReadinessSummary {
  classId: string;
  className: string;
  academicSection: string;
  termStatus: string;
  activeStudentCount: number;
  totalAssignments: number;
  submittedAssignments: number;
  pendingSubjects: ClassPendingSubjectDetail[];
  formMasterRemarksFilled: number;
  adminCommentsFilled: number;
  isDaarulQuran: boolean;
  hifzSubmittedCount: number;
  hasIssues: boolean;
  issueCount: number;
}

interface PublishReadinessPanelProps {
  summaries: ClassReadinessSummary[];
  selectedClassId: string;
}

/**
 * Collapsible all-classes pre-publish checklist for `/portal/admin/reports`.
 * Lets the Principal / Headmistress spot every pending scoresheet, missing
 * remark, missing admin comment, and pending Daarul-Qur'an Hifz record across
 * all classes in one dropdown instead of checking classes one by one.
 */
export function PublishReadinessPanel({
  summaries,
  selectedClassId,
}: PublishReadinessPanelProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = React.useState(false);
  const [isPending, startTransition] = React.useTransition();
  const [loadingClassId, setLoadingClassId] = React.useState<string | null>(null);

  const publishedCount = summaries.filter((s) => s.termStatus === "published").length;
  const readyCount = summaries.filter((s) => s.termStatus !== "published" && !s.hasIssues).length;
  const withIssuesCount = summaries.filter((s) => s.termStatus !== "published" && s.hasIssues).length;

  const handleOpenClass = (classId: string) => {
    setLoadingClassId(classId);
    startTransition(() => {
      router.push(`?classId=${classId}`);
    });
  };

  return (
    <Card className="border-border/70 shadow-xs overflow-hidden">
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-expanded={isOpen}
        className="w-full px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-left bg-muted/20 hover:bg-muted/40 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          {isOpen ? (
            <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
          ) : (
            <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
          )}
          <span className="text-xs sm:text-sm font-bold text-foreground">
            All-Classes Publish Readiness Checklist
          </span>
          <span className="text-[11px] text-muted-foreground hidden sm:inline">
            ({summaries.length} classes)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {publishedCount > 0 && (
            <Badge className="text-[10px] font-semibold bg-emerald-600/10 text-emerald-700 border-emerald-500/30">
              <Lock className="h-2.5 w-2.5 mr-1" />
              {publishedCount} Published
            </Badge>
          )}
          {readyCount > 0 && (
            <Badge className="text-[10px] font-semibold bg-blue-500/10 text-blue-700 border-blue-500/30">
              <CheckCircle2 className="h-2.5 w-2.5 mr-1" />
              {readyCount} Ready
            </Badge>
          )}
          {withIssuesCount > 0 ? (
            <Badge className="text-[10px] font-semibold bg-amber-500/10 text-amber-800 border-amber-500/30">
              <AlertTriangle className="h-2.5 w-2.5 mr-1" />
              {withIssuesCount} With Pending Issues
            </Badge>
          ) : (
            <Badge className="text-[10px] font-semibold bg-emerald-500/10 text-emerald-700 border-emerald-500/30">
              All Clear
            </Badge>
          )}
        </div>
      </button>

      {isOpen && (
        <div className="border-t border-border/60 divide-y divide-border/50 max-h-[26rem] overflow-y-auto">
          {summaries.map((s) => {
            const isSelected = s.classId === selectedClassId;
            const isLoadingThis = isPending && loadingClassId === s.classId;
            const isPublished = s.termStatus === "published";
            const missingScores = s.totalAssignments - s.submittedAssignments;
            const missingFt = Math.max(0, s.activeStudentCount - s.formMasterRemarksFilled);
            const missingAdmin = Math.max(0, s.activeStudentCount - s.adminCommentsFilled);
            const missingHifz = s.isDaarulQuran
              ? Math.max(0, s.activeStudentCount - s.hifzSubmittedCount)
              : 0;

            return (
              <div
                key={s.classId}
                className={`px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 text-xs ${
                  isSelected ? "bg-blue-50/50 dark:bg-blue-950/20" : "bg-card"
                }`}
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-foreground">{s.className}</span>
                    <span className="text-[10px] uppercase text-muted-foreground">
                      ({s.academicSection})
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      • {s.activeStudentCount} student{s.activeStudentCount === 1 ? "" : "s"}
                    </span>
                    {isPublished ? (
                      <Badge className="text-[9.5px] bg-emerald-500/10 text-emerald-700 border-emerald-500/30">
                        Published
                      </Badge>
                    ) : s.hasIssues ? (
                      <Badge className="text-[9.5px] bg-amber-500/10 text-amber-800 border-amber-500/30">
                        {s.issueCount} Pending {s.issueCount === 1 ? "Item" : "Items"}
                      </Badge>
                    ) : (
                      <Badge className="text-[9.5px] bg-blue-500/10 text-blue-700 border-blue-500/30">
                        Ready to Publish
                      </Badge>
                    )}
                  </div>

                  {/* Per-category checklist badges */}
                  <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
                    <span
                      className={`px-2 py-0.5 rounded border font-medium ${
                        missingScores === 0 && s.totalAssignments > 0
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300"
                          : "bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/30 dark:text-amber-300"
                      }`}
                    >
                      Scores: {s.submittedAssignments}/{s.totalAssignments}
                      {missingScores > 0 ? ` (${missingScores} pending)` : ""}
                    </span>

                    <span
                      className={`px-2 py-0.5 rounded border font-medium ${
                        missingFt === 0
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300"
                          : "bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/30 dark:text-amber-300"
                      }`}
                    >
                      Form Master: {s.formMasterRemarksFilled}/{s.activeStudentCount}
                      {missingFt > 0 ? ` (${missingFt} missing)` : ""}
                    </span>

                    <span
                      className={`px-2 py-0.5 rounded border font-medium ${
                        missingAdmin === 0
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300"
                          : "bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/30 dark:text-amber-300"
                      }`}
                    >
                      Admin Comments: {s.adminCommentsFilled}/{s.activeStudentCount}
                      {missingAdmin > 0 ? ` (${missingAdmin} missing)` : ""}
                    </span>

                    {s.isDaarulQuran && (
                      <span
                        className={`px-2 py-0.5 rounded border font-medium ${
                          missingHifz === 0
                            ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300"
                            : "bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/30 dark:text-amber-300"
                        }`}
                      >
                        Hifz: {s.hifzSubmittedCount}/{s.activeStudentCount}
                        {missingHifz > 0 ? ` (${missingHifz} pending)` : ""}
                      </span>
                    )}
                  </div>

                  {/* Exact pending subject names & teachers */}
                  {s.pendingSubjects.length > 0 && (
                    <p className="text-[11px] text-amber-800 dark:text-amber-300 leading-snug">
                      <strong>Pending subjects:</strong>{" "}
                      {s.pendingSubjects
                        .map((ps) => `${ps.subjectName} (${ps.teacherName})`)
                        .join(" • ")}
                    </p>
                  )}
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant={isSelected ? "secondary" : "outline"}
                  disabled={isPending || isSelected}
                  onClick={() => handleOpenClass(s.classId)}
                  className="h-7 text-xs font-semibold shrink-0 self-start lg:self-center cursor-pointer"
                >
                  {isLoadingThis ? (
                    <Loader2 className="h-3 w-3 animate-spin mr-1" />
                  ) : null}
                  {isSelected ? "Viewing" : "Open Class →"}
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
