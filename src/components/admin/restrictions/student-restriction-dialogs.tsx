"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  MAX_LIFT_NOTE_LENGTH,
  MAX_RESTRICTION_REASON_LENGTH,
  formatTermDisplayName,
  getRestrictionReasonTemplates,
} from "@/lib/restrictions/schema";
import {
  bulkRestrictStudentsAction,
  liftStudentRestrictionAction,
  restrictStudentResultAction,
} from "@/lib/restrictions/actions";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  ShieldBan,
  Sparkles,
  X,
} from "lucide-react";

export interface RestrictionTermOption {
  id: string;
  name: string;
  sessionLabel: string;
  isCurrent: boolean;
}

export interface StudentRestrictionTarget {
  id: string;
  fullName: string;
  admissionNumber: string;
  className?: string | null;
}

export interface ActiveRestrictionSummary {
  id: string;
  studentId: string;
  termId: string;
  termLabel: string;
  reason: string;
  restrictedAt: string;
}

interface RestrictStudentDialogProps {
  /** Single student or multiple students (e.g., all children of a parent). */
  students: StudentRestrictionTarget[];
  open: boolean;
  onClose: () => void;
  terms: RestrictionTermOption[];
  defaultTermId?: string;
  /** Optional subtitle shown in dialog header (e.g., parent name). */
  contextLabel?: string;
}

