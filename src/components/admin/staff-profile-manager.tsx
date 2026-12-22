"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { Database } from "@/lib/supabase/database.types";
import type {
  ProfileSubjectAssignmentItem,
  StaffProfileData,
} from "@/lib/portal/profile.server";
import {
  formatAcademicSection,
  formatProfileDate,
  formatSubjectAssignmentStatus,
  type SubjectAssignmentStatus,
} from "@/lib/portal/profile";
import { canAdminAccessAcademicSection } from "@/lib/parents/schema";
import {
  assignFormMasterAction,
  assignSubjectTeacherAction,
  removeFormMasterAction,
  removeSubjectTeacherAction,
} from "@/lib/admin/actions";
import { reopenSubjectAssignmentAction } from "@/lib/teacher/actions";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  Layers,
  Loader2,
  Plus,
  RotateCcw,
  School,
  Search,
  Trash2,
  Users,
} from "lucide-react";

type AdminSectionScope = Database["public"]["Enums"]["admin_section_scope"];
type AcademicSection = Database["public"]["Enums"]["academic_section"];

export interface AssignableClassOption {
  id: string;
  name: string;
  academic_section: AcademicSection;
}

export interface AssignableSectionSubjectOption {
  id: string;
  code: string;
  academic_section: AcademicSection;
  subject_name: string;
}

interface StaffProfileManagerProps {
  data: StaffProfileData;
  adminScope: AdminSectionScope | null;
  assignableClasses: AssignableClassOption[];
  assignableSectionSubjects: AssignableSectionSubjectOption[];
}

function getStatusBadgeClass(status: SubjectAssignmentStatus): string {
  switch (status) {
    case "published":
      return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30";
    case "submitted":
      return "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30";
    case "draft":
      return "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30";
    case "not_started":
      return "bg-slate-500/10 text-slate-600 dark:text-slate-300 border-slate-500/25";
  }
}

