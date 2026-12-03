"use client";

import * as React from "react";
import { AlertDialog as AlertDialogPrimitive } from "@base-ui/react/alert-dialog";
import { AlertCircle, AlertTriangle, Loader2, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface ConfirmDialogDetail {
  label: string;
  value: string;
}

export type ConfirmDialogVariant = "default" | "destructive";

export type ConfirmActionOutcome = { error?: string } | void;

export interface ConfirmDialogSecondaryAction {
  label: string;
  onClick: () => Promise<ConfirmActionOutcome>;
}

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  details?: ConfirmDialogDetail[];
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: ConfirmDialogVariant;
  requireTypedText?: string;
  onConfirm: () => Promise<ConfirmActionOutcome>;
  /** Optional custom content rendered inside the dialog body (e.g. conflict lists). */
  children?: React.ReactNode;
  /** Optional secondary async action button (e.g. "Assign unassigned only"). */
  secondaryAction?: ConfirmDialogSecondaryAction;
  /** Disable the primary confirm button independently (e.g. when all rows are blocked). */
  disableConfirm?: boolean;
}

/** Pure helper exported for deterministic unit tests */
export function canSubmitConfirmDialog(params: {
  isPending: boolean;
  requireTypedText?: string;
  typedValue: string;
}): boolean {
  if (params.isPending) return false;
  if (params.requireTypedText !== undefined) {
    return params.typedValue.trim() === params.requireTypedText.trim();
  }
  return true;
}

