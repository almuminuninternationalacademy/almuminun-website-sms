"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  FileText,
  Save,
  Loader2,
  Unlock,
  School,
  Check,
  Printer,
  ExternalLink,
  Sparkles,
} from "lucide-react";
import { saveAdminCommentAction, reopenSubjectAssignmentAction } from "@/lib/teacher/actions";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ClassBroadsheetTable } from "@/components/reports/class-broadsheet-table";
import type {
  BroadsheetPerformanceSummary,
  ClassBroadsheetData,
} from "@/lib/reports/broadsheet";
import {
  ADMIN_REMARK_TEMPLATES_BY_GRADE,
  GRADE_BAND_LABELS,
  getSuggestedAdminTemplates,
} from "@/lib/reports/remark-templates";
import type { GradeInfo } from "@/lib/reports/engine";

export interface StudentReviewItem {
  student_id: string;
  admission_number: string;
  full_name: string;
  form_teacher_remark: string | null;
  admin_comment: string | null;
  performanceSummary?: BroadsheetPerformanceSummary;
}

export interface ClassSubjectAssignmentItem {
  id: string;
  teacher_id: string;
  teacher_name: string;
  subject_code: string;
  subject_name: string;
  is_submitted: boolean;
  submitted_at: string | null;
}

interface RemarksReviewManagerProps {
  classId: string;
  className: string;
  academicSection: string;
  termId: string;
  termName: string;
  sessionLabel: string;
  termStatus: "scores_pending" | "scores_complete" | "published";
  isPublished: boolean;
  sectionHeadTitle: string; // e.g. "Head of Primary's Comment" or "Principal's Comment"
  assignments: ClassSubjectAssignmentItem[];
  students: StudentReviewItem[];
  broadsheet?: ClassBroadsheetData | null;
  broadsheetFullViewHref?: string;
  broadsheetDraftToggleHref?: string;
  broadsheetError?: string | null;
}

const ALL_GRADE_BANDS: readonly GradeInfo["grade"][] = ["A", "B", "C", "D", "E", "F"];

