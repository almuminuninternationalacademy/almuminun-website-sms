"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { sessionSchema, type SessionInput } from "@/lib/admin/schema";
import { createSessionAction, setActiveSessionAndTermAction } from "@/lib/admin/actions";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Calendar, CheckCircle2, Plus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";

interface SessionWithTerms {
  id: string;
  label: string;
  is_current: boolean;
  terms: Array<{
    id: string;
    name: "first" | "second" | "third";
    is_current: boolean;
  }>;
}

interface SessionManagerProps {
  sessions: SessionWithTerms[];
  currentSession: SessionWithTerms | null;
  currentTermName: string | null;
}

export function SessionManager({
  sessions,
  currentSession,
  currentTermName,
}: SessionManagerProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);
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
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await createSessionAction(data);
      if (res.error) {
        setErrorMsg(res.error);
        toast.error(res.error);
      } else {
        const msg = `Academic Session "${data.label}" successfully created!`;
        setSuccessMsg(msg);
        toast.success(msg);
        reset();
        router.refresh();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to create session";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmActivateTerm = async () => {
    if (!pendingTermSwitch) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    const { sessionId, termId, termName, sessionLabel } = pendingTermSwitch;
    const res = await setActiveSessionAndTermAction(sessionId, termId);
    if (res.error) {
      return { error: res.error };
    }

    const msg = `Active session switched to ${sessionLabel} (${termName.toUpperCase()} TERM).`;
    setSuccessMsg(msg);
    toast.success(msg);
    setPendingTermSwitch(null);
    router.refresh();
  };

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
            The active academic session and term govern class enrollments, teacher assignments, and grading terms.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {currentSession ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                  {currentTermName ? `${currentTermName} Term` : "No term selected"}
                </p>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl border border-dashed border-amber-500/40 bg-amber-500/5 text-amber-700 dark:text-amber-400 text-xs">
              ⚠️ No active session has been configured yet. Create a session below (e.g. 2026/2027) to activate class management and grading.
            </div>
          )}
        </CardContent>
      </Card>

      {/* Messages */}
      {errorMsg && (
        <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-xs font-medium">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-medium">
          {successMsg}
        </div>
      )}

      {/* Grid: Create Session + Sessions List */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Create Session Form */}
        <Card className="border-border/70">
          <CardHeader>
            <CardTitle className="text-sm font-bold flex items-center gap-2">
              <Plus className="h-4 w-4 text-blue-600" />
              <span>Create New Academic Session</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Automatically creates First, Second, and Third terms.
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

        {/* Existing Sessions Table / List */}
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
                  <CardContent className="py-2 px-4 border-t border-border/40">
                    <div className="grid grid-cols-3 gap-2">
                      {session.terms.map((term) => {
                        const isThisTermActive = session.is_current && term.is_current;

                        return (
                          <div
                            key={term.id}
                            className={`p-2.5 rounded-lg border flex flex-col justify-between gap-2 ${
                              isThisTermActive
                                ? "border-emerald-500/60 bg-emerald-500/5"
                                : "border-border bg-card"
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-semibold capitalize">
                                {term.name} Term
                              </span>
                              {isThisTermActive && (
                                <span className="h-2 w-2 rounded-full bg-emerald-600 animate-pulse" />
                              )}
                            </div>

                            <Button
                              size="sm"
                              variant={isThisTermActive ? "secondary" : "outline"}
                              disabled={isThisTermActive}
                              onClick={() =>
                                setPendingTermSwitch({
                                  sessionId: session.id,
                                  termId: term.id,
                                  termName: term.name,
                                  sessionLabel: session.label,
                                })
                              }
                              className={`h-7 text-[10px] font-semibold w-full cursor-pointer ${
                                isThisTermActive
                                  ? "text-emerald-700 dark:text-emerald-300 font-bold"
                                  : "hover:bg-blue-600 hover:text-white"
                              }`}
                            >
                              {isThisTermActive ? "Active Term" : "Switch To Term"}
                            </Button>
                          </div>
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
                    ? `${currentSession.label} • ${currentTermName ? `${currentTermName} Term` : "None"}`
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
