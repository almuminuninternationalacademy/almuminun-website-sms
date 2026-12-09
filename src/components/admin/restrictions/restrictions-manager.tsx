"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import {
  LiftRestrictionDialog,
  type RestrictionTermOption,
} from "./student-restriction-dialogs";
import {
  MAX_RESTRICTION_REASON_LENGTH,
  formatTermDisplayName,
  getRestrictionReasonTemplates,
} from "@/lib/restrictions/schema";
import { bulkRestrictStudentsAction } from "@/lib/restrictions/actions";
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Search,
  ShieldBan,
  Sparkles,
  Users,
} from "lucide-react";

export interface RestrictionClassOption {
  id: string;
  name: string;
  academicSection: string;
}

export interface RestrictionStudentOption {
  id: string;
  fullName: string;
  admissionNumber: string;
  classId: string | null;
  className: string;
}

export interface RestrictionRecordItem {
  id: string;
  studentId: string;
  studentName: string;
  admissionNumber: string;
  classId: string | null;
  className: string;
  termId: string;
  termLabel: string;
  reason: string;
  status: "active" | "lifted";
  source: string;
  restrictedByName: string;
  restrictedAt: string;
  liftedByName: string | null;
  liftedAt: string | null;
  liftNote: string | null;
}

interface RestrictionsManagerProps {
  canManage: boolean;
  adminJobTitle: string | null;
  sectionScope: string | null;
  migrationPending: boolean;
  terms: RestrictionTermOption[];
  classes: RestrictionClassOption[];
  students: RestrictionStudentOption[];
  restrictions: RestrictionRecordItem[];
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

export function RestrictionsManager({
  canManage,
  adminJobTitle,
  sectionScope,
  migrationPending,
  terms,
  classes,
  students,
  restrictions,
}: RestrictionsManagerProps) {
  const router = useRouter();
  const currentTerm = terms.find((t) => t.isCurrent) ?? terms[0];

  // Log filters
  const [search, setSearch] = React.useState("");
  const [filterClassId, setFilterClassId] = React.useState<string>("all");
  const [filterTermId, setFilterTermId] = React.useState<string>(currentTerm?.id ?? "all");
  const [filterStatus, setFilterStatus] = React.useState<"active" | "lifted" | "all">("active");
  const [liftTarget, setLiftTarget] = React.useState<RestrictionRecordItem | null>(null);

  // Bulk restrict state
  const [bulkClassId, setBulkClassId] = React.useState<string>(classes[0]?.id ?? "");
  const [bulkTermId, setBulkTermId] = React.useState<string>(currentTerm?.id ?? "");
  const [bulkSearch, setBulkSearch] = React.useState("");
  const [selectedStudentIds, setSelectedStudentIds] = React.useState<Set<string>>(new Set());
  const [bulkReason, setBulkReason] = React.useState("");
  const [isConfirmOpen, setIsConfirmOpen] = React.useState(false);

  const activeCount = React.useMemo(
    () => restrictions.filter((r) => r.status === "active").length,
    [restrictions]
  );
  const liftedCount = React.useMemo(
    () => restrictions.filter((r) => r.status === "lifted").length,
    [restrictions]
  );

  // Filtered log records
  const filteredRestrictions = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return restrictions.filter((r) => {
      if (filterStatus !== "all" && r.status !== filterStatus) return false;
      if (filterTermId !== "all" && r.termId !== filterTermId) return false;
      if (filterClassId !== "all" && r.classId !== filterClassId) return false;
      if (q) {
        return (
          r.studentName.toLowerCase().includes(q) ||
          r.admissionNumber.toLowerCase().includes(q) ||
          r.reason.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [restrictions, filterStatus, filterTermId, filterClassId, search]);

  // Active restriction lookup for bulk tab (studentId -> true for bulkTermId)
  const activeRestrictedInBulkTerm = React.useMemo(() => {
    const set = new Set<string>();
    for (const r of restrictions) {
      if (r.status === "active" && r.termId === bulkTermId) {
        set.add(r.studentId);
      }
    }
    return set;
  }, [restrictions, bulkTermId]);

  const classStudents = React.useMemo(() => {
    const q = bulkSearch.trim().toLowerCase();
    return students.filter((s) => {
      if (s.classId !== bulkClassId) return false;
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.admissionNumber.toLowerCase().includes(q)
      );
    });
  }, [students, bulkClassId, bulkSearch]);

  const eligibleClassStudents = React.useMemo(
    () => classStudents.filter((s) => !activeRestrictedInBulkTerm.has(s.id)),
    [classStudents, activeRestrictedInBulkTerm]
  );

  const selectedStudentsList = React.useMemo(
    () => students.filter((s) => selectedStudentIds.has(s.id)),
    [students, selectedStudentIds]
  );

  const bulkTerm = terms.find((t) => t.id === bulkTermId);
  const bulkTermLabel = bulkTerm
    ? formatTermDisplayName(bulkTerm.name, bulkTerm.sessionLabel)
    : "Selected Term";
  const bulkClassName = classes.find((c) => c.id === bulkClassId)?.name ?? "Class";
  const bulkTemplates = getRestrictionReasonTemplates(bulkTermLabel);

  const toggleStudent = (studentId: string) => {
    setSelectedStudentIds((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) next.delete(studentId);
      else next.add(studentId);
      return next;
    });
  };

  const handleSelectAllEligible = () => {
    setSelectedStudentIds(new Set(eligibleClassStudents.map((s) => s.id)));
  };

  const handleClearSelection = () => {
    setSelectedStudentIds(new Set());
  };

  const handleConfirmBulkRestrict = async () => {
    const res = await bulkRestrictStudentsAction({
      studentIds: Array.from(selectedStudentIds),
      termId: bulkTermId,
      reason: bulkReason.trim(),
    });
    if (!res.success) {
      return { error: res.error ?? "Bulk restriction failed." };
    }
    const restricted = res.data?.restrictedCount ?? 0;
    const skipped = res.data?.skippedCount ?? 0;
    toast.success(
      `Restricted ${bulkTermLabel} results for ${restricted} student${restricted === 1 ? "" : "s"}${
        skipped > 0 ? ` (${skipped} already restricted)` : ""
      }.`
    );
    setSelectedStudentIds(new Set());
    setBulkReason("");
    setIsConfirmOpen(false);
    router.refresh();
  };

  return (
    <div className="space-y-6">
      {migrationPending && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
          <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Database Migration Pending</p>
            <p className="mt-0.5">
              Apply migration <code className="font-mono">022_result_access_restrictions.sql</code> to enable result access restrictions.
            </p>
          </div>
        </div>
      )}

      {!canManage && (
        <div className="rounded-xl border border-blue-500/25 bg-blue-500/5 p-3.5 text-xs text-blue-900 dark:text-blue-200 flex items-start gap-2.5">
          <Eye className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">
              Read-Only Access ({adminJobTitle || "Administrator"}
              {sectionScope ? ` • ${sectionScope.toUpperCase()} Section` : ""})
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Only the Director and Administration Officer can create or lift result access restrictions.
            </p>
          </div>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card className="border-border/70">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold text-muted-foreground uppercase">
                Active Restrictions
              </p>
              <p className="text-2xl font-black text-red-600 mt-0.5">{activeCount}</p>
            </div>
            <div className="h-9 w-9 rounded-xl bg-red-500/10 text-red-600 flex items-center justify-center">
              <ShieldBan className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/70">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold text-muted-foreground uppercase">
                Lifted (History)
              </p>
              <p className="text-2xl font-black text-emerald-600 mt-0.5">{liftedCount}</p>
            </div>
            <div className="h-9 w-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/70">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold text-muted-foreground uppercase">
                Total Audit Records
              </p>
              <p className="text-2xl font-black text-foreground mt-0.5">{restrictions.length}</p>
            </div>
            <div className="h-9 w-9 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center">
              <Users className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="log" className="space-y-4">
        <TabsList>
          <TabsTrigger value="log" className="text-xs cursor-pointer">
            Restrictions Log ({filteredRestrictions.length})
          </TabsTrigger>
          {canManage && (
            <TabsTrigger value="bulk" className="text-xs cursor-pointer">
              Bulk Restrict by Class
            </TabsTrigger>
          )}
        </TabsList>

        {/* Tab 1: Restrictions Log */}
        <TabsContent value="log" className="space-y-4">
          <Card className="border-border/70">
            <CardContent className="p-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="relative">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search student, admission no, reason..."
                    className="pl-9 h-9 text-xs"
                  />
                </div>

                <select
                  value={filterTermId}
                  onChange={(e) => setFilterTermId(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-3 text-xs font-medium"
                >
                  <option value="all">All Terms</option>
                  {terms.map((t) => (
                    <option key={t.id} value={t.id}>
                      {formatTermDisplayName(t.name, t.sessionLabel)}
                      {t.isCurrent ? " (Current)" : ""}
                    </option>
                  ))}
                </select>

                <select
                  value={filterClassId}
                  onChange={(e) => setFilterClassId(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-3 text-xs font-medium"
                >
                  <option value="all">All Classes</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>

                <select
                  value={filterStatus}
                  onChange={(e) =>
                    setFilterStatus(e.target.value as "active" | "lifted" | "all")
                  }
                  className="h-9 rounded-md border border-input bg-background px-3 text-xs font-medium"
                >
                  <option value="active">Active Only</option>
                  <option value="lifted">Lifted Only</option>
                  <option value="all">All Statuses</option>
                </select>
              </div>
            </CardContent>
          </Card>

          {filteredRestrictions.length === 0 ? (
            <Card className="border-dashed border-border/80">
              <CardContent className="p-10 text-center space-y-2">
                <ShieldBan className="h-8 w-8 text-muted-foreground/40 mx-auto" />
                <p className="text-xs text-muted-foreground">
                  No result access restrictions match the current filters.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border/70 bg-card shadow-xs">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-border/70 bg-muted/40">
                    <th className="py-2.5 px-3 font-semibold text-muted-foreground">Student</th>
                    <th className="py-2.5 px-3 font-semibold text-muted-foreground">Class / Term</th>
                    <th className="py-2.5 px-3 font-semibold text-muted-foreground">Status</th>
                    <th className="py-2.5 px-3 font-semibold text-muted-foreground min-w-[220px]">
                      Reason (Shown to Parent)
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-muted-foreground">Restricted By</th>
                    <th className="py-2.5 px-3 font-semibold text-muted-foreground">Lift History</th>
                    {canManage && (
                      <th className="py-2.5 px-3 font-semibold text-muted-foreground text-right">
                        Action
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {filteredRestrictions.map((r) => (
                    <tr key={r.id} className="hover:bg-muted/20 transition-colors align-top">
                      <td className="py-3 px-3">
                        <div className="font-semibold text-foreground">{r.studentName}</div>
                        <div className="font-mono text-[11px] text-blue-700 dark:text-blue-300">
                          {r.admissionNumber}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-medium text-foreground">{r.className}</div>
                        <div className="text-[11px] text-muted-foreground">{r.termLabel}</div>
                      </td>
                      <td className="py-3 px-3">
                        {r.status === "active" ? (
                          <Badge className="bg-red-600/10 text-red-700 dark:text-red-300 border-red-500/30 text-[10px] font-bold">
                            Active
                          </Badge>
                        ) : (
                          <Badge className="bg-emerald-600/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 text-[10px] font-bold">
                            Lifted
                          </Badge>
                        )}
                      </td>
                      <td className="py-3 px-3 text-foreground leading-relaxed">{r.reason}</td>
                      <td className="py-3 px-3">
                        <div className="font-medium text-foreground">{r.restrictedByName}</div>
                        <div className="text-[10.5px] text-muted-foreground">
                          {formatDateTime(r.restrictedAt)}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        {r.status === "lifted" ? (
                          <div className="space-y-0.5">
                            <div className="font-medium text-emerald-700 dark:text-emerald-400">
                              {r.liftedByName ?? "Administrator"}
                            </div>
                            {r.liftedAt && (
                              <div className="text-[10.5px] text-muted-foreground">
                                {formatDateTime(r.liftedAt)}
                              </div>
                            )}
                            {r.liftNote && (
                              <div className="text-[11px] italic text-muted-foreground pt-0.5">
                                &ldquo;{r.liftNote}&rdquo;
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      {canManage && (
                        <td className="py-3 px-3 text-right">
                          {r.status === "active" ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => setLiftTarget(r)}
                              className="h-7 px-2.5 text-[11px] text-emerald-700 border-emerald-300 hover:bg-emerald-50 cursor-pointer"
                            >
                              <CheckCircle2 className="h-3 w-3 mr-1" />
                              Lift
                            </Button>
                          ) : (
                            <span className="text-[10.5px] text-muted-foreground">Closed</span>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>

        {/* Tab 2: Bulk Restrict by Class */}
        {canManage && (
          <TabsContent value="bulk" className="space-y-4">
            <Card className="border-border/70">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-bold">
                  Bulk Restrict Results by Class &amp; Term
                </CardTitle>
                <CardDescription className="text-xs">
                  Select a class and term, check the students to restrict, enter a shared reason, and review before confirming.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                {/* Class & Term Selectors */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold block">Class</label>
                    <select
                      value={bulkClassId}
                      onChange={(e) => {
                        setBulkClassId(e.target.value);
                        setSelectedStudentIds(new Set());
                      }}
                      className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs font-medium"
                    >
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.academicSection.toUpperCase()})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold block">Term</label>
                    <select
                      value={bulkTermId}
                      onChange={(e) => {
                        setBulkTermId(e.target.value);
                        setSelectedStudentIds(new Set());
                      }}
                      className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs font-medium"
                    >
                      {terms.map((t) => (
                        <option key={t.id} value={t.id}>
                          {formatTermDisplayName(t.name, t.sessionLabel)}
                          {t.isCurrent ? " — Current Term" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Student Checklist */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="relative w-full sm:w-72">
                      <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        value={bulkSearch}
                        onChange={(e) => setBulkSearch(e.target.value)}
                        placeholder="Filter students in class..."
                        className="pl-9 h-9 text-xs"
                      />
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-muted-foreground font-medium">
                        {selectedStudentIds.size} selected
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={handleSelectAllEligible}
                        disabled={eligibleClassStudents.length === 0}
                        className="h-7 text-[11px] cursor-pointer"
                      >
                        Select All ({eligibleClassStudents.length})
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={handleClearSelection}
                        disabled={selectedStudentIds.size === 0}
                        className="h-7 text-[11px] cursor-pointer"
                      >
                        Clear
                      </Button>
                    </div>
                  </div>

                  {classStudents.length === 0 ? (
                    <div className="p-6 text-center text-xs text-muted-foreground rounded-lg border border-dashed border-border">
                      No students found in {bulkClassName}.
                    </div>
                  ) : (
                    <div className="max-h-72 overflow-y-auto rounded-lg border border-border/70 divide-y divide-border/50">
                      {classStudents.map((s) => {
                        const already = activeRestrictedInBulkTerm.has(s.id);
                        const checked = selectedStudentIds.has(s.id);
                        return (
                          <label
                            key={s.id}
                            className={`flex items-center justify-between gap-3 px-3 py-2.5 text-xs ${
                              already
                                ? "bg-muted/40 text-muted-foreground cursor-not-allowed"
                                : "hover:bg-muted/20 cursor-pointer"
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <input
                                type="checkbox"
                                disabled={already}
                                checked={checked}
                                onChange={() => toggleStudent(s.id)}
                                className="h-4 w-4 rounded border-border accent-red-600"
                              />
                              <span className="font-semibold text-foreground truncate">
                                {s.fullName}
                              </span>
                              <span className="font-mono text-[11px] text-muted-foreground">
                                {s.admissionNumber}
                              </span>
                            </div>
                            {already && (
                              <Badge
                                variant="outline"
                                className="text-[10px] bg-red-500/10 text-red-700 border-red-500/30 shrink-0"
                              >
                                Already restricted
                              </Badge>
                            )}
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Shared Reason & Templates */}
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
                    <Sparkles className="h-3 w-3 text-amber-500" />
                    <span>Quick-fill templates (editable)</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {bulkTemplates.map((tpl, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setBulkReason(tpl)}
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

                  <div className="flex items-center justify-between pt-1">
                    <label className="text-xs font-semibold">
                      Shared Reason (shown to parents) <span className="text-red-500">*</span>
                    </label>
                    <span className="text-[10px] font-mono text-muted-foreground">
                      {bulkReason.length}/{MAX_RESTRICTION_REASON_LENGTH}
                    </span>
                  </div>
                  <textarea
                    value={bulkReason}
                    onChange={(e) => setBulkReason(e.target.value)}
                    maxLength={MAX_RESTRICTION_REASON_LENGTH}
                    rows={3}
                    placeholder={`e.g. Outstanding school fees for ${bulkTermLabel}. Please contact the school office.`}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-blue-500/30 resize-none"
                  />
                  <div className="flex items-start gap-1.5 rounded-lg bg-amber-500/10 border border-amber-500/25 px-2.5 py-1.5 text-[11px] text-amber-900 dark:text-amber-200">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>Privacy note:</strong> Do not include fee amounts or balances in the reason.
                    </span>
                  </div>
                </div>

                <div className="flex justify-end pt-2 border-t border-border/60">
                  <Button
                    type="button"
                    disabled={
                      selectedStudentIds.size === 0 ||
                      bulkReason.trim().length < 5 ||
                      migrationPending
                    }
                    onClick={() => setIsConfirmOpen(true)}
                    className="bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    <ShieldBan className="h-3.5 w-3.5 mr-1.5" />
                    Review &amp; Restrict {selectedStudentIds.size} Student
                    {selectedStudentIds.size === 1 ? "" : "s"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>

      {/* Lift Dialog */}
      <LiftRestrictionDialog
        restriction={
          liftTarget
            ? {
                id: liftTarget.id,
                studentName: liftTarget.studentName,
                admissionNumber: liftTarget.admissionNumber,
                termLabel: liftTarget.termLabel,
                reason: liftTarget.reason,
              }
            : null
        }
        onClose={() => setLiftTarget(null)}
      />

      {/* Bulk Restrict Confirmation Dialog */}
      <ConfirmDialog
        open={isConfirmOpen}
        onOpenChange={setIsConfirmOpen}
        title={`Restrict ${bulkTermLabel} results for ${selectedStudentsList.length} student${
          selectedStudentsList.length === 1 ? "" : "s"
        }?`}
        description="Parents of the listed students will immediately see the restriction notice instead of results or PDF downloads for this term. Attendance and other terms remain unaffected."
        details={[
          { label: "Class", value: bulkClassName },
          { label: "Term", value: bulkTermLabel },
          { label: "Reason", value: bulkReason.trim() },
          {
            label: `Students (${selectedStudentsList.length})`,
            value:
              selectedStudentsList.length <= 8
                ? selectedStudentsList
                    .map((s) => `${s.fullName} (${s.admissionNumber})`)
                    .join(", ")
                : `${selectedStudentsList
                    .slice(0, 8)
                    .map((s) => `${s.fullName} (${s.admissionNumber})`)
                    .join(", ")} + ${selectedStudentsList.length - 8} more`,
          },
        ]}
        confirmLabel={`Restrict ${selectedStudentsList.length} Student${
          selectedStudentsList.length === 1 ? "" : "s"
        }`}
        variant="destructive"
        onConfirm={handleConfirmBulkRestrict}
      />
    </div>
  );
}
