"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  MessageSquare,
  Save,
  Loader2,
  Lock,
  Sparkles,
} from "lucide-react";
import { saveFormTeacherRemarkAction } from "@/lib/teacher/actions";
import { ClassBroadsheetTable } from "@/components/reports/class-broadsheet-table";
import type {
  BroadsheetPerformanceSummary,
  ClassBroadsheetData,
} from "@/lib/reports/broadsheet";
import { FORM_MASTER_REMARK_TEMPLATES } from "@/lib/reports/remark-templates";

export interface StudentRemarkItem {
  student_id: string;
  admission_number: string;
  full_name: string;
  form_teacher_remark: string | null;
  admin_comment: string | null;
  performanceSummary?: BroadsheetPerformanceSummary;
}

interface RemarksManagerProps {
  classId: string;
  className: string;
  academicSection: string;
  termId: string;
  termName: string;
  sessionLabel: string;
  isPublished: boolean;
  students: StudentRemarkItem[];
  broadsheet?: ClassBroadsheetData | null;
  broadsheetFullViewHref?: string;
  broadsheetDraftToggleHref?: string;
  broadsheetError?: string | null;
}

export function RemarksManager({
  classId,
  className,
  academicSection,
  termId,
  termName,
  sessionLabel,
  isPublished,
  students,
  broadsheet = null,
  broadsheetFullViewHref,
  broadsheetDraftToggleHref,
  broadsheetError = null,
}: RemarksManagerProps) {
  const router = useRouter();

  // Local state for remarks map: studentId -> string
  const [remarksMap, setRemarksMap] = React.useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    students.forEach((s) => {
      map[s.student_id] = s.form_teacher_remark ?? "";
    });
    return map;
  });

  const [savingStudentId, setSavingStudentId] = React.useState<string | null>(null);
  const [highlightedStudentId, setHighlightedStudentId] = React.useState<string | null>(null);

  const handleRemarkChange = (studentId: string, text: string) => {
    if (isPublished) return;
    setRemarksMap((prev) => ({ ...prev, [studentId]: text }));
  };

  /** Replaces the remark textarea with the selected template. */
  const handleQuickInsert = (studentId: string, suggestion: string) => {
    if (isPublished) return;
    setRemarksMap((prev) => ({ ...prev, [studentId]: suggestion }));
  };

  const handleSelectFromBroadsheet = (studentId: string) => {
    setHighlightedStudentId(studentId);
    const el = document.getElementById(`fm-remark-card-${studentId}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    window.setTimeout(() => {
      setHighlightedStudentId((prev) => (prev === studentId ? null : prev));
    }, 2000);
  };

  const handleSaveIndividual = async (studentId: string, studentName: string) => {
    if (isPublished) return;
    setSavingStudentId(studentId);

    const remark = remarksMap[studentId] ?? "";
    const res = await saveFormTeacherRemarkAction({
      classId,
      termId,
      studentId,
      remark,
    });

    setSavingStudentId(null);
    if (res.success) {
      toast.success(`Saved term remark for ${studentName}.`);
      router.refresh();
    } else {
      toast.error(res.error ?? "Failed to save remark.", { duration: 8000 });
    }
  };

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

      <Card className="border-border/70 shadow-xs">
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <CardTitle className="text-lg font-bold flex items-center gap-1.5">
                  <MessageSquare className="h-5 w-5 text-emerald-600" />
                  <span>{className} — Form Master Term Remarks</span>
                </CardTitle>
                <Badge variant="outline" className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 border-emerald-500/20 bg-emerald-500/5">
                  {academicSection}
                </Badge>
                {isPublished && (
                  <Badge className="text-[10px] uppercase font-bold bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30">
                    <Lock className="h-3 w-3 mr-1" /> Term Published (Locked)
                  </Badge>
                )}
              </div>
              <CardDescription className="text-xs mt-1">
                {sessionLabel} • {termName.toUpperCase()} TERM • These remarks appear directly on the student&apos;s physical and PDF terminal report card.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-0 space-y-4">
          {/* Published Notice */}
          {isPublished && (
            <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
              <Lock className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
              <div>
                <p className="font-semibold">Term Remarks Locked</p>
                <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80 mt-0.5">
                  This class term is published. Form teacher remarks can no longer be edited unless reopened by an administrator.
                </p>
              </div>
            </div>
          )}

          {/* Quick suggestions header */}
          <div className="p-3 rounded-lg bg-muted/40 border border-border/60 text-xs space-y-1.5">
            <span className="font-semibold text-muted-foreground flex items-center gap-1 text-[11px]">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              Quick Form Master Remark Templates (Click a template under any student to replace):
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {FORM_MASTER_REMARK_TEMPLATES.map((q, idx) => (
                <span
                  key={idx}
                  className="px-2 py-0.5 rounded-full text-[10px] bg-background border border-border/70 text-muted-foreground line-clamp-1 max-w-xs cursor-default"
                  title={q}
                >
                  &ldquo;{q.slice(0, 40)}...&rdquo;
                </span>
              ))}
            </div>
          </div>

          {/* Students List */}
          {students.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted-foreground">
              No students enrolled in this class.
            </div>
          ) : (
            <div className="space-y-3">
              {students.map((student, idx) => {
                const isStudentSaving = savingStudentId === student.student_id;
                const perf = student.performanceSummary;
                const isHighlighted = highlightedStudentId === student.student_id;

                return (
                  <div
                    key={student.student_id}
                    id={`fm-remark-card-${student.student_id}`}
                    className={`p-3.5 rounded-lg border bg-card transition-colors space-y-2.5 ${
                      isHighlighted
                        ? "border-emerald-500 ring-2 ring-emerald-500/30"
                        : "border-border/70 hover:border-border"
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-semibold text-muted-foreground w-6">#{idx + 1}</span>
                        <span className="text-xs font-bold text-foreground">{student.full_name}</span>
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
                        {!isPublished && (
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => handleSaveIndividual(student.student_id, student.full_name)}
                            disabled={isStudentSaving}
                            className="h-7 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                          >
                            {isStudentSaving ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <Save className="h-3 w-3 mr-1" />}
                            Save Remark
                          </Button>
                        )}
                      </div>
                    </div>

                    {/* Textarea */}
                    <div>
                      <textarea
                        rows={2}
                        disabled={isPublished}
                        value={remarksMap[student.student_id] ?? ""}
                        onChange={(e) => handleRemarkChange(student.student_id, e.target.value)}
                        placeholder="Write constructive comment on student conduct, attitude, and terminal progress..."
                        className="w-full text-xs rounded-md border border-input bg-background p-2.5 focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden disabled:opacity-75 disabled:cursor-not-allowed resize-y"
                      />
                    </div>

                    {/* Quick suggestion inserters for this student */}
                    {!isPublished && (
                      <div className="flex items-center gap-1 flex-wrap pt-0.5">
                        <span className="text-[10px] text-muted-foreground mr-1">Replace with:</span>
                        {FORM_MASTER_REMARK_TEMPLATES.map((q, qIdx) => (
                          <button
                            key={qIdx}
                            type="button"
                            onClick={() => handleQuickInsert(student.student_id, q)}
                            className="text-[10px] text-blue-600 hover:underline px-1.5 py-0.5 rounded hover:bg-blue-500/10 cursor-pointer"
                          >
                            Template {qIdx + 1}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
