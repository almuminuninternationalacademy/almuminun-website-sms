"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import {
  HIFZ_RATINGS,
  formatRubAsHizbQuarters,
  formatSurahCount,
  hizbQuartersToRub,
  rubToHizbQuarters,
  type HifzProgressUnit,
  type HifzRating,
} from "@/lib/daarul-quran/hifz";
import {
  reopenClassHifzRecordsAction,
  saveHifzRecordsDraftAction,
  submitClassHifzRecordsAction,
} from "@/lib/daarul-quran/actions";
import {
  AlertTriangle,
  BookOpen,
  FileDown,
  Loader2,
  Lock,
  RotateCcw,
  Save,
  Send,
} from "lucide-react";

export interface HifzStudentRowInitial {
  studentId: string;
  fullName: string;
  admissionNumber: string;
  progressUnit: HifzProgressUnit;
  hifzStartRub: number;
  hifzEndRub: number;
  termTargetRub: number | null;
  nextTermTargetRub: number | null;
  surahStartCount: number;
  surahEndCount: number;
  termTargetSurah: number | null;
  nextTermTargetSurah: number | null;
  portionFrom: string;
  portionTo: string;
  revisionFrom: string;
  revisionTo: string;
  retention: HifzRating | null;
  murojaConsistency: HifzRating | null;
  fluency: HifzRating | null;
  adab: HifzRating | null;
  hifzRemark: string;
  resumptionTestResult: string;
  resumptionTestRating: HifzRating | null;
  submittedAt: string | null;
}

interface HifzEntryManagerProps {
  classes: Array<{ id: string; name: string }>;
  selectedClass: { id: string; name: string };
  termId: string;
  termName: string;
  sessionLabel: string;
  isAdmin: boolean;
  isPublished: boolean;
  migrationPending: boolean;
  initialRows: HifzStudentRowInitial[];
}