export function StaffProfileManager({
  data,
  adminScope,
  assignableClasses,
  assignableSectionSubjects,
}: StaffProfileManagerProps) {
  const router = useRouter();
  const selectedTermId = data.selectedTerm?.id ?? "";

  // Subject table filters
  const [sectionFilter, setSectionFilter] = React.useState<string>("all");
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [searchQuery, setSearchQuery] = React.useState<string>("");

  // Inline quick-assign state (pre-selected to this staff member)
  const [fmClassId, setFmClassId] = React.useState<string>("");
  const [isAssigningFM, setIsAssigningFM] = React.useState(false);

  const [stClassId, setStClassId] = React.useState<string>("");
  const [stSectionSubjectId, setStSectionSubjectId] = React.useState<string>("");
  const [isAssigningST, setIsAssigningST] = React.useState(false);

  // Per-row mutation spinners (non-terminal actions: spinner + toast, no dialog)
  const [removingFmId, setRemovingFmId] = React.useState<string | null>(null);
  const [removingStId, setRemovingStId] = React.useState<string | null>(null);
  const [reopeningStId, setReopeningStId] = React.useState<string | null>(null);
  const [fmRemoveCandidate, setFmRemoveCandidate] = React.useState<{ id: string; className: string } | null>(null);
  const [stRemoveCandidate, setStRemoveCandidate] = React.useState<{ id: string; label: string } | null>(null);
  const [stReopenCandidate, setStReopenCandidate] = React.useState<{ id: string; label: string } | null>(null);

  // Filter classes & subjects strictly to admin's editable section scope
  const scopedClasses = React.useMemo(
    () =>
      assignableClasses.filter((c) =>
        canAdminAccessAcademicSection(adminScope, c.academic_section)
      ),
    [assignableClasses, adminScope]
  );

  const selectedStClass = React.useMemo(
    () => scopedClasses.find((c) => c.id === stClassId) ?? null,
    [scopedClasses, stClassId]
  );

  const matchingSectionSubjects = React.useMemo(() => {
    const scoped = assignableSectionSubjects.filter((ss) =>
      canAdminAccessAcademicSection(adminScope, ss.academic_section)
    );
    if (!selectedStClass) return scoped;
    return scoped.filter(
      (ss) => ss.academic_section === selectedStClass.academic_section
    );
  }, [assignableSectionSubjects, adminScope, selectedStClass]);

  // Filter subject assignments
  const filteredSubjects = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.subjectAssignments.filter((item) => {
      if (sectionFilter !== "all" && item.academicSection !== sectionFilter) {
        return false;
      }
      if (statusFilter !== "all" && item.status !== statusFilter) {
        return false;
      }
      if (q) {
        const hay = `${item.className} ${item.subjectName} ${item.subjectCode}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data.subjectAssignments, sectionFilter, statusFilter, searchQuery]);

  // Group filtered subject assignments by class
  const groupedSubjects = React.useMemo(() => {
    const groups = new Map<
      string,
      {
        classId: string;
        className: string;
        academicSection: AcademicSection;
        items: ProfileSubjectAssignmentItem[];
      }
    >();
    for (const item of filteredSubjects) {
      const existing = groups.get(item.classId);
      if (existing) {
        existing.items.push(item);
      } else {
        groups.set(item.classId, {
          classId: item.classId,
          className: item.className,
          academicSection: item.academicSection,
          items: [item],
        });
      }
    }
    return Array.from(groups.values());
  }, [filteredSubjects]);

  const handleTermChange = (nextTermId: string) => {
    if (!nextTermId) return;
    router.push(`/portal/admin/staff/${data.profile.id}?termId=${nextTermId}`);
  };

  const handleAssignFormMaster = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTermId || !fmClassId) {
      toast.error("Please select a class to assign.");
      return;
    }
    setIsAssigningFM(true);
    try {
      const res = await assignFormMasterAction({
        teacherId: data.profile.id,
        classId: fmClassId,
        termId: selectedTermId,
      });
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success("Form Master assigned.");
        setFmClassId("");
        router.refresh();
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to assign Form Master.");
    } finally {
      setIsAssigningFM(false);
    }
  };

  const handleAssignSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTermId || !stClassId || !stSectionSubjectId) {
      toast.error("Please select both a class and a subject.");
      return;
    }
    setIsAssigningST(true);
    try {
      const res = await assignSubjectTeacherAction({
        teacherId: data.profile.id,
        classId: stClassId,
        sectionSubjectId: stSectionSubjectId,
        termId: selectedTermId,
      });
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success("Subject assignment saved.");
        setStSectionSubjectId("");
        router.refresh();
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to assign subject.");
    } finally {
      setIsAssigningST(false);
    }
  };

  const handleConfirmRemoveFormMaster = async () => {
    if (!fmRemoveCandidate) return;
    setRemovingFmId(fmRemoveCandidate.id);
    try {
      const res = await removeFormMasterAction(fmRemoveCandidate.id);
      if (res.error) {
        return { error: res.error };
      }
      toast.success(`Removed Form Master assignment for ${fmRemoveCandidate.className}.`);
      setFmRemoveCandidate(null);
      router.refresh();
    } catch (err: unknown) {
      return { error: err instanceof Error ? err.message : "Failed to remove Form Master." };
    } finally {
      setRemovingFmId(null);
    }
  };

  const handleConfirmRemoveSubject = async () => {
    if (!stRemoveCandidate) return;
    setRemovingStId(stRemoveCandidate.id);
    try {
      const res = await removeSubjectTeacherAction(stRemoveCandidate.id);
      if (res.error) {
        return { error: res.error };
      }
      toast.success(`Removed ${stRemoveCandidate.label}.`);
      setStRemoveCandidate(null);
      router.refresh();
    } catch (err: unknown) {
      return { error: err instanceof Error ? err.message : "Failed to remove subject assignment." };
    } finally {
      setRemovingStId(null);
    }
  };

  const handleConfirmReopenSubject = async () => {
    if (!stReopenCandidate) return;
    setReopeningStId(stReopenCandidate.id);
    try {
      const res = await reopenSubjectAssignmentAction({ assignmentId: stReopenCandidate.id });
      if (!res.success || res.error) {
        return { error: res.error || "Failed to reopen subject." };
      }
      toast.success(`Reopened ${stReopenCandidate.label} for editing.`);
      setStReopenCandidate(null);
      router.refresh();
    } catch (err: unknown) {
      return { error: err instanceof Error ? err.message : "Failed to reopen subject." };
    } finally {
      setReopeningStId(null);
    }
  };

  const progressPct =
    data.stats.subjectAssignmentCount > 0
      ? Math.round(
          (data.stats.submittedSubjectsCount / data.stats.subjectAssignmentCount) *
            100
        )
      : 0;

  return (
    <div className="space-y-6">
      {/* Term Selector Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-border/70 bg-card px-4 py-3 shadow-xs">
        <div className="flex items-center gap-2 text-xs">
          <Calendar className="h-4 w-4 text-[#1E3A8A]" />
          <span className="font-semibold text-foreground">Academic Term View</span>
          {data.selectedTerm && !data.selectedTerm.isCurrent && (
            <Badge
              variant="outline"
              className="text-[10px] bg-amber-500/10 text-amber-800 border-amber-500/30"
            >
              Historical Term
            </Badge>
          )}
        </div>
        {data.availableTerms.length > 0 ? (
          <div className="flex items-center gap-2">
            <Label htmlFor="staff-term-select" className="text-[11px] text-muted-foreground sr-only">
              Select Academic Term
            </Label>
            <select
              id="staff-term-select"
              value={selectedTermId}
              onChange={(e) => handleTermChange(e.target.value)}
              className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs font-semibold text-foreground"
            >
              {data.availableTerms.map((term) => (
                <option key={term.id} value={term.id}>
                  {term.displayLabel}
                  {term.isCurrent ? " (Active)" : ""}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">No academic terms configured</span>
        )}
      </div>

      {/* Summary Stats Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <Card className="border-border/70 shadow-xs">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-[11px] font-medium">Homeroom Classes</span>
              <School className="h-3.5 w-3.5 text-[#1E3A8A]" />
            </div>
            <p className="mt-1.5 text-2xl font-bold tabular-nums">
              {data.stats.homeroomCount}
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/70 shadow-xs">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-[11px] font-medium">Subject Assignments</span>
              <BookOpen className="h-3.5 w-3.5 text-[#0284C7]" />
            </div>
            <p className="mt-1.5 text-2xl font-bold tabular-nums">
              {data.stats.subjectAssignmentCount}
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/70 shadow-xs">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-[11px] font-medium">Classes Taught</span>
              <Layers className="h-3.5 w-3.5 text-indigo-600" />
            </div>
            <p className="mt-1.5 text-2xl font-bold tabular-nums">
              {data.stats.distinctClassesTaught}
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/70 shadow-xs">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-[11px] font-medium">Students Taught</span>
              <GraduationCap className="h-3.5 w-3.5 text-emerald-600" />
            </div>
            <p className="mt-1.5 text-2xl font-bold tabular-nums">
              {data.stats.totalStudentsTaught}
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/70 shadow-xs col-span-2 sm:col-span-1">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-[11px] font-medium">Score Progress</span>
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            </div>
            <p className="mt-1.5 text-sm font-bold tabular-nums">
              {data.stats.submittedSubjectsCount} of {data.stats.subjectAssignmentCount}{" "}
              <span className="text-xs font-normal text-muted-foreground">submitted</span>
            </p>
            <div className="mt-2 h-1.5 w-full rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Form Master + Quick Assign Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Form Master (Homeroom) */}
        <Card className="lg:col-span-7 border-border/70 shadow-xs">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-bold flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <School className="h-4 w-4 text-[#1E3A8A]" />
                <span>Form Master (Homeroom)</span>
              </span>
              <Badge variant="secondary" className="text-[10px] font-bold">
                {data.formMasterClasses.length}
              </Badge>
            </CardTitle>
            <CardDescription className="text-xs">
              Homeroom classes assigned to {data.profile.fullName} for{" "}
              {data.selectedTerm?.displayLabel ?? "the active term"}.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!data.selectedTerm ? (
              <div className="rounded-lg border border-dashed border-border/80 bg-muted/30 p-6 text-center text-xs text-muted-foreground">
                No active academic term configured. Form Master assignments will appear once a term is active.
              </div>
            ) : data.formMasterClasses.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border/80 bg-muted/30 p-6 text-center text-xs text-muted-foreground">
                Not assigned as a Form Master for {data.selectedTerm.displayLabel}.
              </div>
            ) : (
              <div className="space-y-2.5">
                {data.formMasterClasses.map((item) => {
                  const canManage = canAdminAccessAcademicSection(
                    adminScope,
                    item.academicSection
                  );
                  const isRemoving = removingFmId === item.id;
                  return (
                    <div
                      key={item.id}
                      className="rounded-lg border border-border/70 bg-background p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Link
                            href={`/portal/admin/classes/${item.classId}`}
                            className="text-xs font-bold text-[#1E3A8A] hover:underline inline-flex items-center gap-1"
                          >
                            <span>{item.className}</span>
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                          <Badge variant="outline" className="text-[10px]">
                            {formatAcademicSection(item.academicSection)}
                          </Badge>
                        </div>
                        <p className="text-[11px] text-muted-foreground inline-flex items-center gap-1">
                          <Users className="h-3 w-3" />
                          <span>
                            {item.studentCount}{" "}
                            {item.studentCount === 1 ? "student" : "students"}
                          </span>
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Link
                          href={`/portal/admin/classes/${item.classId}`}
                          className="inline-flex h-7 items-center rounded-md border border-border px-2.5 text-[11px] font-semibold text-foreground hover:bg-accent transition-colors"
                        >
                          Class Roster
                        </Link>
                        {canManage && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={isRemoving}
                            onClick={() =>
                              setFmRemoveCandidate({ id: item.id, className: item.className })
                            }
                            className="h-7 text-[11px] text-red-600 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                          >
                            {isRemoving ? (
                              <Loader2 className="h-3 w-3 animate-spin mr-1" />
                            ) : (
                              <Trash2 className="h-3 w-3 mr-1" />
                            )}
                            Remove
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Quick Actions: Assign Form Master & Assign Subject */}
        <Card className="lg:col-span-5 border-border/70 shadow-xs">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <Plus className="h-4 w-4 text-[#0284C7]" />
              <span>Quick Assign Roles</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Assign {data.profile.fullName} to classes or subjects for{" "}
              {data.selectedTerm?.displayLabel ?? "the selected term"}.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!data.selectedTerm ? (
              <div className="rounded-lg border border-dashed border-border/80 bg-muted/30 p-4 text-center text-xs text-muted-foreground">
                Configure an active term before assigning roles.
              </div>
            ) : scopedClasses.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border/80 bg-muted/30 p-4 text-center text-xs text-muted-foreground">
                No classes available within your administrative section scope.
              </div>
            ) : (
              <>
                {/* Assign Form Master */}
                <form
                  onSubmit={handleAssignFormMaster}
                  className="space-y-2.5 rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3"
                >
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                    <School className="h-3.5 w-3.5" />
                    <span>Assign Form Master</span>
                  </div>
                  <div className="flex gap-2">
                    <select
                      aria-label="Select class for Form Master"
                      value={fmClassId}
                      onChange={(e) => setFmClassId(e.target.value)}
                      disabled={isAssigningFM}
                      className="flex-1 h-8 rounded-lg border border-input bg-background px-2 text-xs"
                    >
                      <option value="">-- Select Class --</option>
                      {scopedClasses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.academic_section.toUpperCase()})
                        </option>
                      ))}
                    </select>
                    <Button
                      type="submit"
                      size="sm"
                      disabled={isAssigningFM || !fmClassId}
                      className="h-8 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer shrink-0"
                    >
                      {isAssigningFM ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        "Assign"
                      )}
                    </Button>
                  </div>
                </form>

                {/* Assign Subject */}
                <form
                  onSubmit={handleAssignSubject}
                  className="space-y-2.5 rounded-lg border border-teal-500/20 bg-teal-500/5 p-3"
                >
                  <div className="text-[11px] font-bold uppercase tracking-wider text-teal-800 dark:text-teal-300 flex items-center gap-1.5">
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>Assign Subject</span>
                  </div>
                  <div className="space-y-2">
                    <select
                      aria-label="Select class for subject assignment"
                      value={stClassId}
                      onChange={(e) => {
                        setStClassId(e.target.value);
                        setStSectionSubjectId("");
                      }}
                      disabled={isAssigningST}
                      className="w-full h-8 rounded-lg border border-input bg-background px-2 text-xs"
                    >
                      <option value="">-- Select Class --</option>
                      {scopedClasses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.academic_section.toUpperCase()})
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Select section subject"
                      value={stSectionSubjectId}
                      onChange={(e) => setStSectionSubjectId(e.target.value)}
                      disabled={isAssigningST || !stClassId}
                      className="w-full h-8 rounded-lg border border-input bg-background px-2 text-xs disabled:opacity-60"
                    >
                      <option value="">
                        {stClassId
                          ? "-- Select Subject --"
                          : "-- Select a class first --"}
                      </option>
                      {matchingSectionSubjects.map((ss) => (
                        <option key={ss.id} value={ss.id}>
                          {ss.code} • {ss.subject_name}
                        </option>
                      ))}
                    </select>

                    <Button
                      type="submit"
                      size="sm"
                      disabled={isAssigningST || !stClassId || !stSectionSubjectId}
                      className="w-full h-8 text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white cursor-pointer"
                    >
                      {isAssigningST ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                          Assigning...
                        </>
                      ) : (
                        "Assign Subject"
                      )}
                    </Button>
                  </div>
                </form>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Subject Assignments Table (Grouped by Class, Filterable) */}
      <Card className="border-border/70 shadow-xs">
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-[#0284C7]" />
                <span>Subject Assignments</span>
                <Badge variant="secondary" className="text-[10px] font-bold">
                  {filteredSubjects.length}
                  {filteredSubjects.length !== data.subjectAssignments.length
                    ? ` / ${data.subjectAssignments.length}`
                    : ""}
                </Badge>
              </CardTitle>
              <CardDescription className="text-xs mt-0.5">
                Grouped by class for {data.selectedTerm?.displayLabel ?? "the active term"}.
              </CardDescription>
            </div>

            {/* Filters */}
            {data.subjectAssignments.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter subject or class..."
                    className="h-8 w-44 pl-8 text-xs"
                  />
                </div>
                <select
                  aria-label="Filter by section"
                  value={sectionFilter}
                  onChange={(e) => setSectionFilter(e.target.value)}
                  className="h-8 rounded-lg border border-input bg-background px-2 text-xs"
                >
                  <option value="all">All Sections</option>
                  <option value="primary">Primary &amp; Nursery</option>
                  <option value="jss">JSS</option>
                  <option value="sss">SSS</option>
                  <option value="daarul_quran">Daarul-Qur&apos;an</option>
                </select>
                <select
                  aria-label="Filter by score status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-8 rounded-lg border border-input bg-background px-2 text-xs"
                >
                  <option value="all">All Statuses</option>
                  <option value="not_started">Not Started</option>
                  <option value="draft">Draft</option>
                  <option value="submitted">Submitted &amp; Locked</option>
                  <option value="published">Published</option>
                </select>
              </div>
            )}
          </div>
        </CardHeader>

        <CardContent>
          {!data.selectedTerm ? (
            <div className="rounded-lg border border-dashed border-border/80 bg-muted/30 p-8 text-center text-xs text-muted-foreground">
              No active academic term configured.
            </div>
          ) : data.subjectAssignments.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border/80 bg-muted/30 p-8 text-center text-xs text-muted-foreground">
              No subject assignments for {data.selectedTerm.displayLabel}.
            </div>
          ) : groupedSubjects.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border/80 bg-muted/30 p-8 text-center text-xs text-muted-foreground">
              No subject assignments match the selected filters.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-border/70">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-border/70 bg-muted/40 text-[11px] font-semibold text-muted-foreground">
                    <th className="py-2.5 px-3">Subject &amp; Code</th>
                    <th className="py-2.5 px-3">Section</th>
                    <th className="py-2.5 px-3 text-right">Enrolled</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Submitted</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {groupedSubjects.map((group) => (
                    <React.Fragment key={group.classId}>
                      {/* Class Group Header Row */}
                      <tr className="bg-[#1E3A8A]/5 border-y border-border/70">
                        <td colSpan={6} className="py-2 px-3">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <Link
                                href={`/portal/admin/classes/${group.classId}`}
                                className="font-bold text-[#1E3A8A] hover:underline inline-flex items-center gap-1"
                              >
                                <span>{group.className}</span>
                                <ExternalLink className="h-3 w-3" />
                              </Link>
                              <Badge variant="outline" className="text-[10px]">
                                {formatAcademicSection(group.academicSection)}
                              </Badge>
                            </div>
                            <span className="text-[11px] font-medium text-muted-foreground">
                              {group.items.length}{" "}
                              {group.items.length === 1 ? "subject" : "subjects"}
                            </span>
                          </div>
                        </td>
                      </tr>

                      {/* Subject Rows within Class */}
                      {group.items.map((item) => {
                        const canManage = canAdminAccessAcademicSection(
                          adminScope,
                          item.academicSection
                        );
                        const isReopening = reopeningStId === item.id;
                        const isRemoving = removingStId === item.id;
                        const label = `${item.subjectName} (${item.subjectCode}) in ${item.className}`;

                        return (
                          <tr
                            key={item.id}
                            className="border-b border-border/50 last:border-b-0 hover:bg-muted/20 transition-colors"
                          >
                            <td className="py-2.5 px-3">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-mono text-[10.5px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-slate-300">
                                  {item.subjectCode}
                                </span>
                                <span className="font-semibold text-foreground">
                                  {item.subjectName}
                                </span>
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-muted-foreground whitespace-nowrap">
                              {formatAcademicSection(item.academicSection)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium">
                              {item.enrolledCount}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <Badge
                                variant="outline"
                                className={`text-[10px] font-semibold ${getStatusBadgeClass(
                                  item.status
                                )}`}
                              >
                                {formatSubjectAssignmentStatus(item.status)}
                              </Badge>
                            </td>
                            <td className="py-2.5 px-3 text-muted-foreground whitespace-nowrap">
                              {formatProfileDate(item.submittedAt)}
                            </td>
                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                              {canManage ? (
                                <div className="inline-flex items-center justify-end gap-1">
                                  {item.isSubmitted && (
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="ghost"
                                      disabled={isReopening || isRemoving}
                                      onClick={() =>
                                        setStReopenCandidate({ id: item.id, label })
                                      }
                                      className="h-7 px-2 text-[11px] text-amber-700 hover:bg-amber-50 hover:text-amber-800 cursor-pointer"
                                    >
                                      {isReopening ? (
                                        <Loader2 className="h-3 w-3 animate-spin mr-1" />
                                      ) : (
                                        <RotateCcw className="h-3 w-3 mr-1" />
                                      )}
                                      Reopen
                                    </Button>
                                  )}
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    disabled={isRemoving || isReopening}
                                    onClick={() =>
                                      setStRemoveCandidate({ id: item.id, label })
                                    }
                                    className="h-7 px-2 text-[11px] text-red-600 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                                  >
                                    {isRemoving ? (
                                      <Loader2 className="h-3 w-3 animate-spin mr-1" />
                                    ) : (
                                      <Trash2 className="h-3 w-3 mr-1" />
                                    )}
                                    Remove
                                  </Button>
                                </div>
                              ) : (
                                <span className="text-[10.5px] text-muted-foreground">
                                  View only
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={fmRemoveCandidate !== null}
        onOpenChange={(open) => {
          if (!open) setFmRemoveCandidate(null);
        }}
        title="Remove Form Master?"
        description={
          fmRemoveCandidate
            ? `Are you sure you want to remove this Form Master assignment for ${fmRemoveCandidate.className}?`
            : ""
        }
        confirmLabel="Yes, Remove"
        variant="destructive"
        onConfirm={handleConfirmRemoveFormMaster}
      />

      <ConfirmDialog
        open={stReopenCandidate !== null}
        onOpenChange={(open) => {
          if (!open) setStReopenCandidate(null);
        }}
        title="Unlock / Reopen Subject?"
        description={
          stReopenCandidate
            ? `Are you sure you want to unlock ${stReopenCandidate.label} for score editing? It will be excluded from official report cards until re-submitted.`
            : ""
        }
        confirmLabel="Yes, Unlock"
        onConfirm={handleConfirmReopenSubject}
      />

      <ConfirmDialog
        open={stRemoveCandidate !== null}
        onOpenChange={(open) => {
          if (!open) setStRemoveCandidate(null);
        }}
        title="Remove Subject Assignment?"
        description={
          stRemoveCandidate
            ? `Are you sure you want to remove ${stRemoveCandidate.label} from this staff member?`
            : ""
        }
        confirmLabel="Yes, Remove"
        variant="destructive"
        onConfirm={handleConfirmRemoveSubject}
      />
    </div>
  );
}
