"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  FileText,
  Save,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Unlock,
  School,
  Check,
  Printer,
  ExternalLink,
} from "lucide-react";
import { saveAdminCommentAction, reopenSubjectAssignmentAction } from "@/lib/teacher/actions";

export interface StudentReviewItem {
  student_id: string;
  admission_number: string;
  full_name: string;
  form_teacher_remark: string | null;
  admin_comment: string | null;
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
}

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
  const [reopeningAssignmentId, setReopeningAssignmentId] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<{ studentId: string; type: "success" | "error"; text: string } | null>(null);
  const [generalFeedback, setGeneralFeedback] = React.useState<{ type: "success" | "error"; text: string } | null>(null);

  const handleCommentChange = (studentId: string, text: string) => {
    if (isPublished) return;
    setCommentsMap((prev) => ({ ...prev, [studentId]: text }));
  };

  const handleSaveComment = async (studentId: string) => {
    if (isPublished) return;
    setSavingStudentId(studentId);
    setFeedback(null);

    const comment = commentsMap[studentId] ?? "";
    const res = await saveAdminCommentAction({
      classId,
      termId,
      studentId,
      comment,
    });

    setSavingStudentId(null);
    if (res.success) {
      setFeedback({ studentId, type: "success", text: "Comment saved!" });
      router.refresh();
    } else {
      setFeedback({ studentId, type: "error", text: res.error ?? "Failed to save comment." });
    }
  };

  const handleReopenAssignment = async (assignmentId: string, subjectName: string) => {
    if (!confirm(`Are you sure you want to reopen "${subjectName}"? This will unlock scores for the subject teacher and revert term status to scores_pending.`)) {
      return;
    }

    setReopeningAssignmentId(assignmentId);
    setGeneralFeedback(null);

    const res = await reopenSubjectAssignmentAction({
      assignmentId,
    });

    setReopeningAssignmentId(null);
    if (res.success) {
      setGeneralFeedback({
        type: "success",
        text: `Assignment for "${subjectName}" reopened successfully. Subject teacher can now edit scores.`,
      });
      router.refresh();
    } else {
      setGeneralFeedback({
        type: "error",
        text: res.error ?? "Failed to reopen assignment.",
      });
    }
  };

  const submittedCount = assignments.filter((a) => a.is_submitted).length;

  return (
    <div className="space-y-6">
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
          {generalFeedback && (
            <div
              className={`p-2.5 rounded-lg text-xs font-medium flex items-center gap-2 ${
                generalFeedback.type === "success"
                  ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border border-emerald-500/20"
                  : "bg-red-500/10 text-red-800 dark:text-red-300 border border-red-500/20"
              }`}
            >
              {generalFeedback.type === "success" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{generalFeedback.text}</span>
            </div>
          )}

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
                          onClick={() => handleReopenAssignment(a.id, a.subject_name)}
                          disabled={reopeningAssignmentId === a.id}
                          className="h-6 px-1.5 text-[10px] font-semibold text-amber-600 hover:text-amber-700 hover:bg-amber-500/10"
                          title="Reopen assignment for score edits"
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
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Student Terminal Comments ({students.length} Pupils)
            </h3>

            {students.length === 0 ? (
              <div className="p-8 text-center text-xs text-muted-foreground">
                No students enrolled in this class.
              </div>
            ) : (
              students.map((student, idx) => {
                const isSaving = savingStudentId === student.student_id;
                const studentFeedback = feedback?.studentId === student.student_id ? feedback : null;

                return (
                  <div
                    key={student.student_id}
                    className="p-3.5 rounded-lg border border-border/70 bg-card space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-muted-foreground">#{idx + 1}</span>
                        <span className="text-xs font-bold">{student.full_name}</span>
                        <Badge variant="outline" className="text-[10px] font-mono text-blue-600 dark:text-blue-300">
                          {student.admission_number}
                        </Badge>
                      </div>

                      <div className="flex items-center gap-2">
                        {studentFeedback && (
                          <span
                            className={`text-[11px] font-semibold flex items-center gap-1 ${
                              studentFeedback.type === "success" ? "text-emerald-600" : "text-red-600"
                            }`}
                          >
                            {studentFeedback.type === "success" ? (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            ) : (
                              <AlertCircle className="h-3.5 w-3.5" />
                            )}
                            {studentFeedback.text}
                          </span>
                        )}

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
                            onClick={() => handleSaveComment(student.student_id)}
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
                    <div>
                      <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">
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
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