export function HifzEntryManager({
  classes,
  selectedClass,
  termId,
  termName,
  sessionLabel,
  isAdmin,
  isPublished,
  migrationPending,
  initialRows,
}: HifzEntryManagerProps) {
  const router = useRouter();
  const [rows, setRows] = React.useState<HifzStudentRowInitial[]>(initialRows);
  const [isSaving, setIsSaving] = React.useState(false);
  const [isReopening, setIsReopening] = React.useState(false);
  const [isSubmitOpen, setIsSubmitOpen] = React.useState(false);

  const allSubmitted =
    rows.length > 0 && rows.every((r) => Boolean(r.submittedAt));
  const isLocked = (!isAdmin && (allSubmitted || isPublished));

  const updateRow = (
    studentId: string,
    patch: Partial<HifzStudentRowInitial>
  ) => {
    setRows((prev) =>
      prev.map((r) => (r.studentId === studentId ? { ...r, ...patch } : r))
    );
  };

  const buildPayload = () => ({
    classId: selectedClass.id,
    termId,
    records: rows.map((r) => ({
      studentId: r.studentId,
      progressUnit: r.progressUnit,
      hifzStartRub: r.progressUnit === "hizb" ? r.hifzStartRub : null,
      hifzEndRub: r.progressUnit === "hizb" ? r.hifzEndRub : null,
      termTargetRub: r.progressUnit === "hizb" ? r.termTargetRub : null,
      nextTermTargetRub: r.progressUnit === "hizb" ? r.nextTermTargetRub : null,
      surahStartCount: r.progressUnit === "surah" ? r.surahStartCount : null,
      surahEndCount: r.progressUnit === "surah" ? r.surahEndCount : null,
      termTargetSurah: r.progressUnit === "surah" ? r.termTargetSurah : null,
      nextTermTargetSurah: r.progressUnit === "surah" ? r.nextTermTargetSurah : null,
      portionFrom: r.portionFrom.trim() || null,
      portionTo: r.portionTo.trim() || null,
      revisionFrom: r.revisionFrom.trim() || null,
      revisionTo: r.revisionTo.trim() || null,
      retention: r.retention,
      murojaConsistency: r.murojaConsistency,
      fluency: r.fluency,
      adab: r.adab,
      hifzRemark: r.hifzRemark.trim() || null,
      resumptionTestResult: r.resumptionTestResult.trim() || null,
      resumptionTestRating: r.resumptionTestRating,
    })),
  });

  const handleSaveDraft = async () => {
    setIsSaving(true);
    try {
      const res = await saveHifzRecordsDraftAction(buildPayload());
      if (!res.success) {
        toast.error(res.error ?? "Failed to save Hifz draft.", { duration: 8000 });
        return;
      }
      toast.success(`Saved Hifz draft for ${res.data?.savedCount ?? rows.length} active student(s).`);
      router.refresh();
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmSubmit = async () => {
    const saveRes = await saveHifzRecordsDraftAction(buildPayload());
    if (!saveRes.success) {
      return { error: saveRes.error ?? "Fix validation errors before submitting." };
    }
    const subRes = await submitClassHifzRecordsAction({
      classId: selectedClass.id,
      termId,
    });
    if (!subRes.success) {
      return { error: subRes.error ?? "Failed to submit Hifz records." };
    }
    toast.success(
      `Submitted & locked Hifz records for ${selectedClass.name}.`
    );
    setIsSubmitOpen(false);
    router.refresh();
  };

  const handleReopen = async () => {
    setIsReopening(true);
    try {
      const res = await reopenClassHifzRecordsAction({
        classId: selectedClass.id,
        termId,
      });
      if (!res.success) {
        toast.error(res.error ?? "Failed to reopen Hifz records.", { duration: 8000 });
        return;
      }
      toast.success(`Reopened Hifz records for ${selectedClass.name}.`);
      router.refresh();
    } finally {
      setIsReopening(false);
    }
  };

  return (
    <div className="space-y-5">
      {migrationPending && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
          <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Migration 025 Pending</p>
            <p className="mt-0.5">
              Apply <code className="font-mono">025_daarul_quran_hifz_and_settings.sql</code> to save and submit Hifz records.
            </p>
          </div>
        </div>
      )}

      {/* Circle Switcher & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          {classes.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => router.push(`/portal/teacher/hifz?classId=${c.id}`)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                c.id === selectedClass.id
                  ? "bg-emerald-700 text-white border-emerald-700"
                  : "bg-card text-muted-foreground border-border/70 hover:bg-muted"
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`/api/pdf/holiday-planner/${selectedClass.id}/${termId}`}
            download
          >
            <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5 cursor-pointer">
              <FileDown className="h-3.5 w-3.5 text-emerald-700" />
              <span>Circle Muroja&apos;ah Planner (PDF)</span>
            </Button>
          </a>

          {!isLocked && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSaving || rows.length === 0 || migrationPending}
                onClick={() => void handleSaveDraft()}
                className="h-8 text-xs font-semibold cursor-pointer gap-1.5"
              >
                {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                <span>Save Draft</span>
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={isSaving || rows.length === 0 || migrationPending}
                onClick={() => setIsSubmitOpen(true)}
                className="h-8 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer gap-1.5"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Submit &amp; Lock</span>
              </Button>
            </>
          )}

          {isAdmin && allSubmitted && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isReopening}
              onClick={() => void handleReopen()}
              className="h-8 text-xs font-semibold text-amber-700 border-amber-300 hover:bg-amber-50 cursor-pointer gap-1.5"
            >
              {isReopening ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />}
              <span>Reopen Hifz</span>
            </Button>
          )}
        </div>
      </div>

      <Card className="border-border/70">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-emerald-700" />
                <span>{selectedClass.name} — {termName.toUpperCase()} TERM ({sessionLabel})</span>
              </CardTitle>
              <CardDescription className="text-xs mt-0.5">
                {rows.length} active student{rows.length === 1 ? "" : "s"}. Each student uses their own unit (Hizb/Quarters or Surahs).
              </CardDescription>
            </div>
            {allSubmitted && (
              <Badge className="bg-amber-500/10 text-amber-800 border-amber-500/30 text-[10px] font-bold">
                <Lock className="h-3 w-3 mr-1" /> Submitted &amp; Locked
              </Badge>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {rows.length === 0 ? (
            <p className="text-center py-8 text-xs text-muted-foreground">
              No active students found in {selectedClass.name}.
            </p>
          ) : (
            rows.map((r, idx) => {
              const startHQ = rubToHizbQuarters(r.hifzStartRub);
              const endHQ = rubToHizbQuarters(r.hifzEndRub);
              const thisTermLabel =
                r.progressUnit === "hizb"
                  ? r.hifzEndRub >= r.hifzStartRub
                    ? formatRubAsHizbQuarters(r.hifzEndRub - r.hifzStartRub)
                    : "Invalid (End < Start)"
                  : r.surahEndCount >= r.surahStartCount
                    ? formatSurahCount(r.surahEndCount - r.surahStartCount)
                    : "Invalid (End < Start)";
              const totalToDateLabel =
                r.progressUnit === "hizb"
                  ? formatRubAsHizbQuarters(r.hifzEndRub, true)
                  : formatSurahCount(r.surahEndCount);

              return (
                <div
                  key={r.studentId}
                  className="rounded-xl border border-border/80 bg-background p-4 space-y-3 text-xs"
                >
                  {/* Student header & Unit Selector */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 pb-2.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-muted-foreground">{idx + 1}.</span>
                      <span className="font-bold text-foreground">{r.fullName}</span>
                      <span className="font-mono text-[11px] text-blue-700 dark:text-blue-300">
                        {r.admissionNumber}
                      </span>
                      <Badge variant="secondary" className="text-[10px]">
                        This term: {thisTermLabel}
                      </Badge>
                      <Badge variant="outline" className="text-[10px] text-emerald-700 border-emerald-300">
                        Total: {totalToDateLabel}
                      </Badge>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        value={r.progressUnit}
                        disabled={isLocked}
                        onChange={(e) =>
                          updateRow(r.studentId, {
                            progressUnit: e.target.value as HifzProgressUnit,
                          })
                        }
                        aria-label={`Progress unit for ${r.fullName}`}
                        className="h-7 rounded-md border border-input bg-background px-2 text-[11px] font-semibold"
                      >
                        <option value="hizb">Unit: Hizb &amp; Quarters</option>
                        <option value="surah">Unit: Surahs (0–114)</option>
                      </select>

                      <a
                        href={`/api/pdf/holiday-planner/${selectedClass.id}/${termId}?studentId=${r.studentId}`}
                        download
                      >
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-[11px] text-emerald-700 hover:bg-emerald-50 cursor-pointer gap-1"
                        >
                          <FileDown className="h-3 w-3" />
                          <span>Planner</span>
                        </Button>
                      </a>
                    </div>
                  </div>

                  {/* Progress Controls (Unit-Aware) */}
                  {r.progressUnit === "hizb" ? (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="space-y-1">
                        <label className="text-[10.5px] font-semibold text-muted-foreground block">
                          Start of Term (Hizb / Q)
                        </label>
                        <div className="flex items-center gap-1">
                          <Input
                            type="number"
                            min={0}
                            max={60}
                            disabled={isLocked}
                            value={startHQ.hizb}
                            onChange={(e) =>
                              updateRow(r.studentId, {
                                hifzStartRub: hizbQuartersToRub(
                                  Number(e.target.value || 0),
                                  startHQ.quarters
                                ),
                              })
                            }
                            className="h-7 text-xs w-16"
                          />
                          <select
                            disabled={isLocked}
                            value={startHQ.quarters}
                            onChange={(e) =>
                              updateRow(r.studentId, {
                                hifzStartRub: hizbQuartersToRub(
                                  startHQ.hizb,
                                  Number(e.target.value)
                                ),
                              })
                            }
                            className="h-7 rounded-md border border-input bg-background px-1.5 text-[11px]"
                          >
                            <option value={0}>0 Q</option>
                            <option value={1}>1 Q</option>
                            <option value={2}>2 Q</option>
                            <option value={3}>3 Q</option>
                          </select>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10.5px] font-semibold text-muted-foreground block">
                          End of Term (Hizb / Q)
                        </label>
                        <div className="flex items-center gap-1">
                          <Input
                            type="number"
                            min={0}
                            max={60}
                            disabled={isLocked}
                            value={endHQ.hizb}
                            onChange={(e) =>
                              updateRow(r.studentId, {
                                hifzEndRub: hizbQuartersToRub(
                                  Number(e.target.value || 0),
                                  endHQ.quarters
                                ),
                              })
                            }
                            className="h-7 text-xs w-16"
                          />
                          <select
                            disabled={isLocked}
                            value={endHQ.quarters}
                            onChange={(e) =>
                              updateRow(r.studentId, {
                                hifzEndRub: hizbQuartersToRub(
                                  endHQ.hizb,
                                  Number(e.target.value)
                                ),
                              })
                            }
                            className="h-7 rounded-md border border-input bg-background px-1.5 text-[11px]"
                          >
                            <option value={0}>0 Q</option>
                            <option value={1}>1 Q</option>
                            <option value={2}>2 Q</option>
                            <option value={3}>3 Q</option>
                          </select>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10.5px] font-semibold text-muted-foreground block">
                          Term Target (rub&apos;, 4=1 Hizb)
                        </label>
                        <Input
                          type="number"
                          min={0}
                          max={240}
                          disabled={isLocked}
                          value={r.termTargetRub ?? ""}
                          placeholder="e.g. 8"
                          onChange={(e) =>
                            updateRow(r.studentId, {
                              termTargetRub:
                                e.target.value === "" ? null : Number(e.target.value),
                            })
                          }
                          className="h-7 text-xs"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10.5px] font-semibold text-muted-foreground block">
                          Next Term Target (rub&apos;)
                        </label>
                        <Input
                          type="number"
                          min={0}
                          max={240}
                          disabled={isLocked}
                          value={r.nextTermTargetRub ?? ""}
                          placeholder="e.g. 8"
                          onChange={(e) =>
                            updateRow(r.studentId, {
                              nextTermTargetRub:
                                e.target.value === "" ? null : Number(e.target.value),
                            })
                          }
                          className="h-7 text-xs"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="space-y-1">
                        <label className="text-[10.5px] font-semibold text-muted-foreground block">
                          Start Surahs (0–114)
                        </label>
                        <Input
                          type="number"
                          min={0}
                          max={114}
                          disabled={isLocked}
                          value={r.surahStartCount}
                          onChange={(e) =>
                            updateRow(r.studentId, {
                              surahStartCount: Number(e.target.value || 0),
                            })
                          }
                          className="h-7 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10.5px] font-semibold text-muted-foreground block">
                          End Surahs (0–114)
                        </label>
                        <Input
                          type="number"
                          min={0}
                          max={114}
                          disabled={isLocked}
                          value={r.surahEndCount}
                          onChange={(e) =>
                            updateRow(r.studentId, {
                              surahEndCount: Number(e.target.value || 0),
                            })
                          }
                          className="h-7 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10.5px] font-semibold text-muted-foreground block">
                          Term Target (Surahs)
                        </label>
                        <Input
                          type="number"
                          min={0}
                          max={114}
                          disabled={isLocked}
                          value={r.termTargetSurah ?? ""}
                          placeholder="e.g. 5"
                          onChange={(e) =>
                            updateRow(r.studentId, {
                              termTargetSurah:
                                e.target.value === "" ? null : Number(e.target.value),
                            })
                          }
                          className="h-7 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10.5px] font-semibold text-muted-foreground block">
                          Next Term Target (Surahs)
                        </label>
                        <Input
                          type="number"
                          min={0}
                          max={114}
                          disabled={isLocked}
                          value={r.nextTermTargetSurah ?? ""}
                          placeholder="e.g. 5"
                          onChange={(e) =>
                            updateRow(r.studentId, {
                              nextTermTargetSurah:
                                e.target.value === "" ? null : Number(e.target.value),
                            })
                          }
                          className="h-7 text-xs"
                        />
                      </div>
                    </div>
                  )}

                  {/* Portion & Revision */}
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                    <div className="space-y-1">
                      <label className="text-[10.5px] font-semibold text-muted-foreground block">
                        Portion From
                      </label>
                      <Input
                        disabled={isLocked}
                        value={r.portionFrom}
                        placeholder="e.g. An-Naba 78:1"
                        onChange={(e) => updateRow(r.studentId, { portionFrom: e.target.value })}
                        className="h-7 text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10.5px] font-semibold text-muted-foreground block">
                        Portion To
                      </label>
                      <Input
                        disabled={isLocked}
                        value={r.portionTo}
                        placeholder="e.g. An-Nas 114:6"
                        onChange={(e) => updateRow(r.studentId, { portionTo: e.target.value })}
                        className="h-7 text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10.5px] font-semibold text-muted-foreground block">
                        Holiday Revision From
                      </label>
                      <Input
                        disabled={isLocked}
                        value={r.revisionFrom}
                        placeholder="e.g. Juz Amma"
                        onChange={(e) => updateRow(r.studentId, { revisionFrom: e.target.value })}
                        className="h-7 text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10.5px] font-semibold text-muted-foreground block">
                        Holiday Revision To
                      </label>
                      <Input
                        disabled={isLocked}
                        value={r.revisionTo}
                        placeholder="e.g. Surah Al-Mulk"
                        onChange={(e) => updateRow(r.studentId, { revisionTo: e.target.value })}
                        className="h-7 text-xs"
                      />
                    </div>
                  </div>

                  {/* Four Ratings + Remark */}
                  <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
                    {(
                      [
                        ["retention", "Retention"],
                        ["murojaConsistency", "Muroja'ah"],
                        ["fluency", "Fluency"],
                        ["adab", "Adab"],
                      ] as const
                    ).map(([field, label]) => (
                      <div key={field} className="space-y-1">
                        <label className="text-[10.5px] font-semibold text-muted-foreground block">
                          {label}
                        </label>
                        <select
                          disabled={isLocked}
                          value={r[field] ?? ""}
                          onChange={(e) =>
                            updateRow(r.studentId, {
                              [field]: (e.target.value || null) as HifzRating | null,
                            })
                          }
                          className="w-full h-7 rounded-md border border-input bg-background px-1.5 text-[11px]"
                        >
                          <option value="">Select...</option>
                          {HIFZ_RATINGS.map((rt) => (
                            <option key={rt} value={rt}>
                              {rt}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}

                    <div className="col-span-2 space-y-1">
                      <label className="text-[10.5px] font-semibold text-muted-foreground block">
                        Hifz Remark (bilingual-safe)
                      </label>
                      <Input
                        disabled={isLocked}
                        value={r.hifzRemark}
                        maxLength={300}
                        placeholder="Short remark in English or Arabic..."
                        onChange={(e) => updateRow(r.studentId, { hifzRemark: e.target.value })}
                        className="h-7 text-xs"
                      />
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={isSubmitOpen}
        onOpenChange={setIsSubmitOpen}
        title={`Submit & Lock Hifz Records for ${selectedClass.name}?`}
        description="Once submitted, memorization records for all active students in this Circle will be locked and ready for report card compilation. Only an administrator can reopen them."
        details={[
          { label: "Circle", value: selectedClass.name },
          { label: "Active Students", value: `${rows.length}` },
          { label: "Term", value: `${sessionLabel} • ${termName.toUpperCase()} TERM` },
        ]}
        confirmLabel="Submit & Lock Hifz"
        onConfirm={handleConfirmSubmit}
      />
    </div>
  );
}