export function RestrictStudentDialog({
  students,
  open,
  onClose,
  terms,
  defaultTermId,
  contextLabel,
}: RestrictStudentDialogProps) {
  const router = useRouter();
  const initialTermId =
    defaultTermId ||
    terms.find((t) => t.isCurrent)?.id ||
    terms[0]?.id ||
    "";

  const [selectedTermId, setSelectedTermId] = React.useState(initialTermId);
  const [reason, setReason] = React.useState("");
  const [isPending, setIsPending] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const handleClose = () => {
    setSelectedTermId(initialTermId);
    setReason("");
    setErrorMsg(null);
    onClose();
  };

  const effectiveTermId = selectedTermId || initialTermId;
  const selectedTerm = terms.find((t) => t.id === effectiveTermId);
  const termLabel = selectedTerm
    ? formatTermDisplayName(selectedTerm.name, selectedTerm.sessionLabel)
    : "Selected Term";
  const templates = getRestrictionReasonTemplates(termLabel);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (students.length === 0 || !effectiveTermId) return;

    const trimmed = reason.trim();
    if (trimmed.length < 5) {
      setErrorMsg("Please enter a clear reason (at least 5 characters).");
      return;
    }

    setIsPending(true);
    setErrorMsg(null);
    try {
      if (students.length === 1) {
        const res = await restrictStudentResultAction({
          studentId: students[0].id,
          termId: effectiveTermId,
          reason: trimmed,
        });
        if (!res.success) {
          setErrorMsg(res.error ?? "Failed to restrict result access.");
          return;
        }
        toast.success(
          `Restricted ${termLabel} results for ${students[0].fullName}.`
        );
      } else {
        const res = await bulkRestrictStudentsAction({
          studentIds: students.map((s) => s.id),
          termId: effectiveTermId,
          reason: trimmed,
        });
        if (!res.success) {
          setErrorMsg(res.error ?? "Failed to restrict result access.");
          return;
        }
        const restricted = res.data?.restrictedCount ?? students.length;
        const skipped = res.data?.skippedCount ?? 0;
        toast.success(
          `Restricted ${termLabel} results for ${restricted} student${restricted === 1 ? "" : "s"}${
            skipped > 0 ? ` (${skipped} already restricted)` : ""
          }.`
        );
      }
      handleClose();
      router.refresh();
    } finally {
      setIsPending(false);
    }
  };

  return (
    <BaseDialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !isPending) handleClose();
      }}
    >
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]" />
        <BaseDialog.Popup className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border bg-card p-6 shadow-xl space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-xl bg-red-500/10 text-red-600 flex items-center justify-center shrink-0">
                <ShieldBan className="h-5 w-5" />
              </div>
              <div>
                <BaseDialog.Title className="text-base font-bold text-foreground">
                  {students.length > 1
                    ? `Restrict Result Access (${students.length} Students)`
                    : "Restrict Result Access"}
                </BaseDialog.Title>
                <BaseDialog.Description className="text-xs text-muted-foreground mt-0.5">
                  {contextLabel
                    ? contextLabel
                    : students.length === 1
                      ? `${students[0].fullName} (${students[0].admissionNumber})`
                      : "Selected students will be restricted for the chosen term only."}
                </BaseDialog.Description>
              </div>
            </div>
            <button
              type="button"
              disabled={isPending}
              onClick={onClose}
              className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
              aria-label="Close dialog"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {students.length > 1 && (
            <div className="rounded-lg border border-border/70 bg-muted/30 p-3 max-h-28 overflow-y-auto space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Students Affected ({students.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {students.map((s) => (
                  <Badge key={s.id} variant="secondary" className="text-[10px]">
                    {s.fullName} ({s.admissionNumber})
                  </Badge>
                ))}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Term Selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground block">
                Academic Term <span className="text-red-500">*</span>
              </label>
              <select
                value={effectiveTermId}
                onChange={(e) => setSelectedTermId(e.target.value)}
                disabled={isPending}
                className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              >
                {terms.map((t) => (
                  <option key={t.id} value={t.id}>
                    {formatTermDisplayName(t.name, t.sessionLabel)}
                    {t.isCurrent ? " — Current Term" : ""}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-muted-foreground">
                Applies strictly to this term. Other terms remain unaffected.
              </p>
            </div>

            {/* Quick-Fill Templates */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
                <Sparkles className="h-3 w-3 text-amber-500" />
                <span>Quick-fill templates (editable)</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {templates.map((tpl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={isPending}
                    onClick={() => setReason(tpl)}
                    className="text-left text-[11px] px-2.5 py-1 rounded-md border border-border/80 bg-muted/40 hover:bg-muted text-foreground transition-colors cursor-pointer"
                  >
                    {idx === 0
                      ? "Outstanding school fees"
                      : idx === 1
                        ? "Fees clearance pending"
                        : "Administrative clearance"}
                  </button>
                ))}
              </div>
            </div>

            {/* Reason Textarea */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-foreground">
                  Reason shown to parent <span className="text-red-500">*</span>
                </label>
                <span className="text-[10px] font-mono text-muted-foreground">
                  {reason.length}/{MAX_RESTRICTION_REASON_LENGTH}
                </span>
              </div>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={MAX_RESTRICTION_REASON_LENGTH}
                rows={3}
                disabled={isPending}
                placeholder={`e.g. Outstanding school fees for ${termLabel}. Please contact the school office.`}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-blue-500/30 resize-none"
              />
              <div className="flex items-start gap-1.5 rounded-lg bg-amber-500/10 border border-amber-500/25 px-2.5 py-1.5 text-[11px] text-amber-900 dark:text-amber-200">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Privacy note:</strong> Do not include fee amounts or balances in the reason. Parents will see this message directly on their dashboard.
                </span>
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-lg bg-red-500/10 border border-red-500/25 px-3 py-2 text-xs text-red-700 dark:text-red-300 font-medium">
                {errorMsg}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/60">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isPending}
                onClick={onClose}
                className="h-8 text-xs cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isPending || reason.trim().length < 5}
                className="h-8 text-xs bg-red-600 hover:bg-red-700 text-white cursor-pointer"
              >
                {isPending ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                    Applying...
                  </>
                ) : (
                  <>
                    <ShieldBan className="h-3.5 w-3.5 mr-1.5" />
                    Confirm Restriction
                  </>
                )}
              </Button>
            </div>
          </form>
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}

interface LiftRestrictionDialogProps {
  restriction: {
    id: string;
    studentName: string;
    admissionNumber?: string;
    termLabel: string;
    reason: string;
  } | null;
  onClose: () => void;
}

export function LiftRestrictionDialog({
  restriction,
  onClose,
}: LiftRestrictionDialogProps) {
  const router = useRouter();
  const [liftNote, setLiftNote] = React.useState("");
  const [isPending, setIsPending] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const handleClose = () => {
    setLiftNote("");
    setErrorMsg(null);
    onClose();
  };

  const handleLift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restriction) return;

    setIsPending(true);
    setErrorMsg(null);
    try {
      const res = await liftStudentRestrictionAction({
        restrictionId: restriction.id,
        liftNote: liftNote.trim() || undefined,
      });
      if (!res.success) {
        setErrorMsg(res.error ?? "Failed to lift restriction.");
        return;
      }
      toast.success(
        `Lifted ${restriction.termLabel} result restriction for ${restriction.studentName}.`
      );
      handleClose();
      router.refresh();
    } finally {
      setIsPending(false);
    }
  };

  return (
    <BaseDialog.Root
      open={Boolean(restriction)}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !isPending) handleClose();
      }}
    >
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]" />
        <BaseDialog.Popup className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border bg-card p-6 shadow-xl space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <BaseDialog.Title className="text-base font-bold text-foreground">
                  Lift Result Restriction
                </BaseDialog.Title>
                <BaseDialog.Description className="text-xs text-muted-foreground mt-0.5">
                  {restriction
                    ? `${restriction.studentName}${
                        restriction.admissionNumber
                          ? ` (${restriction.admissionNumber})`
                          : ""
                      } • ${restriction.termLabel}`
                    : ""}
                </BaseDialog.Description>
              </div>
            </div>
            <button
              type="button"
              disabled={isPending}
              onClick={onClose}
              className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
              aria-label="Close dialog"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {restriction && (
            <div className="rounded-lg border border-border/70 bg-muted/30 p-3 text-xs space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
                Current Restriction Reason
              </span>
              <p className="text-foreground">{restriction.reason}</p>
            </div>
          )}

          <form onSubmit={handleLift} className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-foreground">
                  Internal Lift Note <span className="text-muted-foreground font-normal">(optional)</span>
                </label>
                <span className="text-[10px] font-mono text-muted-foreground">
                  {liftNote.length}/{MAX_LIFT_NOTE_LENGTH}
                </span>
              </div>
              <textarea
                value={liftNote}
                onChange={(e) => setLiftNote(e.target.value)}
                maxLength={MAX_LIFT_NOTE_LENGTH}
                rows={2}
                disabled={isPending}
                placeholder="e.g. Fees cleared and confirmed by bursar (internal audit note — not shown to parents)."
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-emerald-500/30 resize-none"
              />
              <p className="text-[11px] text-muted-foreground">
                Access is restored immediately for parents once lifted. The audit record is preserved permanently.
              </p>
            </div>

            {errorMsg && (
              <div className="rounded-lg bg-red-500/10 border border-red-500/25 px-3 py-2 text-xs text-red-700 dark:text-red-300 font-medium">
                {errorMsg}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/60">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isPending}
                onClick={onClose}
                className="h-8 text-xs cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isPending}
                className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
              >
                {isPending ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                    Lifting...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" />
                    Lift Restriction
                  </>
                )}
              </Button>
            </div>
          </form>
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}
