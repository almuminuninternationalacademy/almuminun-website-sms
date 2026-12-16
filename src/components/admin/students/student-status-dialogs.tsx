"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  MAX_STATUS_REASON_LENGTH,
  MIN_STATUS_REASON_LENGTH,
  STUDENT_STATUSES,
  STUDENT_STATUS_META,
  type StudentStatus,
} from "@/lib/students/status";
import {
  bulkGraduateStudentsAction,
  changeStudentStatusAction,
  getStudentStatusHistoryAction,
  type StudentStatusHistoryItem,
} from "@/lib/students/actions";
import {
  ArrowRight,
  CheckCircle2,
  GraduationCap,
  History,
  Loader2,
  RotateCcw,
  UserCog,
  X,
} from "lucide-react";

export interface StudentStatusTarget {
  id: string;
  fullName: string;
  admissionNumber: string;
  className?: string | null;
  status: StudentStatus;
  statusReason?: string | null;
}

interface StudentStatusDialogProps {
  student: StudentStatusTarget | null;
  canManageStatus: boolean;
  onClose: () => void;
}

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function StudentStatusDialog({
  student,
  canManageStatus,
  onClose,
}: StudentStatusDialogProps) {
  const router = useRouter();
  const [newStatus, setNewStatus] = React.useState<StudentStatus>("withdrawn");
  const [reason, setReason] = React.useState("");
  const [isPending, setIsPending] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [history, setHistory] = React.useState<StudentStatusHistoryItem[]>([]);
  const [loadedStudentId, setLoadedStudentId] = React.useState<string | null>(null);

  const studentId = student?.id ?? null;
  const currentStatus: StudentStatus = student?.status ?? "active";
  const isLoadingHistory = Boolean(studentId) && loadedStudentId !== studentId;

  // Load status history whenever a student dialog opens
  React.useEffect(() => {
    if (!studentId) return;
    let active = true;
    void getStudentStatusHistoryAction(studentId).then((res) => {
      if (!active) return;
      setHistory(res.success && res.data ? res.data : []);
      setLoadedStudentId(studentId);
    });
    return () => {
      active = false;
    };
  }, [studentId]);

  const availableTargetStatuses = STUDENT_STATUSES.filter((s) => s !== currentStatus);
  const effectiveNewStatus: StudentStatus =
    newStatus === currentStatus
      ? currentStatus === "active"
        ? "withdrawn"
        : "active"
      : newStatus;

  const handleClose = () => {
    setReason("");
    setErrorMsg(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!student) return;
    const trimmed = reason.trim();
    if (trimmed.length < MIN_STATUS_REASON_LENGTH) {
      setErrorMsg(`Please enter a reason (at least ${MIN_STATUS_REASON_LENGTH} characters).`);
      return;
    }

    setIsPending(true);
    setErrorMsg(null);
    try {
      const res = await changeStudentStatusAction({
        studentId: student.id,
        newStatus: effectiveNewStatus,
        reason: trimmed,
      });
      if (!res.success) {
        setErrorMsg(res.error ?? "Failed to update student status.");
        return;
      }
      toast.success(
        `${student.fullName} status changed to ${STUDENT_STATUS_META[effectiveNewStatus].label}.`
      );
      handleClose();
      router.refresh();
    } finally {
      setIsPending(false);
    }
  };

  return (
    <BaseDialog.Root
      open={Boolean(student)}
      onOpenChange={(open) => {
        if (!open && !isPending) handleClose();
      }}
    >
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]" />
        <BaseDialog.Popup className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-lg max-h-[90vh] overflow-y-auto -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border bg-card p-6 shadow-xl space-y-5">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center shrink-0">
                <UserCog className="h-5 w-5" />
              </div>
              <div>
                <BaseDialog.Title className="text-base font-bold text-foreground">
                  Student Status &amp; History
                </BaseDialog.Title>
                {student && (
                  <BaseDialog.Description className="text-xs text-muted-foreground mt-0.5">
                    {student.fullName} ({student.admissionNumber})
                    {student.className ? ` • ${student.className}` : ""}
                  </BaseDialog.Description>
                )}
              </div>
            </div>
            <button
              type="button"
              disabled={isPending}
              onClick={handleClose}
              className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
              aria-label="Close dialog"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {student && (
            <div className="rounded-lg border border-border/70 bg-muted/30 p-3 flex items-center justify-between gap-2 text-xs">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
                  Current Status
                </span>
                {student.statusReason && (
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Last reason: &ldquo;{student.statusReason}&rdquo;
                  </p>
                )}
              </div>
              <Badge
                variant="outline"
                className={`text-[10.5px] font-bold ${STUDENT_STATUS_META[currentStatus].badgeClass}`}
              >
                {STUDENT_STATUS_META[currentStatus].label}
              </Badge>
            </div>
          )}

          {/* Change Status / Reactivate Form (Director & Administration Officer only) */}
          {canManageStatus && student ? (
            <form onSubmit={handleSubmit} className="space-y-3.5 border-b border-border/60 pb-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold block">
                  {currentStatus === "active" ? "Change Status To" : "New Status (or Reactivate)"}
                </label>
                <select
                  value={effectiveNewStatus}
                  onChange={(e) => setNewStatus(e.target.value as StudentStatus)}
                  disabled={isPending}
                  className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs font-medium"
                >
                  {availableTargetStatuses.map((st) => (
                    <option key={st} value={st}>
                      {st === "active"
                        ? "Active (Reactivate student)"
                        : STUDENT_STATUS_META[st].label}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-muted-foreground">
                  Class assignment, admission number, and historical scores are preserved permanently.
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold">
                    Reason <span className="text-red-500">*</span>
                  </label>
                  <span className="text-[10px] font-mono text-muted-foreground">
                    {reason.length}/{MAX_STATUS_REASON_LENGTH}
                  </span>
                </div>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  maxLength={MAX_STATUS_REASON_LENGTH}
                  rows={2}
                  disabled={isPending}
                  placeholder={
                    effectiveNewStatus === "active"
                      ? "e.g. Student re-enrolled / returned for the term"
                      : "e.g. Parent requested withdrawal / transferred to another school"
                  }
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-blue-500/30 resize-none"
                />
              </div>

              {errorMsg && (
                <div className="rounded-lg bg-red-500/10 border border-red-500/25 px-3 py-2 text-xs text-red-700 dark:text-red-300 font-medium">
                  {errorMsg}
                </div>
              )}

              <div className="flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isPending}
                  onClick={handleClose}
                  className="h-8 text-xs cursor-pointer"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isPending || reason.trim().length < MIN_STATUS_REASON_LENGTH}
                  className={`h-8 text-xs text-white cursor-pointer ${
                    effectiveNewStatus === "active"
                      ? "bg-emerald-600 hover:bg-emerald-700"
                      : "bg-blue-600 hover:bg-blue-700"
                  }`}
                >
                  {isPending ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                      Saving...
                    </>
                  ) : effectiveNewStatus === "active" ? (
                    <>
                      <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
                      Reactivate Student
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" />
                      Save Status Change
                    </>
                  )}
                </Button>
              </div>
            </form>
          ) : (
            <p className="text-[11px] text-muted-foreground border-b border-border/60 pb-3">
              Only the Director and Administration Officer can change a student&apos;s status.
            </p>
          )}

          {/* Status History */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
              <History className="h-3.5 w-3.5 text-muted-foreground" />
              <span>Status History</span>
            </div>
            {isLoadingHistory ? (
              <div className="flex items-center gap-2 text-xs text-muted-foreground py-3">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Loading status history...</span>
              </div>
            ) : history.length === 0 ? (
              <p className="text-xs text-muted-foreground py-2">
                No status changes recorded yet.
              </p>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {history.map((h) => (
                  <div
                    key={h.id}
                    className="rounded-lg border border-border/70 bg-background p-2.5 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5">
                        <Badge
                          variant="outline"
                          className={`text-[9.5px] ${STUDENT_STATUS_META[h.oldStatus].badgeClass}`}
                        >
                          {STUDENT_STATUS_META[h.oldStatus].label}
                        </Badge>
                        <ArrowRight className="h-3 w-3 text-muted-foreground" />
                        <Badge
                          variant="outline"
                          className={`text-[9.5px] ${STUDENT_STATUS_META[h.newStatus].badgeClass}`}
                        >
                          {STUDENT_STATUS_META[h.newStatus].label}
                        </Badge>
                      </div>
                      <span className="text-[10px] text-muted-foreground">
                        {formatDateTime(h.changedAt)}
                      </span>
                    </div>
                    <p className="text-foreground">{h.reason}</p>
                    <p className="text-[10.5px] text-muted-foreground">
                      Changed by: <span className="font-medium text-foreground">{h.changedByName}</span>
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}

interface BulkGraduateDialogProps {
  open: boolean;
  className: string;
  activeStudents: Array<{ id: string; fullName: string; admissionNumber: string }>;
  onClose: () => void;
}

export function BulkGraduateDialog({
  open,
  className,
  activeStudents,
  onClose,
}: BulkGraduateDialogProps) {
  const router = useRouter();
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(
    () => new Set(activeStudents.map((s) => s.id))
  );
  const [reason, setReason] = React.useState(
    `Completed ${className} — Graduated`
  );
  const [isPending, setIsPending] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const toggle = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;

    setIsPending(true);
    setErrorMsg(null);
    try {
      const res = await bulkGraduateStudentsAction({
        studentIds: ids,
        reason: reason.trim(),
      });
      if (!res.success) {
        setErrorMsg(res.error ?? "Failed to mark students as graduated.");
        return;
      }
      toast.success(
        `Marked ${res.data?.graduatedCount ?? ids.length} student${
          (res.data?.graduatedCount ?? ids.length) === 1 ? "" : "s"
        } in ${className} as Graduated.`
      );
      onClose();
      router.refresh();
    } finally {
      setIsPending(false);
    }
  };

  return (
    <BaseDialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !isPending) onClose();
      }}
    >
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]" />
        <BaseDialog.Popup className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-lg max-h-[90vh] overflow-y-auto -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border bg-card p-6 shadow-xl space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center shrink-0">
                <GraduationCap className="h-5 w-5" />
              </div>
              <div>
                <BaseDialog.Title className="text-base font-bold text-foreground">
                  Mark {className} Students as Graduated
                </BaseDialog.Title>
                <BaseDialog.Description className="text-xs text-muted-foreground mt-0.5">
                  All records, admission numbers, class assignments, and past report cards are preserved permanently.
                </BaseDialog.Description>
              </div>
            </div>
            <button
              type="button"
              disabled={isPending}
              onClick={onClose}
              className="rounded-lg p-1 text-muted-foreground hover:bg-muted cursor-pointer"
              aria-label="Close dialog"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold">
                  Select Students ({selectedIds.size} of {activeStudents.length})
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedIds(new Set(activeStudents.map((s) => s.id)))}
                    className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
                  >
                    Select all
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedIds(new Set())}
                    className="text-[11px] text-muted-foreground hover:underline cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>
              <div className="max-h-52 overflow-y-auto rounded-lg border border-border/70 divide-y divide-border/50">
                {activeStudents.map((s) => (
                  <label
                    key={s.id}
                    className="flex items-center gap-2.5 px-3 py-2 text-xs hover:bg-muted/20 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={selectedIds.has(s.id)}
                      onChange={() => toggle(s.id)}
                      className="h-4 w-4 rounded accent-indigo-600"
                    />
                    <span className="font-semibold text-foreground">{s.fullName}</span>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {s.admissionNumber}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold block">
                Graduation Note / Reason <span className="text-red-500">*</span>
              </label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={MAX_STATUS_REASON_LENGTH}
                rows={2}
                disabled={isPending}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs resize-none"
              />
            </div>

            {errorMsg && (
              <div className="rounded-lg bg-red-500/10 border border-red-500/25 px-3 py-2 text-xs text-red-700 font-medium">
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
                disabled={isPending || selectedIds.size === 0 || reason.trim().length < 3}
                className="h-8 text-xs bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
              >
                {isPending ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                    Graduating...
                  </>
                ) : (
                  <>
                    <GraduationCap className="h-3.5 w-3.5 mr-1.5" />
                    Mark {selectedIds.size} as Graduated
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
