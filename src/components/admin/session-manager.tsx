"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { sessionSchema, type SessionInput } from "@/lib/admin/schema";
import {
  createSessionAction,
  setActiveSessionAndTermAction,
  updateTermDatesAction,
} from "@/lib/admin/actions";
import {
  countSchoolDays,
  formatShortDate,
  isValidIsoDate,
} from "@/lib/academic/school-days";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Calendar, CheckCircle2, Clock, Loader2, Lock, Plus, Save, Unlock, X } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";

interface TermItem {
  id: string;
  name: "first" | "second" | "third";
  is_current: boolean;
  starts_on: string;
  ends_on: string | null;
  next_term_begins: string | null;
}

interface SessionWithTerms {
  id: string;
  label: string;
  is_current: boolean;
  terms: TermItem[];
}

interface SessionManagerProps {
  sessions: SessionWithTerms[];
  currentSession: SessionWithTerms | null;
  currentTerm: TermItem | null;
  todayDate: string;
}

interface TermCardProps {
  sessionId: string;
  sessionLabel: string;
  term: TermItem;
  isThisTermActive: boolean;
  todayDate: string;
  onRequestSwitch: () => void;
  onDatesSaved: () => void;
}

function TermCard({
  sessionLabel,
  term,
  isThisTermActive,
  todayDate,
  onRequestSwitch,
  onDatesSaved,
}: TermCardProps) {
  const [startsOn, setStartsOn] = React.useState(term.starts_on);
  const [endsOn, setEndsOn] = React.useState(term.ends_on ?? "");
  const [nextTermBegins, setNextTermBegins] = React.useState(term.next_term_begins ?? "");
  const [isResumptionUnlocked, setIsResumptionUnlocked] = React.useState(!term.next_term_begins);
  const [isSavingDates, setIsSavingDates] = React.useState(false);

  const normalizedEndsOn = endsOn.trim() === "" ? null : endsOn.trim();
  const normalizedNextTermBegins = nextTermBegins.trim() === "" ? null : nextTermBegins.trim();
  const isResumptionLocked = Boolean(term.next_term_begins) && !isResumptionUnlocked;

  const hasInvalidOrder =
    isValidIsoDate(startsOn) &&
    normalizedEndsOn !== null &&
    isValidIsoDate(normalizedEndsOn) &&
    normalizedEndsOn < startsOn;

  const minResumptionDate =
    normalizedEndsOn && isValidIsoDate(normalizedEndsOn)
      ? normalizedEndsOn
      : isValidIsoDate(startsOn)
      ? startsOn
      : undefined;

  const hasInvalidResumptionOrder =
    normalizedNextTermBegins !== null &&
    isValidIsoDate(normalizedNextTermBegins) &&
    minResumptionDate !== undefined &&
    normalizedNextTermBegins < minResumptionDate;

  const isDirty =
    startsOn !== term.starts_on ||
    normalizedEndsOn !== (term.ends_on ?? null) ||
    normalizedNextTermBegins !== (term.next_term_begins ?? null);

  const totalSchoolDays =
    isValidIsoDate(startsOn) && normalizedEndsOn && !hasInvalidOrder
      ? countSchoolDays(startsOn, normalizedEndsOn)
      : null;

  const elapsedEnd =
    normalizedEndsOn && normalizedEndsOn < todayDate ? normalizedEndsOn : todayDate;
  const elapsedDays =
    isValidIsoDate(startsOn) && elapsedEnd >= startsOn
      ? countSchoolDays(startsOn, elapsedEnd)
      : 0;

  const termLabel = `${term.name.charAt(0).toUpperCase()}${term.name.slice(1)} Term`;

  const handleSaveDates = async () => {
    if (!isValidIsoDate(startsOn)) {
      toast.error("Please enter a valid term start date.", { duration: 6000 });
      return;
    }
    if (hasInvalidOrder) {
      toast.error("Term end date cannot be earlier than the start date.", { duration: 6000 });
      return;
    }
    if (hasInvalidResumptionOrder) {
      toast.error("Next term resumption date cannot be earlier than the term end date.", { duration: 6000 });
      return;
    }

    setIsSavingDates(true);
    try {
      const res = await updateTermDatesAction({
        termId: term.id,
        startsOn,
        endsOn: normalizedEndsOn,
        nextTermBegins: normalizedNextTermBegins,
      });

      if (res.error) {
        toast.error(res.error, { duration: 8000 });
      } else {
        const summary =
          totalSchoolDays !== null
            ? `${formatShortDate(startsOn)} → ${formatShortDate(normalizedEndsOn)} (${totalSchoolDays} school days)`
            : `${formatShortDate(startsOn)} → End date pending`;
        const resumptionNote = normalizedNextTermBegins
          ? ` • Resumes ${formatShortDate(normalizedNextTermBegins)}`
          : "";
        toast.success(`Saved dates for ${sessionLabel} ${termLabel}: ${summary}${resumptionNote}.`);
        if (normalizedNextTermBegins) {
          setIsResumptionUnlocked(false);
        }
        onDatesSaved();
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to save term dates", {
        duration: 8000,
      });
    } finally {
      setIsSavingDates(false);
    }
  };

  return (
    <div
      className={`p-3 rounded-lg border flex flex-col justify-between gap-3 ${
        isThisTermActive
          ? "border-emerald-500/60 bg-emerald-500/5"
          : "border-border bg-card"
      }`}
    >
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-1.5">
          <span className="text-xs font-bold capitalize">{term.name} Term</span>
          {isThisTermActive ? (
            <Badge className="bg-emerald-600 text-white text-[10px] py-0 px-1.5">
              Active
            </Badge>
          ) : null}
        </div>

        {/* Start Date */}
        <div className="space-y-1">
          <Label
            htmlFor={`term-start-${term.id}`}
            className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
          >
            Start Date
          </Label>
          <Input
            id={`term-start-${term.id}`}
            type="date"
            value={startsOn}
            disabled={isSavingDates}
            onChange={(e) => setStartsOn(e.target.value)}
            className="h-8 text-xs bg-background"
          />
        </div>

        {/* End Date (Pending until set) */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <Label
              htmlFor={`term-end-${term.id}`}
              className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
            >
              End Date
            </Label>
            {normalizedEndsOn === null ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                <Clock className="h-2.5 w-2.5" />
                Pending
              </span>
            ) : (
              <button
                type="button"
                disabled={isSavingDates}
                onClick={() => setEndsOn("")}
                className="inline-flex items-center gap-0.5 text-[10px] font-medium text-muted-foreground hover:text-foreground cursor-pointer"
                title="Reset end date to Pending"
              >
                <X className="h-2.5 w-2.5" />
                Clear
              </button>
            )}
          </div>
          <Input
            id={`term-end-${term.id}`}
            type="date"
            min={isValidIsoDate(startsOn) ? startsOn : undefined}
            value={endsOn}
            disabled={isSavingDates}
            onChange={(e) => setEndsOn(e.target.value)}
            className="h-8 text-xs bg-background"
          />
        </div>

        {hasInvalidOrder && (
          <p className="text-[10px] font-medium text-red-600 dark:text-red-400">
            End date cannot be earlier than start date.
          </p>
        )}

        {/* School-Wide Next Term Resumption Date (Locked once saved) */}
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-1">
            <Label
              htmlFor={`term-resumption-${term.id}`}
              className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
            >
              Next Term Begins
            </Label>
            {isResumptionLocked ? (
              <button
                type="button"
                disabled={isSavingDates}
                onClick={() => setIsResumptionUnlocked(true)}
                className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                title="Resumption date is saved & locked. Click to unlock for editing."
              >
                <Lock className="h-2.5 w-2.5" />
                Locked • Edit
              </button>
            ) : normalizedNextTermBegins !== null ? (
              <button
                type="button"
                disabled={isSavingDates}
                onClick={() => setNextTermBegins("")}
                className="inline-flex items-center gap-0.5 text-[10px] font-medium text-muted-foreground hover:text-foreground cursor-pointer"
                title="Clear resumption date"
              >
                <Unlock className="h-2.5 w-2.5" />
                Clear
              </button>
            ) : (
              <span className="text-[10px] text-muted-foreground">School-wide</span>
            )}
          </div>
          <Input
            id={`term-resumption-${term.id}`}
            type="date"
            min={minResumptionDate}
            value={nextTermBegins}
            disabled={isSavingDates || isResumptionLocked}
            onChange={(e) => setNextTermBegins(e.target.value)}
            className="h-8 text-xs bg-background disabled:opacity-75"
          />
          <p className="text-[10px] text-muted-foreground">
            Prints on all report cards across the whole school.
          </p>
        </div>

        {hasInvalidResumptionOrder && (
          <p className="text-[10px] font-medium text-red-600 dark:text-red-400">
            Next term resumption date cannot be earlier than the term end date.
          </p>
        )}

        {/* Computed Mon–Sat school days summary */}
        <div className="rounded-md bg-muted/50 border border-border/60 px-2 py-1.5 text-[11px] flex items-center justify-between gap-2">
          <span className="text-muted-foreground font-medium">School Days (Mon–Sat)</span>
          {totalSchoolDays !== null ? (
            <span className="font-bold text-foreground font-mono">{totalSchoolDays} days</span>
          ) : (
            <span className="font-semibold text-amber-700 dark:text-amber-400">
              Pending{isThisTermActive && elapsedDays > 0 ? ` (${elapsedDays} elapsed)` : ""}
            </span>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="space-y-1.5 pt-1 border-t border-border/40">
        <Button
          type="button"
          size="sm"
          variant={isDirty ? "default" : "outline"}
          disabled={
            isSavingDates ||
            !isDirty ||
            hasInvalidOrder ||
            hasInvalidResumptionOrder ||
            !isValidIsoDate(startsOn)
          }
          onClick={handleSaveDates}
          className={`h-7 text-[11px] font-semibold w-full cursor-pointer ${
            isDirty ? "bg-blue-600 hover:bg-blue-700 text-white" : ""
          }`}
        >
          {isSavingDates ? (
            <>
              <Loader2 className="mr-1 h-3 w-3 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save className="mr-1 h-3 w-3" />
              {isDirty ? "Save Dates" : "Dates Saved"}
            </>
          )}
        </Button>

        <Button
          type="button"
          size="sm"
          variant={isThisTermActive ? "secondary" : "outline"}
          disabled={isThisTermActive}
          onClick={onRequestSwitch}
          className={`h-7 text-[10px] font-semibold w-full cursor-pointer ${
            isThisTermActive
              ? "text-emerald-700 dark:text-emerald-300 font-bold"
              : "hover:bg-blue-600 hover:text-white"
          }`}
        >
          {isThisTermActive ? "Active Term" : "Switch To Term"}
        </Button>
      </div>
    </div>
  );
}

export function SessionManager({
  sessions,
  currentSession,
  currentTerm,
  todayDate,
}: SessionManagerProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [pendingTermSwitch, setPendingTermSwitch] = React.useState<{
    sessionId: string;
    termId: string;
    termName: string;
    sessionLabel: string;
  } | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SessionInput>({
    resolver: zodResolver(sessionSchema),
    defaultValues: {
      label: "2026/2027",
      makeCurrent: true,
      activeTerm: "first",
    },
  });

  const onSubmit = async (data: SessionInput) => {
    setIsSubmitting(true);
    try {
      const res = await createSessionAction(data);
      if (res.error) {
        toast.error(res.error, { duration: 8000 });
      } else {
        toast.success(`Academic Session "${data.label}" created.`);
        reset();
        router.refresh();
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to create session", {
        duration: 8000,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmActivateTerm = async () => {
    if (!pendingTermSwitch) return;

    const { sessionId, termId, termName, sessionLabel } = pendingTermSwitch;
    const res = await setActiveSessionAndTermAction(sessionId, termId);
    if (res.error) {
      return { error: res.error };
    }

    toast.success(`Active session switched to ${sessionLabel} (${termName.toUpperCase()} TERM).`);
    setPendingTermSwitch(null);
    router.refresh();
  };

  const activeTermTotalDays =
    currentTerm && currentTerm.ends_on
      ? countSchoolDays(currentTerm.starts_on, currentTerm.ends_on)
      : null;

  const activeTermElapsedDays = currentTerm
    ? countSchoolDays(
        currentTerm.starts_on,
        currentTerm.ends_on && currentTerm.ends_on < todayDate
          ? currentTerm.ends_on
          : todayDate
      )
    : 0;

  return (
    <div className="space-y-6">
      {/* Active Session Overview Banner */}
      <Card className="border-blue-500/30 bg-gradient-to-r from-blue-900/10 via-indigo-900/10 to-transparent">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-blue-600" />
              <CardTitle className="text-base font-bold">Active Academic Context</CardTitle>
            </div>
            {currentSession && (
              <Badge className="bg-emerald-600 text-white font-bold text-xs flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Operational</span>
              </Badge>
            )}
          </div>
          <CardDescription className="text-xs">
            The active academic session, term, and Mon–Sat school calendar govern attendance registers, grading, and report cards.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {currentSession ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-3 rounded-lg bg-background border border-border space-y-1">
                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  Current Session
                </span>
                <p className="text-lg font-extrabold text-blue-600">{currentSession.label}</p>
              </div>
              <div className="p-3 rounded-lg bg-background border border-border space-y-1">
                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  Active Term
                </span>
                <p className="text-lg font-extrabold text-emerald-600 capitalize">
                  {currentTerm ? `${currentTerm.name} Term` : "No term selected"}
                </p>
                {currentTerm && (
                  <p className="text-[11px] text-muted-foreground">
                    {formatShortDate(currentTerm.starts_on)} →{" "}
                    {currentTerm.ends_on ? (
                      formatShortDate(currentTerm.ends_on)
                    ) : (
                      <span className="font-semibold text-amber-700 dark:text-amber-400">
                        End Date Pending
                      </span>
                    )}
                  </p>
                )}
              </div>
              <div className="p-3 rounded-lg bg-background border border-border space-y-1">
                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  Term School Days (Mon–Sat)
                </span>
                {activeTermTotalDays !== null ? (
                  <>
                    <p className="text-lg font-extrabold text-foreground font-mono">
                      {activeTermTotalDays} Days
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {activeTermElapsedDays} school days elapsed so far
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-lg font-extrabold text-amber-600 dark:text-amber-400">
                      Pending
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {activeTermElapsedDays} school days elapsed • set end date below
                    </p>
                  </>
                )}
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl border border-dashed border-amber-500/40 bg-amber-500/5 text-amber-700 dark:text-amber-400 text-xs">
              No active session has been configured yet. Create a session below (e.g. 2026/2027) to activate class management and grading.
            </div>
          )}
        </CardContent>
      </Card>

      {/* Grid: Create Session + Sessions List */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Create Session Form */}
        <Card className="border-border/70 h-fit">
          <CardHeader>
            <CardTitle className="text-sm font-bold flex items-center gap-2">
              <Plus className="h-4 w-4 text-blue-600" />
              <span>Create New Academic Session</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Automatically creates First, Second, and Third terms. Each term&apos;s start date defaults to today and end date remains pending until set.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="session-label" className="text-xs font-semibold">
                  Session Label (YYYY/YYYY)
                </Label>
                <Input
                  id="session-label"
                  placeholder="e.g. 2026/2027"
                  className="h-9 text-xs"
                  disabled={isSubmitting}
                  {...register("label")}
                />
                {errors.label && (
                  <p className="text-xs text-red-500 font-medium">{errors.label.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="active-term" className="text-xs font-semibold">
                  Initial Active Term
                </Label>
                <select
                  id="active-term"
                  className="w-full h-9 rounded-lg border border-input bg-background px-3 text-xs"
                  disabled={isSubmitting}
                  {...register("activeTerm")}
                >
                  <option value="first">First Term</option>
                  <option value="second">Second Term</option>
                  <option value="third">Third Term</option>
                </select>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="make-current"
                  className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  {...register("makeCurrent")}
                />
                <Label htmlFor="make-current" className="text-xs text-muted-foreground font-normal">
                  Make current operational session immediately
                </Label>
              </div>

              <Button
                type="submit"
                disabled={isSubmitting}
                className="w-full h-9 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    Creating Session...
                  </>
                ) : (
                  "Create Academic Session"
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Existing Sessions List */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold tracking-tight">Registered Sessions & Terms</h3>
            <span className="text-xs text-muted-foreground">{sessions.length} recorded</span>
          </div>

          {sessions.length === 0 ? (
            <div className="p-8 text-center rounded-xl border border-dashed border-border bg-card/50">
              <p className="text-xs text-muted-foreground">
                No academic sessions exist yet. Use the form on the left to initialize the 2026/2027 academic session.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {sessions.map((session) => (
                <Card
                  key={session.id}
                  className={`border transition-all ${
                    session.is_current ? "border-blue-500/60 shadow-xs" : "border-border/70"
                  }`}
                >
                  <CardHeader className="py-3 px-4 flex flex-row items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="font-bold text-sm text-foreground">{session.label}</span>
                      {session.is_current && (
                        <Badge className="bg-blue-600 text-white text-[10px] py-0 px-2">
                          Active Session
                        </Badge>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="py-3 px-4 border-t border-border/40">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {session.terms.map((term) => {
                        const isThisTermActive = session.is_current && term.is_current;

                        return (
                          <TermCard
                            key={`${term.id}:${term.starts_on}:${term.ends_on ?? ""}`}
                            sessionId={session.id}
                            sessionLabel={session.label}
                            term={term}
                            isThisTermActive={isThisTermActive}
                            todayDate={todayDate}
                            onRequestSwitch={() =>
                              setPendingTermSwitch({
                                sessionId: session.id,
                                termId: term.id,
                                termName: term.name,
                                sessionLabel: session.label,
                              })
                            }
                            onDatesSaved={() => router.refresh()}
                          />
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(pendingTermSwitch)}
        onOpenChange={(open) => {
          if (!open) setPendingTermSwitch(null);
        }}
        title={
          pendingTermSwitch
            ? `Switch school to ${pendingTermSwitch.sessionLabel} (${pendingTermSwitch.termName.toUpperCase()} TERM)?`
            : "Switch active session/term?"
        }
        description="Switching the active session and term moves the entire school — all teachers, the mobile app, and parents — to the selected term immediately."
        details={
          pendingTermSwitch
            ? [
                {
                  label: "Current Active Term",
                  value: currentSession
                    ? `${currentSession.label} • ${currentTerm ? `${currentTerm.name} Term` : "None"}`
                    : "None",
                },
                { label: "New Session", value: pendingTermSwitch.sessionLabel },
                { label: "New Active Term", value: `${pendingTermSwitch.termName.toUpperCase()} TERM` },
              ]
            : undefined
        }
        confirmLabel="Switch Active Term"
        onConfirm={handleConfirmActivateTerm}
      />
    </div>
  );
}