export function RemarksReviewManager({
  classId,
  className,
  academicSection,
  termId,
  termName,
  sessionLabel,
  termStatus,
  isPublished,
  sectionHeadTitle,
  assignments,
  students,
  broadsheet = null,
  broadsheetFullViewHref,
  broadsheetDraftToggleHref,
  broadsheetError = null,
}: RemarksReviewManagerProps) {
  const router = useRouter();

  // Local comments map: studentId -> string
  const [commentsMap, setCommentsMap] = React.useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    students.forEach((s) => {
      map[s.student_id] = s.admin_comment ?? "";
    });
    return map;
  });

  const [savingStudentId, setSavingStudentId] = React.useState<string | null>(null);
  const [isSavingAll, setIsSavingAll] = React.useState(false);
  const [reopeningAssignmentId, setReopeningAssignmentId] = React.useState<string | null>(null);
  const [reopenCandidate, setReopenCandidate] = React.useState<{
    id: string;
    subjectName: string;
    teacherName: string;
    subjectCode: string;
  } | null>(null);
  const [showAllBandsFor, setShowAllBandsFor] = React.useState<Record<string, boolean>>({});
  const [highlightedStudentId, setHighlightedStudentId] = React.useState<string | null>(null);

  const unsavedStudents = React.useMemo(
    () =>
      students.filter(
        (s) => (commentsMap[s.student_id] ?? "") !== (s.admin_comment ?? "")
      ),
    [students, commentsMap]
  );

  // Warn before closing/reloading tab with unsaved comments
  React.useEffect(() => {
    if (isPublished || unsavedStudents.length === 0) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isPublished, unsavedStudents.length]);

  const handleCommentChange = (studentId: string, text: string) => {
    if (isPublished) return;
    setCommentsMap((prev) => ({ ...prev, [studentId]: text }));
  };

  /** Replaces the student's comment textarea with the chosen academic template. */
  const handleReplaceWithTemplate = (studentId: string, template: string) => {
    if (isPublished) return;
    setCommentsMap((prev) => ({ ...prev, [studentId]: template }));
  };

  const handleSelectFromBroadsheet = (studentId: string) => {
    setHighlightedStudentId(studentId);
    const el = document.getElementById(`admin-comment-card-${studentId}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    window.setTimeout(() => {
      setHighlightedStudentId((prev) => (prev === studentId ? null : prev));
    }, 2000);
  };

  const handleSaveComment = async (studentId: string, studentName: string) => {
    if (isPublished) return;
    setSavingStudentId(studentId);

    const comment = commentsMap[studentId] ?? "";
    const res = await saveAdminCommentAction({
      classId,
      termId,
      studentId,
      comment,
    });

    setSavingStudentId(null);
    if (res.success) {
      toast.success(`Saved comment for ${studentName}.`);
      router.refresh();
    } else {
      toast.error(res.error ?? "Failed to save comment.", { duration: 8000 });
    }
  };

  const handleSaveAllUnsaved = async () => {
    if (isPublished || unsavedStudents.length === 0) return;
    setIsSavingAll(true);
    let saved = 0;
    let failed = 0;
    for (const s of unsavedStudents) {
      const res = await saveAdminCommentAction({
        classId,
        termId,
        studentId: s.student_id,
        comment: commentsMap[s.student_id] ?? "",
      });
      if (res.success) {
        saved += 1;
      } else {
        failed += 1;
      }
    }
    setIsSavingAll(false);
    if (failed === 0) {
      toast.success(`Saved all ${saved} comment${saved === 1 ? "" : "s"} for ${className}.`);
    } else {
      toast.error(`Saved ${saved}, failed ${failed}. Please check and retry.`, { duration: 8000 });
    }
    router.refresh();
  };

  const handleConfirmReopenAssignment = async () => {
    if (!reopenCandidate) return;
    setReopeningAssignmentId(reopenCandidate.id);

    const res = await reopenSubjectAssignmentAction({
      assignmentId: reopenCandidate.id,
    });

    setReopeningAssignmentId(null);
    if (!res.success) {
      return { error: res.error ?? "Failed to reopen assignment." };
    }
    toast.success(`Reopened ${reopenCandidate.subjectName} for ${className}. Subject teacher can now edit scores.`);
    setReopenCandidate(null);
    router.refresh();
  };

  const submittedCount = assignments.filter((a) => a.is_submitted).length;

  return (
    <div className="space-y-6">
      {/* Class Performance Broadsheet (collapsible, submitted-only by default) */}
      {broadsheetError ? (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
          <strong>Broadsheet unavailable:</strong> {broadsheetError}
        </div>
      ) : broadsheet ? (
        <ClassBroadsheetTable
          data={broadsheet}
          defaultExpanded={false}
          fullViewHref={broadsheetFullViewHref}
          draftToggleHref={broadsheetDraftToggleHref}
          onSelectStudent={handleSelectFromBroadsheet}
        />
      ) : null}

      {/* Overview Card */}
      <Card className="border-border/70 shadow-xs">
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <CardTitle className="text-lg font-bold flex items-center gap-1.5">
                  <FileText className="h-5 w-5 text-blue-600" />
                  <span>{className} — Section Head Reviews & Score Status</span>
                </CardTitle>
                <Badge variant="outline" className="text-[10px] font-bold uppercase tracking-wider text-blue-600 border-blue-500/20 bg-blue-500/5">
                  <School className="h-3 w-3 mr-1" />
                  {academicSection}
                </Badge>
                <Badge
                  className={`text-[10px] uppercase font-bold ${
                    termStatus === "published"
                      ? "bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/30"
                      : termStatus === "scores_complete"
                      ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                      : "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30"
                  }`}
                >
                  {termStatus.replace("_", " ")}
                </Badge>
              </div>
              <CardDescription className="text-xs mt-1">
                {sessionLabel} • {termName.toUpperCase()} TERM • Review Form Master remarks and enter official {sectionHeadTitle}
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-0 space-y-6">
          {/* Subject Assignments Submission Status Block */}
          <div className="p-3.5 rounded-lg bg-muted/30 border border-border/70 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-foreground">
                Subject Scores Submission Progress: {submittedCount}/{assignments.length} Completed
              </span>
              <Badge variant="outline" className="text-[10px] font-mono">
                {assignments.length === 0 ? "0%" : `${Math.round((submittedCount / assignments.length) * 100)}% Submitted`}
              </Badge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
              {assignments.map((a) => (
                <div
                  key={a.id}
                  className="p-2.5 rounded-md bg-card border border-border/60 text-xs flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{a.subject_name}</p>
                    <p className="text-[10px] text-muted-foreground truncate">
                      {a.teacher_name} ({a.subject_code})
                    </p>
                  </div>

                  <div className="shrink-0 flex items-center gap-1.5">
                    {a.is_submitted ? (
                      <>
                        <Badge className="text-[9px] bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30">
                          <Check className="h-2.5 w-2.5 mr-0.5" /> Done
                        </Badge>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setReopenCandidate({
                              id: a.id,
                              subjectName: a.subject_name,
                              teacherName: a.teacher_name,
                              subjectCode: a.subject_code,
                            })
                          }
                          disabled={reopeningAssignmentId === a.id}
                          className="h-6 px-1.5 text-[10px] font-semibold text-amber-600 hover:text-amber-700 hover:bg-amber-500/10 cursor-pointer"
                          title="Unlock / reopen subject for score edits"
                        >
                          {reopeningAssignmentId === a.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Unlock className="h-3 w-3" />
                          )}
                        </Button>
                      </>
                    ) : (
                      <Badge variant="outline" className="text-[9px] text-amber-600 border-amber-500/30">
                        Pending
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Student Reviews Table */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Student Terminal Comments ({students.length} Pupils)
                </h3>
                {!isPublished && unsavedStudents.length > 0 && (
                  <Badge variant="outline" className="text-[10px] font-bold bg-amber-500/10 text-amber-800 border-amber-500/30">
                    {unsavedStudents.length} Unsaved
                  </Badge>
                )}
              </div>

              {!isPublished && unsavedStudents.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void handleSaveAllUnsaved()}
                  disabled={isSavingAll}
                  className="h-7 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                >
                  {isSavingAll ? (
                    <Loader2 className="h-3 w-3 animate-spin mr-1" />
                  ) : (
                    <Save className="h-3 w-3 mr-1" />
                  )}
                  Save All Unsaved ({unsavedStudents.length})
                </Button>
              )}
            </div>

            {students.length === 0 ? (
              <div className="p-8 text-center text-xs text-muted-foreground">
                No students enrolled in this class.
              </div>
            ) : (
              students.map((student, idx) => {
                const isSaving = savingStudentId === student.student_id;
                const isUnsaved = (commentsMap[student.student_id] ?? "") !== (student.admin_comment ?? "");
                const perf = student.performanceSummary;
                const suggested = perf ? getSuggestedAdminTemplates(perf.percentage) : null;
                const showAllBands = Boolean(showAllBandsFor[student.student_id]);
                const isHighlighted = highlightedStudentId === student.student_id;

                return (
                  <div
                    key={student.student_id}
                    id={`admin-comment-card-${student.student_id}`}
                    className={`p-3.5 rounded-lg border bg-card space-y-3 transition-colors ${
                      isHighlighted
                        ? "border-blue-500 ring-2 ring-blue-500/30"
                        : "border-border/70"
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-semibold text-muted-foreground">#{idx + 1}</span>
                        <span className="text-xs font-bold">{student.full_name}</span>
                        {!isPublished && isUnsaved && (
                          <Badge variant="outline" className="text-[9.5px] font-bold bg-amber-500/10 text-amber-800 border-amber-500/30">
                            Unsaved
                          </Badge>
                        )}
                        <Badge variant="outline" className="text-[10px] font-mono text-blue-600 dark:text-blue-300">
                          {student.admission_number}
                        </Badge>
                        {perf && (
                          <Badge
                            variant="secondary"
                            className="text-[10px] font-mono font-semibold bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200"
                          >
                            {perf.totalObtained}/{perf.totalObtainable} • {perf.percentage}% ({perf.grade}) • {perf.positionOrdinal}
                          </Badge>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <Link
                          href={`/portal/admin/reports/${classId}/student/${student.student_id}/print`}
                          target="_blank"
                        >
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs font-medium text-slate-700 dark:text-slate-200 border-border/80 hover:bg-muted gap-1 cursor-pointer"
                          >
                            <Printer className="h-3 w-3 text-blue-600" />
                            <span>Report Card</span>
                            <ExternalLink className="h-2.5 w-2.5 text-muted-foreground" />
                          </Button>
                        </Link>

                        {!isPublished && (
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => handleSaveComment(student.student_id, student.full_name)}
                            disabled={isSaving}
                            className="h-7 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                          >
                            {isSaving ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <Save className="h-3 w-3 mr-1" />}
                            Save Comment
                          </Button>
                        )}
                      </div>
                    </div>

                    {/* Form Master Remark (Read-Only) */}
                    <div className="p-2.5 rounded-md bg-muted/40 border border-border/50 text-xs">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        Form Master&apos;s Remark:
                      </p>
                      <p className="text-xs mt-0.5 text-foreground italic">
                        {student.form_teacher_remark || <span className="text-muted-foreground font-normal">Pending Form Master entry</span>}
                      </p>
                    </div>

                    {/* Section Head Admin Comment */}
                    <div className="space-y-2">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
                        {sectionHeadTitle}:
                      </label>
                      <textarea
                        rows={2}
                        disabled={isPublished}
                        value={commentsMap[student.student_id] ?? ""}
                        onChange={(e) => handleCommentChange(student.student_id, e.target.value)}
                        placeholder={`Official ${sectionHeadTitle} on term performance and promotion readiness...`}
                        className="w-full text-xs rounded-md border border-input bg-background p-2.5 focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden disabled:opacity-75 disabled:cursor-not-allowed resize-y"
                      />

                      {/* Performance-based remark template suggestions (replaces textarea on click) */}
                      {!isPublished && (
                        <div className="space-y-1.5 pt-0.5">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="text-[10px] font-semibold text-muted-foreground flex items-center gap-1">
                              <Sparkles className="h-3 w-3 text-amber-500" />
                              {suggested
                                ? `Suggested for ${suggested.bandLabel}${broadsheet?.includesDrafts ? " (draft preview)" : ""} — click to replace:`
                                : "Academic Remark Templates — click to replace:"}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setShowAllBandsFor((prev) => ({
                                  ...prev,
                                  [student.student_id]: !prev[student.student_id],
                                }))
                              }
                              className="text-[10px] font-semibold text-blue-600 hover:underline cursor-pointer"
                            >
                              {showAllBands ? "Hide other bands" : "All bands"}
                            </button>
                          </div>

                          {suggested && !showAllBands && (
                            <div className="flex flex-wrap gap-1.5">
                              {suggested.templates.map((tpl, tIdx) => (
                                <button
                                  key={tIdx}
                                  type="button"
                                  onClick={() =>
                                    handleReplaceWithTemplate(student.student_id, tpl)
                                  }
                                  className="text-left text-[10.5px] leading-snug px-2.5 py-1 rounded-md border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/30 text-blue-900 dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors cursor-pointer"
                                >
                                  {tpl}
                                </button>
                              ))}
                            </div>
                          )}

                          {(showAllBands || !suggested) && (
                            <div className="space-y-1.5 rounded-md border border-border/60 bg-muted/30 p-2">
                              {ALL_GRADE_BANDS.map((band) => (
                                <div key={band} className="space-y-1">
                                  <span className="text-[10px] font-bold text-muted-foreground">
                                    {GRADE_BAND_LABELS[band]}
                                  </span>
                                  <div className="flex flex-wrap gap-1">
                                    {ADMIN_REMARK_TEMPLATES_BY_GRADE[band].map((tpl, tIdx) => (
                                      <button
                                        key={tIdx}
                                        type="button"
                                        onClick={() =>
                                          handleReplaceWithTemplate(student.student_id, tpl)
                                        }
                                        className="text-left text-[10px] leading-snug px-2 py-0.5 rounded border border-border bg-background hover:bg-blue-50 dark:hover:bg-blue-950/30 hover:border-blue-300 transition-colors cursor-pointer"
                                      >
                                        {tpl}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={reopenCandidate !== null}
        onOpenChange={(open) => {
          if (!open) setReopenCandidate(null);
        }}
        title={reopenCandidate ? `Unlock ${reopenCandidate.subjectName}?` : "Unlock subject?"}
        description={
          reopenCandidate
            ? `Are you sure you want to unlock ${reopenCandidate.subjectName} (${reopenCandidate.subjectCode}) for ${className}? The subject teacher (${reopenCandidate.teacherName}) will be able to edit scores again, and this subject will be excluded from official report cards until it is re-submitted.`
            : ""
        }
        details={
          reopenCandidate
            ? [
                { label: "Class", value: className },
                { label: "Subject", value: `${reopenCandidate.subjectName} (${reopenCandidate.subjectCode})` },
                { label: "Teacher", value: reopenCandidate.teacherName },
              ]
            : undefined
        }
        confirmLabel="Yes, Unlock Subject"
        onConfirm={handleConfirmReopenAssignment}
      />
    </div>
  );
}
