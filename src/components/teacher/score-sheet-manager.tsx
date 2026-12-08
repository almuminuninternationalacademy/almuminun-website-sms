"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Lock,
  Save,
  AlertCircle,
  Loader2,
  Send,
  BookOpen,
  School,
} from "lucide-react";
import { saveScoresDraftAction, submitScoresAction } from "@/lib/teacher/actions";
import type { EnrolledStudentScore } from "@/lib/teacher/scores-data";
import { getGradeAndRemark, type GradeInfo } from "@/lib/reports/engine";

export type { EnrolledStudentScore };

export interface AssignmentSummary {
  id: string;
  class_name: string;
  subject_code: string;
  is_submitted: boolean;
}

export interface AssignmentOption {
  id: string;
  class_id: string;
  class_name: string;
  academic_section: "primary" | "jss" | "sss" | "daarul_quran";
  section_subject_id: string;
  subject_code: string;
  subject_name: string;
  is_submitted: boolean;
  submitted_at: string | null;
  term_id: string;
  term_name: string;
  session_label: string;
  students: EnrolledStudentScore[];
  is_published: boolean;
}

interface ScoreSheetManagerProps {
  assignments: AssignmentSummary[];
  activeAssignment: AssignmentOption | null;
}

export function ScoreSheetManager({
  assignments,
  activeAssignment,
}: ScoreSheetManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const [pendingAssignmentId, setPendingAssignmentId] = React.useState<string | null>(null);

  if (!activeAssignment) {
    return (
      <Card className="border-border/70 p-8 text-center text-xs text-muted-foreground">
        No active subject teaching assignments found for this term.
      </Card>
    );
  }

  const handleSelectAssignment = (assignmentId: string) => {
    if (assignmentId === activeAssignment.id) return;
    setPendingAssignmentId(assignmentId);
    startTransition(() => {
      router.push(`?assignment=${assignmentId}`);
    });
  };

  return (
    <div className="space-y-6">
      {/* Assignment Switcher */}
      {assignments.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {assignments.map((a) => {
            const isSelected = a.id === activeAssignment.id;
            const isLoadingThis = isPending && pendingAssignmentId === a.id;
            return (
              <button
                key={a.id}
                type="button"
                disabled={isPending}
                onClick={() => handleSelectAssignment(a.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-all border flex items-center gap-1.5 cursor-pointer disabled:cursor-wait ${isSelected
                    ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                    : isLoadingThis
                      ? "bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/40"
                      : "bg-card hover:bg-muted text-muted-foreground border-border/70"
                  }`}
              >
                {isLoadingThis && <Loader2 className="h-3 w-3 animate-spin" />}
                <span>{a.class_name} • {a.subject_code}</span>
                {a.is_submitted && <Lock className="h-3 w-3" />}
              </button>
            );
          })}
        </div>
      )}

      {/* Render Keyed Table Form */}
      <div className={isPending ? "opacity-60 pointer-events-none transition-opacity" : "transition-opacity"}>
        <ScoreSheetForm key={activeAssignment.id} activeAssignment={activeAssignment} />
      </div>
    </div>
  );
}

function ScoreSheetForm({ activeAssignment }: { activeAssignment: AssignmentOption }) {
  const router = useRouter();
  const isLocked = activeAssignment.is_submitted || activeAssignment.is_published;

  // Local state initialized per assignment
  const [scoresState, setScoresState] = React.useState<
    Record<
      string,
      {
        ca1: number | null;
        ca2: number | null;
        exam: number | null;
      }
    >
  >(() => {
    const initialMap: Record<
      string,
      {
        ca1: number | null;
        ca2: number | null;
        exam: number | null;
      }
    > = {};
    activeAssignment.students.forEach((s) => {
      initialMap[s.student_id] = {
        ca1: s.ca1,
        ca2: s.ca2,
        exam: s.exam,
      };
    });
    return initialMap;
  });

  const [isSavingDraft, setIsSavingDraft] = React.useState(false);
  const [isSubmitConfirmOpen, setIsSubmitConfirmOpen] = React.useState(false);
  // Inline blocking card ONLY for the completeness-gate list of incomplete students.
  const [incompleteWarning, setIncompleteWarning] = React.useState<string | null>(null);

  const handleScoreChange = (
    studentId: string,
    field: "ca1" | "ca2" | "exam",
    value: string
  ) => {
    if (isLocked) return;
    const num = value === "" ? null : Number(value);
    setScoresState((prev) => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        [field]: num,
      },
    }));
  };

  // Helper to compute total, grade & auto-derived remark only after CA1, CA2, and Exam are all entered
  const computeTotal = (ca1: number | null, ca2: number | null, exam: number | null) => {
    if (ca1 === null || ca2 === null || exam === null) return null;
    return ca1 + ca2 + exam;
  };

  const GRADE_COLORS: Record<GradeInfo["grade"], string> = {
    A: "text-emerald-600 bg-emerald-500/10 border-emerald-500/30",
    B: "text-blue-600 bg-blue-500/10 border-blue-500/30",
    C: "text-amber-600 bg-amber-500/10 border-amber-500/30",
    D: "text-orange-600 bg-orange-500/10 border-orange-500/30",
    E: "text-red-600 bg-red-500/10 border-red-500/30",
    F: "text-red-600 bg-red-500/10 border-red-500/30",
  };

  const getGrade = (total: number | null) => {
    if (total === null) {
      return { grade: "-", remark: null as string | null, color: "" };
    }
    const info = getGradeAndRemark(total);
    return {
      grade: info.grade,
      remark: info.remark,
      color: GRADE_COLORS[info.grade],
    };
  };

  const buildPayload = () =>
    activeAssignment.students.map((s) => {
      const state = scoresState[s.student_id] ?? { ca1: null, ca2: null, exam: null };
      const total = computeTotal(state.ca1, state.ca2, state.exam);
      return {
        studentId: s.student_id,
        ca1: state.ca1,
        ca2: state.ca2,
        exam: state.exam,
        remark: total !== null ? getGradeAndRemark(total).remark : null,
      };
    });

  const handleSaveDraft = async () => {
    setIsSavingDraft(true);
    setIncompleteWarning(null);

    const res = await saveScoresDraftAction({
      assignmentId: activeAssignment.id,
      scores: buildPayload(),
    });

    setIsSavingDraft(false);
    if (res.success) {
      toast.success(
        `Saved draft scores for ${activeAssignment.subject_name} (${activeAssignment.class_name}).`
      );
    } else {
      toast.error(res.error ?? "Failed to save draft scores.", { duration: 8000 });
    }
  };

  const handleRequestSubmitScores = () => {
    setIncompleteWarning(null);

    // Pre-flight client validation: check for incomplete student scores
    const missing: string[] = [];
    activeAssignment.students.forEach((s) => {
      const state = scoresState[s.student_id];
      if (!state || state.ca1 === null || state.ca2 === null || state.exam === null) {
        missing.push(s.full_name);
      }
    });

    if (missing.length > 0) {
      const msg = `Cannot submit scores. All enrolled students must have complete scores (CA1, CA2, and Exam). Missing students: ${missing.slice(0, 5).join(", ")}${missing.length > 5 ? ` and ${missing.length - 5} more` : ""}.`;
      setIncompleteWarning(msg);
      toast.error("Complete all student scores before submitting.", { duration: 8000 });
      return;
    }

    setIsSubmitConfirmOpen(true);
  };

  const handleConfirmSubmitScores = async () => {
    // Save current draft first to ensure DB matches state (skip intermediate revalidatePath;
    // submitScoresAction will revalidate once on lock)
    const saveRes = await saveScoresDraftAction(
      {
        assignmentId: activeAssignment.id,
        scores: buildPayload(),
      },
      { skipRevalidate: true }
    );

    if (!saveRes.success) {
      return { error: saveRes.error ?? "Failed to sync scores before submission." };
    }

    // Call submit_subject_scores RPC
    const submitRes = await submitScoresAction({
      assignmentId: activeAssignment.id,
    });

    if (!submitRes.success) {
      return { error: submitRes.error ?? "Submission failed." };
    }

    setIncompleteWarning(null);
    toast.success(
      `Submitted ${activeAssignment.subject_name} (${activeAssignment.subject_code}) scores for ${activeAssignment.class_name}.`
    );
    router.refresh();
  };

  return (
    <Card className="border-border/70 shadow-xs">
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <CardTitle className="text-lg font-bold flex items-center gap-1.5">
                <BookOpen className="h-5 w-5 text-blue-600" />
                <span>{activeAssignment.subject_name} ({activeAssignment.subject_code})</span>
              </CardTitle>
              <Badge variant="outline" className="text-[10px] font-bold uppercase tracking-wider text-blue-600 bg-blue-500/5">
                <School className="h-3 w-3 mr-1" />
                {activeAssignment.class_name}
              </Badge>
              {activeAssignment.is_submitted ? (
                <Badge className="text-[10px] uppercase font-bold bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30">
                  <Lock className="h-3 w-3 mr-1" /> Submitted & Locked
                </Badge>
              ) : (
                <Badge variant="outline" className="text-[10px] uppercase font-bold text-emerald-600 border-emerald-500/30 bg-emerald-500/5">
                  Draft Mode (Editable)
                </Badge>
              )}
            </div>
            <CardDescription className="text-xs mt-1">
              {activeAssignment.session_label} • {activeAssignment.term_name.toUpperCase()} TERM • Max Obtainable: 100 (CA1: 20, CA2: 20, Exam: 60)
            </CardDescription>
          </div>

          {/* Action Buttons */}
          {!isLocked && (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleSaveDraft}
                disabled={isSavingDraft}
                className="h-8 text-xs font-semibold cursor-pointer"
              >
                {isSavingDraft ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <Save className="h-3.5 w-3.5 mr-1" />}
                Save Draft
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleRequestSubmitScores}
                disabled={isSavingDraft}
                className="h-8 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
              >
                <Send className="h-3.5 w-3.5 mr-1" />
                Submit Scores
              </Button>
            </div>
          )}
        </div>
      </CardHeader>

      <CardContent className="pt-0 space-y-4">
        {/* Lock Banner */}
        {activeAssignment.is_submitted && (
          <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
            <Lock className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
            <div>
              <p className="font-semibold">Scores Finalized & Locked</p>
              <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80 mt-0.5">
                This score sheet was officially submitted {activeAssignment.submitted_at ? `on ${new Date(activeAssignment.submitted_at).toLocaleDateString()}` : ""}. Editing is restricted. If a score correction is needed, request an Administrator to reopen this assignment.
              </p>
            </div>
          </div>
        )}

        {/* Completeness-Gate Blocking Card (kept inline so teachers can act on missing students) */}
        {incompleteWarning && (
          <div className="p-2.5 rounded-lg text-xs font-medium flex items-center gap-2 bg-red-500/10 text-red-800 dark:text-red-300 border border-red-500/20">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{incompleteWarning}</span>
          </div>
        )}

        {/* Table */}
        {activeAssignment.students.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted-foreground">
            No students are actively enrolled in this subject offering.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border/70">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-border/70 bg-muted/30">
                  <th className="py-2.5 px-3 font-semibold text-muted-foreground w-10 text-center">#</th>
                  <th className="py-2.5 px-3 font-semibold text-muted-foreground w-32">Admission No</th>
                  <th className="py-2.5 px-3 font-semibold text-muted-foreground min-w-[160px]">Student Name</th>
                  <th className="py-2.5 px-2 font-semibold text-muted-foreground text-center w-20">CA 1 (20)</th>
                  <th className="py-2.5 px-2 font-semibold text-muted-foreground text-center w-20">CA 2 (20)</th>
                  <th className="py-2.5 px-2 font-semibold text-muted-foreground text-center w-20">Exam (60)</th>
                  <th className="py-2.5 px-2 font-semibold text-muted-foreground text-center w-16">Total</th>
                  <th className="py-2.5 px-2 font-semibold text-muted-foreground text-center w-14">Grade</th>
                  <th className="py-2.5 px-3 font-semibold text-muted-foreground min-w-[140px]">Remark</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {activeAssignment.students.map((student, idx) => {
                  const state = scoresState[student.student_id] ?? {
                    ca1: student.ca1,
                    ca2: student.ca2,
                    exam: student.exam,
                  };
                  const total = computeTotal(state.ca1, state.ca2, state.exam);
                  const gradeInfo = getGrade(total);

                  return (
                    <tr key={student.student_id} className="hover:bg-muted/20 transition-colors">
                      <td className="py-2 px-3 text-center text-muted-foreground font-medium">{idx + 1}</td>
                      <td className="py-2 px-3 font-mono font-medium text-blue-700 dark:text-blue-300">
                        {student.admission_number}
                      </td>
                      <td className="py-2 px-3 font-semibold">{student.full_name}</td>

                      {/* CA1 */}
                      <td className="py-2 px-2 text-center">
                        <Input
                          type="number"
                          min="0"
                          max="20"
                          step="0.5"
                          disabled={isLocked}
                          value={state.ca1 ?? ""}
                          onChange={(e) => handleScoreChange(student.student_id, "ca1", e.target.value)}
                          className="h-7 w-16 text-center text-xs font-semibold mx-auto p-1"
                        />
                      </td>

                      {/* CA2 */}
                      <td className="py-2 px-2 text-center">
                        <Input
                          type="number"
                          min="0"
                          max="20"
                          step="0.5"
                          disabled={isLocked}
                          value={state.ca2 ?? ""}
                          onChange={(e) => handleScoreChange(student.student_id, "ca2", e.target.value)}
                          className="h-7 w-16 text-center text-xs font-semibold mx-auto p-1"
                        />
                      </td>

                      {/* Exam */}
                      <td className="py-2 px-2 text-center">
                        <Input
                          type="number"
                          min="0"
                          max="60"
                          step="0.5"
                          disabled={isLocked}
                          value={state.exam ?? ""}
                          onChange={(e) => handleScoreChange(student.student_id, "exam", e.target.value)}
                          className="h-7 w-16 text-center text-xs font-semibold mx-auto p-1"
                        />
                      </td>

                      {/* Total */}
                      <td className="py-2 px-2 text-center font-bold text-xs">
                        {total !== null ? total : <span className="text-muted-foreground font-normal">-</span>}
                      </td>

                      {/* Grade */}
                      <td className="py-2 px-2 text-center">
                        <span
                          className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold border ${gradeInfo.color || "text-muted-foreground border-transparent"}`}
                        >
                          {gradeInfo.grade}
                        </span>
                      </td>

                      {/* Remark (auto-derived from Grade) */}
                      <td className="py-2 px-3">
                        {gradeInfo.remark ? (
                          <span className="inline-block text-xs font-semibold text-foreground">
                            {gradeInfo.remark}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>

      <ConfirmDialog
        open={isSubmitConfirmOpen}
        onOpenChange={setIsSubmitConfirmOpen}
        title={`Submit ${activeAssignment.subject_name} (${activeAssignment.subject_code}) scores?`}
        description={`Submit ${activeAssignment.subject_name} (${activeAssignment.subject_code}) scores for ${activeAssignment.class_name}? ${activeAssignment.students.length} ${activeAssignment.students.length === 1 ? "student" : "students"}. Scores will be locked and can only be edited if the Section Head reopens this subject.`}
        details={[
          { label: "Subject", value: `${activeAssignment.subject_name} (${activeAssignment.subject_code})` },
          { label: "Class", value: activeAssignment.class_name },
          { label: "Enrolled Students", value: `${activeAssignment.students.length}` },
          { label: "Term", value: `${activeAssignment.session_label} • ${activeAssignment.term_name.toUpperCase()} TERM` },
        ]}
        confirmLabel="Submit & Lock Scores"
        onConfirm={handleConfirmSubmitScores}
      />
    </Card>
  );
}