/** Pure helper mapping variant to Al-Mu'minun design system colours */
export function getConfirmButtonClass(variant: ConfirmDialogVariant): string {
  if (variant === "destructive") {
    return "bg-[#DC2626] hover:bg-[#B91C1C] text-white font-semibold text-xs gap-1.5 cursor-pointer";
  }
  return "bg-[#1E3A8A] hover:bg-[#1E3A8A]/90 text-white font-semibold text-xs gap-1.5 cursor-pointer";
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  details,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "default",
  requireTypedText,
  onConfirm,
  children,
  secondaryAction,
  disableConfirm = false,
}: ConfirmDialogProps) {
  const [isPending, setIsPending] = React.useState(false);
  const [pendingTarget, setPendingTarget] = React.useState<"primary" | "secondary" | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [typedValue, setTypedValue] = React.useState("");
  const cancelButtonRef = React.useRef<HTMLButtonElement | null>(null);

  const resetTransientState = () => {
    setErrorMessage(null);
    setTypedValue("");
    setIsPending(false);
    setPendingTarget(null);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    // Esc and outside clicks are ignored while the async request is running
    if (isPending) return;
    if (!nextOpen) {
      resetTransientState();
    }
    onOpenChange(nextOpen);
  };

  const canConfirm =
    !disableConfirm &&
    canSubmitConfirmDialog({
      isPending,
      requireTypedText,
      typedValue,
    });

  const runAction = async (
    target: "primary" | "secondary",
    action: () => Promise<ConfirmActionOutcome>
  ) => {
    setIsPending(true);
    setPendingTarget(target);
    setErrorMessage(null);

    try {
      const outcome = await action();
      if (outcome && typeof outcome === "object" && outcome.error) {
        setErrorMessage(outcome.error);
        setIsPending(false);
        setPendingTarget(null);
        return;
      }
      resetTransientState();
      onOpenChange(false);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : "An unexpected error occurred. Please try again."
      );
      setIsPending(false);
      setPendingTarget(null);
    }
  };

  const handleConfirmClick = async () => {
    if (!canConfirm) return;
    await runAction("primary", onConfirm);
  };

  const handleSecondaryClick = async () => {
    if (isPending || !secondaryAction) return;
    await runAction("secondary", secondaryAction.onClick);
  };

  const isDestructive = variant === "destructive";

  return (
    <AlertDialogPrimitive.Root open={open} onOpenChange={handleOpenChange}>
      <AlertDialogPrimitive.Portal>
        <AlertDialogPrimitive.Backdrop
          data-slot="confirm-dialog-backdrop"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] duration-150 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0"
        />
        <AlertDialogPrimitive.Popup
          data-slot="confirm-dialog-content"
          initialFocus={cancelButtonRef}
          className="fixed top-1/2 left-1/2 z-50 w-full max-w-[calc(100%-2rem)] sm:max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border/80 bg-card text-card-foreground shadow-2xl overflow-hidden outline-none duration-150 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95"
        >
          {/* Top Accent Bar */}
          <div
            className={`h-1 w-full ${isDestructive ? "bg-[#DC2626]" : "bg-[#1E3A8A]"}`}
          />

          <div className="p-5 sm:p-6 space-y-4">
            {/* Header */}
            <div className="flex items-start gap-3">
              <div
                className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                  isDestructive
                    ? "bg-red-500/10 text-[#DC2626]"
                    : "bg-[#1E3A8A]/10 text-[#1E3A8A] dark:text-blue-400"
                }`}
              >
                {isDestructive ? (
                  <AlertTriangle className="h-5 w-5" />
                ) : (
                  <ShieldAlert className="h-5 w-5" />
                )}
              </div>
              <div className="space-y-1 min-w-0">
                <AlertDialogPrimitive.Title className="text-base font-bold leading-snug text-foreground">
                  {title}
                </AlertDialogPrimitive.Title>
                <AlertDialogPrimitive.Description className="text-xs text-muted-foreground leading-relaxed">
                  {description}
                </AlertDialogPrimitive.Description>
              </div>
            </div>

            {/* Optional Key/Value Details Summary */}
            {details && details.length > 0 && (
              <div className="rounded-lg border border-border/70 bg-muted/40 p-3 space-y-1.5 text-xs">
                {details.map((item) => (
                  <div
                    key={`${item.label}-${item.value}`}
                    className="flex items-start justify-between gap-3"
                  >
                    <span className="text-muted-foreground shrink-0">{item.label}</span>
                    <span className="font-semibold text-foreground text-right break-words">
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Optional Custom Body Content */}
            {children}

            {/* Optional Typed Text Confirmation Gate */}
            {requireTypedText !== undefined && (
              <div className="space-y-1.5">
                <Label
                  htmlFor="confirm-dialog-typed-input"
                  className="text-xs font-semibold text-foreground"
                >
                  Type{" "}
                  <span className="font-mono font-bold text-[#DC2626] select-all">
                    {requireTypedText}
                  </span>{" "}
                  to confirm
                </Label>
                <Input
                  id="confirm-dialog-typed-input"
                  value={typedValue}
                  onChange={(e) => setTypedValue(e.target.value)}
                  disabled={isPending}
                  placeholder={requireTypedText}
                  autoComplete="off"
                  className="h-9 text-xs font-mono"
                />
              </div>
            )}

            {/* Inline Server Error Banner */}
            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#DC2626]" />
                <span>{errorMessage}</span>
              </div>
            )}
          </div>

          {/* Footer Actions (Focus starts on Cancel) */}
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 border-t border-border/70 bg-muted/30 px-5 py-3.5 sm:px-6">
            <Button
              ref={cancelButtonRef}
              type="button"
              variant="outline"
              size="sm"
              disabled={isPending}
              onClick={() => handleOpenChange(false)}
              className="h-9 text-xs font-semibold cursor-pointer"
            >
              {cancelLabel}
            </Button>
            {secondaryAction && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={isPending}
                onClick={handleSecondaryClick}
                className="h-9 text-xs font-semibold gap-1.5 cursor-pointer"
              >
                {isPending && pendingTarget === "secondary" && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                <span>
                  {isPending && pendingTarget === "secondary"
                    ? "Processing..."
                    : secondaryAction.label}
                </span>
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              disabled={!canConfirm}
              onClick={handleConfirmClick}
              className={`h-9 ${getConfirmButtonClass(variant)}`}
            >
              {isPending && pendingTarget === "primary" && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              )}
              <span>
                {isPending && pendingTarget === "primary" ? "Processing..." : confirmLabel}
              </span>
            </Button>
          </div>
        </AlertDialogPrimitive.Popup>
      </AlertDialogPrimitive.Portal>
    </AlertDialogPrimitive.Root>
  );
}
