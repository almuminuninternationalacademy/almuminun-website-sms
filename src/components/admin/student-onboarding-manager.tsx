"use client";

import * as React from "react";
import Link from "next/link";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { formatRelationshipLabel } from "@/lib/parents/schema";
import {
  LinkParentToStudentDialog,
  type StudentForParentLink,
} from "@/components/admin/parents/link-parent-dialog";
import {
  studentOnboardingSchema,
  type StudentOnboardingInput,
  type BulkStudentRow,
} from "@/lib/admin/schema";
import {
  enrollStudentAction,
  bulkEnrollStudentsAction,
  updateStudentNameAction,
  deleteStudentAction,
} from "@/lib/admin/actions";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  GraduationCap,
  UserPlus,
  Upload,
  Search,
  Download,
  Loader2,
  FileSpreadsheet,
  Pencil,
  Trash2,
  Check,
  CheckCircle2,
  X,
  Link2,
  ShieldBan,
  UserCog,
} from "lucide-react";
import {
  LiftRestrictionDialog,
  RestrictStudentDialog,
  type ActiveRestrictionSummary,
  type RestrictionTermOption,
} from "@/components/admin/restrictions/student-restriction-dialogs";
import { StudentStatusDialog } from "@/components/admin/students/student-status-dialogs";
import {
  STUDENT_STATUS_META,
  type StudentStatus,
} from "@/lib/students/status";

interface ClassOption {
  id: string;
  name: string;
  academic_section: "primary" | "jss" | "sss" | "daarul_quran";
}

interface StudentDirectoryItem {
  id: string;
  admission_number: string;
  full_name: string;
  enrollment_year: number;
  class_name: string | null;
  academic_section: string | null;
  enrolled_subject_count: number;
  linked_parents?: Array<{
    parentId: string;
    fullName: string;
    relationship: string;
  }>;
  active_restriction?: ActiveRestrictionSummary | null;
  status?: StudentStatus;
  status_reason?: string | null;
}

interface StudentOnboardingManagerProps {
  classes: ClassOption[];
  students: StudentDirectoryItem[];
  currentYear: number;
  allowDevStudentDelete?: boolean;
  canManageRestrictions?: boolean;
  canManageStatus?: boolean;
  terms?: RestrictionTermOption[];
}

export function StudentOnboardingManager({
  classes,
  students,
  currentYear,
  allowDevStudentDelete = false,
  canManageRestrictions = false,
  canManageStatus = false,
  terms = [],
}: StudentOnboardingManagerProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<StudentStatus | "all">("active");
  const [editingStudentId, setEditingStudentId] = React.useState<string | null>(null);
  const [editingStudentName, setEditingStudentName] = React.useState("");
  const [busyStudentId, setBusyStudentId] = React.useState<string | null>(null);
  const [classFilter, setClassFilter] = React.useState("");
  const [isBulkConfirmOpen, setIsBulkConfirmOpen] = React.useState(false);
  const [deleteCandidate, setDeleteCandidate] = React.useState<StudentDirectoryItem | null>(null);
  const [linkStudent, setLinkStudent] = React.useState<StudentForParentLink | null>(null);
  const [restrictCandidate, setRestrictCandidate] = React.useState<StudentDirectoryItem | null>(null);
  const [liftCandidate, setLiftCandidate] = React.useState<StudentDirectoryItem | null>(null);
  const [statusCandidate, setStatusCandidate] = React.useState<StudentDirectoryItem | null>(null);

  // Individual Entry Form
  const {
    register: regIndividual,
    handleSubmit: handleIndividualSubmit,
    control: controlIndividual,
    reset: resetIndividual,
    formState: { errors: indErrors },
  } = useForm<StudentOnboardingInput>({
    resolver: zodResolver(studentOnboardingSchema),
    defaultValues: {
      fullName: "",
      classId: "",
      enrollmentYear: currentYear,
    },
  });

  const watchedYearValue = useWatch({
    control: controlIndividual,
    name: "enrollmentYear",
    defaultValue: currentYear,
  });
  const watchedYear = watchedYearValue || currentYear;

  const onIndividualSubmit = async (data: StudentOnboardingInput) => {
    setIsSubmitting(true);
    try {
      const res = await enrollStudentAction(data);
      if (res.error) {
        toast.error(res.error, { duration: 8000 });
      } else if (res.data) {
        toast.success(
          `Enrolled ${data.fullName} — Admission Number: ${res.data.admissionNumber}.`
        );
        resetIndividual({ fullName: "", classId: data.classId, enrollmentYear: data.enrollmentYear });
        router.refresh();
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to enroll student", {
        duration: 8000,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Bulk CSV Import State
  const [csvText, setCsvText] = React.useState("");
  const [parsedRows, setParsedRows] = React.useState<
    Array<{ fullName: string; className: string; enrollmentYear: number; valid: boolean; error?: string }>
  >([]);

  const handleParseCsv = (text: string) => {
    setCsvText(text);
    if (!text.trim()) {
      setParsedRows([]);
      return;
    }

    const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
    const results: Array<{
      fullName: string;
      className: string;
      enrollmentYear: number;
      valid: boolean;
      error?: string;
    }> = [];

    // Check if line 1 is header
    const startIndex = lines[0].toLowerCase().includes("full_name") ? 1 : 0;

    for (let i = startIndex; i < lines.length; i++) {
      const parts = lines[i].split(",").map((p) => p.trim());
      if (parts.length < 3) continue;

      const [name, cls, yearStr] = parts;
      const year = parseInt(yearStr, 10);

      const classExists = classes.some(
        (c) => c.name.toLowerCase() === cls.toLowerCase()
      );

      if (!name || name.length < 2) {
        results.push({ fullName: name, className: cls, enrollmentYear: year, valid: false, error: "Invalid name" });
      } else if (!classExists) {
        results.push({
          fullName: name,
          className: cls,
          enrollmentYear: year,
          valid: false,
          error: `Class "${cls}" not found`,
        });
      } else if (isNaN(year) || year < 2015) {
        results.push({
          fullName: name,
          className: cls,
          enrollmentYear: year,
          valid: false,
          error: "Invalid year",
        });
      } else {
        results.push({ fullName: name, className: cls, enrollmentYear: year, valid: true });
      }
    }

    setParsedRows(results);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      handleParseCsv(content);
    };
    reader.readAsText(file);
  };

  const validBulkRows = React.useMemo(
    () => parsedRows.filter((r) => r.valid),
    [parsedRows]
  );

  const bulkClassBreakdown = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of validBulkRows) {
      const matched = classes.find((c) => c.name.toLowerCase() === row.className.toLowerCase());
      const label = matched?.name ?? row.className;
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([classLabel, count]) => ({
        label: classLabel,
        value: `${count} ${count === 1 ? "student" : "students"}`,
      }));
  }, [validBulkRows, classes]);

  const handleRequestBulkImport = () => {
    if (validBulkRows.length === 0) {
      toast.error("No valid student rows to import.", { duration: 8000 });
      return;
    }
    setIsBulkConfirmOpen(true);
  };

  const handleConfirmBulkImport = async () => {
    if (validBulkRows.length === 0) {
      return { error: "No valid student rows to import." };
    }

    const classMapByName: Record<string, string> = {};
    for (const c of classes) {
      classMapByName[c.name.toLowerCase()] = c.id;
      classMapByName[c.name] = c.id;
    }

    const payload: BulkStudentRow[] = validBulkRows.map((r) => ({
      fullName: r.fullName,
      className: r.className,
      enrollmentYear: r.enrollmentYear,
    }));

    const res = await bulkEnrollStudentsAction(payload, classMapByName);
    if (res.error) {
      return { error: res.error };
    }
    if (res.data) {
      toast.success(
        `Imported ${res.data.insertedCount} students with permanent admission numbers.`
      );
      setCsvText("");
      setParsedRows([]);
      router.refresh();
    }
  };

  const handleConfirmDeleteStudent = async () => {
    if (!deleteCandidate) return;
    const res = await deleteStudentAction({ studentId: deleteCandidate.id });
    if (res.error) {
      return { error: res.error };
    }
    toast.success(`Deleted ${deleteCandidate.full_name} (${deleteCandidate.admission_number}).`);
    setDeleteCandidate(null);
    router.refresh();
  };

  const downloadSampleCsv = () => {
    const sampleClass = classes[0]?.name || "Primary 1";
    const csvContent = `full_name,class_name,enrollment_year\nFatima Umar,${sampleClass},2026\nBilal Abdullahi,${sampleClass},2025\nZainab Yusuf,${sampleClass},2024\n`;
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "al_muminun_student_import_template.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const filteredStudents = students.filter((s) => {
    const st = s.status ?? "active";
    if (statusFilter !== "all" && st !== statusFilter) return false;
    const matchesSearch =
      s.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.admission_number.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesClass = !classFilter || s.class_name === classFilter;
    return matchesSearch && matchesClass;
  });

  return (
    <div className="space-y-6">
      {/* Main Tabs */}
      <Tabs defaultValue="individual" className="w-full">
        <TabsList className="w-full max-w-md grid grid-cols-2 h-9 mb-4">
          <TabsTrigger value="individual" className="text-xs flex items-center gap-1.5">
            <UserPlus className="h-3.5 w-3.5" />
            <span>Individual Entry</span>
          </TabsTrigger>
          <TabsTrigger value="bulk" className="text-xs flex items-center gap-1.5">
            <Upload className="h-3.5 w-3.5" />
            <span>Bulk CSV Import</span>
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Individual Onboarding */}
        <TabsContent value="individual" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Form (5 cols) */}
            <div className="lg:col-span-5">
              <Card className="border-border/70">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-bold flex items-center gap-2">
                    <GraduationCap className="h-4 w-4 text-blue-600" />
                    <span>Admit New Student</span>
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Generates permanent admission number and enrolls student in subjects assigned to this class.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleIndividualSubmit(onIndividualSubmit)} className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="s-name" className="text-xs font-semibold">
                        Student Full Name
                      </Label>
                      <Input
                        id="s-name"
                        placeholder="e.g. Fatima Umar Jabrata"
                        className="h-9 text-xs"
                        disabled={isSubmitting}
                        {...regIndividual("fullName")}
                      />
                      {indErrors.fullName && (
                        <p className="text-xs text-red-500 font-medium">{indErrors.fullName.message}</p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="s-class" className="text-xs font-semibold">
                        Assigned Class
                      </Label>
                      <select
                        id="s-class"
                        className="w-full h-9 rounded-lg border border-input bg-background px-3 text-xs"
                        disabled={isSubmitting}
                        {...regIndividual("classId")}
                      >
                        <option value="">-- Choose Class --</option>
                        {classes.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} ({c.academic_section.toUpperCase()})
                          </option>
                        ))}
                      </select>
                      {indErrors.classId && (
                        <p className="text-xs text-red-500 font-medium">{indErrors.classId.message}</p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="s-year" className="text-xs font-semibold">
                          Historical Enrollment Year
                        </Label>
                        <span className="text-[10px] text-muted-foreground font-normal">
                          Explicit year admitted
                        </span>
                      </div>
                      <Input
                        id="s-year"
                        type="number"
                        className="h-9 text-xs"
                        disabled={isSubmitting}
                        {...regIndividual("enrollmentYear", { valueAsNumber: true })}
                      />
                      {indErrors.enrollmentYear && (
                        <p className="text-xs text-red-500 font-medium">{indErrors.enrollmentYear.message}</p>
                      )}
                    </div>

                    {/* Atomic Admission Number Scheme Preview */}
                    <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/20 text-xs space-y-1">
                      <div className="text-[11px] font-semibold text-blue-700 dark:text-blue-300">
                        Immutable Admission Scheme:
                      </div>
                      <div className="font-mono text-sm font-bold text-foreground">
                        ALM/{watchedYear}/XXXX
                      </div>
                      <p className="text-[10px] text-muted-foreground leading-tight">
                        Postgres sequence increments sequence atomically per year. Immutable once assigned.
                      </p>
                    </div>

                    <Button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full h-9 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                          Admitting Student...
                        </>
                      ) : (
                        "Admit Student & Generate Number"
                      )}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </div>

            {/* Live Student Directory (7 cols) */}
            <div className="lg:col-span-7 space-y-4">
              <Card className="border-border/70">
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="text-sm font-bold flex items-center gap-2">
                      <span>Student Directory</span>
                      <Badge variant="secondary" className="text-[10px]">
                        {students.length} Total
                      </Badge>
                    </CardTitle>

                    {/* Filter controls */}
                    <div className="flex items-center gap-2 flex-wrap">
                      <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value as StudentStatus | "all")}
                        aria-label="Filter by student status"
                        className="h-8 rounded-lg border border-input bg-background px-2 text-xs"
                      >
                        <option value="active">Active Only</option>
                        <option value="withdrawn">Withdrawn</option>
                        <option value="transferred">Transferred</option>
                        <option value="graduated">Graduated</option>
                        <option value="all">All Statuses</option>
                      </select>
                      <select
                        value={classFilter}
                        onChange={(e) => setClassFilter(e.target.value)}
                        className="h-8 rounded-lg border border-input bg-background px-2 text-xs"
                      >
                        <option value="">All Classes</option>
                        {classes.map((c) => (
                          <option key={c.id} value={c.name}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="relative mt-2">
                    <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                    <Input
                      placeholder="Search by name or admission number..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-8 h-8 text-xs"
                    />
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="max-h-[460px] overflow-y-auto space-y-2 pr-1">
                    {filteredStudents.length === 0 ? (
                      <p className="text-center py-8 text-xs text-muted-foreground border border-dashed rounded-lg">
                        No students enrolled yet.
                      </p>
                    ) : (
                      filteredStudents.map((s) => {
                        const isEditing = editingStudentId === s.id;
                        const isBusy = busyStudentId === s.id;

                        return (
                          <div
                            key={s.id}
                            className="p-3 rounded-lg border border-border/80 bg-background flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="space-y-0.5 flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <Badge className="font-mono text-[10px] font-bold bg-blue-600 text-white shrink-0">
                                  {s.admission_number}
                                </Badge>
                                {isEditing ? (
                                  <div className="flex items-center gap-1 flex-1 min-w-[180px]">
                                    <Input
                                      value={editingStudentName}
                                      onChange={(e) => setEditingStudentName(e.target.value)}
                                      onKeyDown={(e) => {
                                        if (e.key === "Enter") {
                                          e.preventDefault();
                                          void (async () => {
                                            const trimmed = editingStudentName.trim();
                                            if (trimmed.length < 2) {
                                              toast.error("Student name must be at least 2 characters.", {
                                                duration: 8000,
                                              });
                                              return;
                                            }
                                            setBusyStudentId(s.id);
                                            try {
                                              const res = await updateStudentNameAction({
                                                studentId: s.id,
                                                fullName: trimmed,
                                              });
                                              if (res.error) {
                                                toast.error(res.error, { duration: 8000 });
                                              } else {
                                                toast.success(`Updated student name to "${trimmed}".`);
                                                setEditingStudentId(null);
                                                setEditingStudentName("");
                                                router.refresh();
                                              }
                                            } finally {
                                              setBusyStudentId(null);
                                            }
                                          })();
                                        } else if (e.key === "Escape") {
                                          setEditingStudentId(null);
                                          setEditingStudentName("");
                                        }
                                      }}
                                      disabled={isBusy}
                                      className="h-7 text-xs flex-1"
                                      autoFocus
                                    />
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="ghost"
                                      disabled={isBusy}
                                      onClick={async () => {
                                        const trimmed = editingStudentName.trim();
                                        if (trimmed.length < 2) {
                                          toast.error("Student name must be at least 2 characters.", {
                                            duration: 8000,
                                          });
                                          return;
                                        }
                                        setBusyStudentId(s.id);
                                        try {
                                          const res = await updateStudentNameAction({
                                            studentId: s.id,
                                            fullName: trimmed,
                                          });
                                          if (res.error) {
                                            toast.error(res.error, { duration: 8000 });
                                          } else {
                                            toast.success(`Updated student name to "${trimmed}".`);
                                            setEditingStudentId(null);
                                            setEditingStudentName("");
                                            router.refresh();
                                          }
                                        } finally {
                                          setBusyStudentId(null);
                                        }
                                      }}
                                      className="h-7 w-7 p-0 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                                      aria-label="Save student name"
                                    >
                                      {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                                    </Button>
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="ghost"
                                      disabled={isBusy}
                                      onClick={() => {
                                        setEditingStudentId(null);
                                        setEditingStudentName("");
                                      }}
                                      className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground cursor-pointer"
                                      aria-label="Cancel editing student name"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                    </Button>
                                  </div>
                                ) : (
                                  <>
                                    <Link
                                      href={`/portal/students/${s.id}`}
                                      className="font-bold text-foreground hover:text-blue-600 hover:underline truncate transition-colors"
                                    >
                                      {s.full_name}
                                    </Link>
                                    {(s.status ?? "active") !== "active" && (
                                      <Badge
                                        variant="outline"
                                        className={`text-[10px] font-bold shrink-0 ${STUDENT_STATUS_META[s.status ?? "active"].badgeClass}`}
                                        title={s.status_reason ?? undefined}
                                      >
                                        {STUDENT_STATUS_META[s.status ?? "active"].label}
                                      </Badge>
                                    )}
                                    {s.active_restriction && (
                                      <Badge
                                        variant="outline"
                                        className="text-[10px] font-bold bg-red-500/10 text-red-700 dark:text-red-300 border-red-500/30 shrink-0"
                                        title={s.active_restriction.reason}
                                      >
                                        <ShieldBan className="h-2.5 w-2.5 mr-1" />
                                        Results Restricted
                                      </Badge>
                                    )}
                                  </>
                                )}
                              </div>
                              <p className="text-[11px] text-muted-foreground">
                                Class: <span className="font-medium text-foreground">{s.class_name || "Unassigned"}</span> • Admitted: {s.enrollment_year}
                              </p>
                              <div className="flex items-center gap-1 flex-wrap pt-0.5">
                                {(s.linked_parents ?? []).length === 0 ? (
                                  <Badge
                                    variant="outline"
                                    className="text-[10px] font-semibold bg-amber-500/10 text-amber-800 border-amber-500/30"
                                  >
                                    No parent linked
                                  </Badge>
                                ) : (
                                  (s.linked_parents ?? []).map((p) => (
                                    <Link key={p.parentId} href={`/portal/admin/parents/${p.parentId}`}>
                                      <Badge
                                        variant="secondary"
                                        className="text-[10px] hover:bg-blue-500/15 transition-colors"
                                      >
                                        {p.fullName} ({formatRelationshipLabel(p.relationship)})
                                      </Badge>
                                    </Link>
                                  ))
                                )}
                              </div>
                            </div>

                            {!isEditing && (
                              <div className="flex items-center gap-1.5 shrink-0">
                                <Badge variant="outline" className="text-[10px] font-semibold text-emerald-700 bg-emerald-500/10 border-emerald-300">
                                  {s.enrolled_subject_count} Subjects
                                </Badge>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={isBusy}
                                  onClick={() =>
                                    setLinkStudent({
                                      id: s.id,
                                      fullName: s.full_name,
                                      admissionNumber: s.admission_number,
                                      className: s.class_name || "Unassigned",
                                      existingParents: s.linked_parents ?? [],
                                    })
                                  }
                                  className="h-7 px-2 text-[10.5px] font-semibold text-[#1E3A8A] border-blue-200 hover:bg-blue-50 cursor-pointer gap-1"
                                  aria-label={`Link parent for ${s.full_name}`}
                                >
                                  <Link2 className="h-3 w-3" />
                                  <span>Link parent</span>
                                </Button>
                                {canManageRestrictions && (
                                  s.active_restriction ? (
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="outline"
                                      disabled={isBusy}
                                      onClick={() => setLiftCandidate(s)}
                                      className="h-7 px-2 text-[10.5px] font-semibold text-emerald-700 border-emerald-300 hover:bg-emerald-50 cursor-pointer gap-1"
                                      aria-label={`Lift restriction for ${s.full_name}`}
                                    >
                                      <CheckCircle2 className="h-3 w-3" />
                                      <span>Lift restriction</span>
                                    </Button>
                                  ) : (
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="outline"
                                      disabled={isBusy}
                                      onClick={() => setRestrictCandidate(s)}
                                      className="h-7 px-2 text-[10.5px] font-semibold text-red-600 border-red-200 hover:bg-red-50 cursor-pointer gap-1"
                                      aria-label={`Restrict result access for ${s.full_name}`}
                                    >
                                      <ShieldBan className="h-3 w-3" />
                                      <span>Restrict results</span>
                                    </Button>
                                  )
                                )}
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={isBusy}
                                  onClick={() => setStatusCandidate(s)}
                                  className="h-7 px-2 text-[10.5px] font-semibold text-indigo-700 border-indigo-200 hover:bg-indigo-50 cursor-pointer gap-1"
                                  aria-label={`Manage status for ${s.full_name}`}
                                >
                                  <UserCog className="h-3 w-3" />
                                  <span>Status</span>
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  disabled={isBusy}
                                  onClick={() => {
                                    setEditingStudentId(s.id);
                                    setEditingStudentName(s.full_name);
                                  }}
                                  className="h-7 w-7 p-0 text-muted-foreground hover:text-blue-600 cursor-pointer"
                                  aria-label={`Edit ${s.full_name}`}
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                                {allowDevStudentDelete && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    disabled={isBusy}
                                    onClick={() => setDeleteCandidate(s)}
                                    className="h-7 w-7 p-0 text-red-600 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                                    aria-label={`Delete ${s.full_name}`}
                                  >
                                    {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                                  </Button>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* Tab 2: Bulk CSV Import */}
        <TabsContent value="bulk" className="space-y-4">
          <Card className="border-border/70">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-sm font-bold flex items-center gap-2">
                    <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                    <span>Bulk Onboard Students via CSV</span>
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Upload or paste CSV with columns: `full_name`, `class_name`, `enrollment_year`.
                  </CardDescription>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={downloadSampleCsv}
                  className="text-xs font-semibold cursor-pointer"
                >
                  <Download className="mr-1.5 h-3.5 w-3.5" />
                  Download Sample CSV Template
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* File Upload / Paste */}
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Upload CSV File</Label>
                    <Input
                      type="file"
                      accept=".csv,text/csv"
                      onChange={handleFileUpload}
                      className="h-9 text-xs file:mr-2 file:h-full file:border-0 file:bg-muted file:text-xs"
                      disabled={isSubmitting}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Or Paste Raw CSV Data</Label>
                    <textarea
                      rows={6}
                      value={csvText}
                      onChange={(e) => handleParseCsv(e.target.value)}
                      placeholder="full_name,class_name,enrollment_year&#10;Fatima Umar,Primary 1,2026&#10;Bilal Abdullahi,Primary 1,2025"
                      className="w-full rounded-lg border border-input bg-background p-2.5 text-xs font-mono"
                      disabled={isSubmitting}
                    />
                  </div>
                </div>

                {/* Preview Table */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold">Parsed Data Preview</span>
                    <span className="text-[11px] text-muted-foreground">
                      {parsedRows.filter((r) => r.valid).length} valid / {parsedRows.length} total
                    </span>
                  </div>

                  <div className="max-h-[220px] overflow-y-auto rounded-lg border border-border text-xs">
                    {parsedRows.length === 0 ? (
                      <div className="p-8 text-center text-muted-foreground text-xs">
                        Paste CSV text or upload a file to preview parsed rows.
                      </div>
                    ) : (
                      <table className="w-full text-left">
                        <thead className="bg-muted text-[10px] uppercase font-bold text-muted-foreground sticky top-0">
                          <tr>
                            <th className="p-2">Name</th>
                            <th className="p-2">Class</th>
                            <th className="p-2">Year</th>
                            <th className="p-2 text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {parsedRows.map((r, i) => (
                            <tr key={i} className={r.valid ? "bg-background" : "bg-red-500/5 text-red-600"}>
                              <td className="p-2 font-medium">{r.fullName}</td>
                              <td className="p-2">{r.className}</td>
                              <td className="p-2 font-mono">{r.enrollmentYear}</td>
                              <td className="p-2 text-right">
                                {r.valid ? (
                                  <Badge className="bg-emerald-600 text-[10px] text-white">Valid</Badge>
                                ) : (
                                  <Badge variant="destructive" className="text-[10px]">
                                    {r.error || "Error"}
                                  </Badge>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>

                  <Button
                    type="button"
                    onClick={handleRequestBulkImport}
                    disabled={validBulkRows.length === 0}
                    className="w-full text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                  >
                    {`Import ${validBulkRows.length} Valid ${validBulkRows.length === 1 ? "Student" : "Students"}`}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Terminal Confirmation: Bulk CSV Import */}
      <ConfirmDialog
        open={isBulkConfirmOpen}
        onOpenChange={setIsBulkConfirmOpen}
        title={`Import ${validBulkRows.length} ${validBulkRows.length === 1 ? "student" : "students"}?`}
        description="This will enroll all valid CSV rows and generate permanent, immutable admission numbers (ALM/YYYY/XXXX) for each student."
        details={[
          { label: "Total Students", value: `${validBulkRows.length}` },
          ...bulkClassBreakdown,
        ]}
        confirmLabel={`Import ${validBulkRows.length} Students`}
        onConfirm={handleConfirmBulkImport}
      />

      {/* Terminal Confirmation: [DEV-ONLY] Delete Student */}
      {allowDevStudentDelete && (
        <ConfirmDialog
          open={Boolean(deleteCandidate)}
          onOpenChange={(open) => {
            if (!open) setDeleteCandidate(null);
          }}
          title={
            deleteCandidate
              ? `Permanently delete ${deleteCandidate.full_name}?`
              : "Permanently delete student?"
          }
          description="This permanently deletes the student and all associated enrollments, attendance, scores, and remarks. This action cannot be undone."
          details={
            deleteCandidate
              ? [
                { label: "Student", value: deleteCandidate.full_name },
                { label: "Admission No.", value: deleteCandidate.admission_number },
                { label: "Class", value: deleteCandidate.class_name ?? "Unassigned" },
              ]
              : undefined
          }
          confirmLabel="Permanently Delete"
          variant="destructive"
          requireTypedText={deleteCandidate?.admission_number}
          onConfirm={handleConfirmDeleteStudent}
        />
      )}

      <LinkParentToStudentDialog
        student={linkStudent}
        onClose={() => setLinkStudent(null)}
      />

      {canManageRestrictions && (
        <>
          <RestrictStudentDialog
            open={Boolean(restrictCandidate)}
            students={
              restrictCandidate
                ? [
                    {
                      id: restrictCandidate.id,
                      fullName: restrictCandidate.full_name,
                      admissionNumber: restrictCandidate.admission_number,
                      className: restrictCandidate.class_name,
                    },
                  ]
                : []
            }
            terms={terms}
            onClose={() => setRestrictCandidate(null)}
          />
          <LiftRestrictionDialog
            restriction={
              liftCandidate?.active_restriction
                ? {
                    id: liftCandidate.active_restriction.id,
                    studentName: liftCandidate.full_name,
                    admissionNumber: liftCandidate.admission_number,
                    termLabel: liftCandidate.active_restriction.termLabel,
                    reason: liftCandidate.active_restriction.reason,
                  }
                : null
            }
            onClose={() => setLiftCandidate(null)}
          />
        </>
      )}

      <StudentStatusDialog
        student={
          statusCandidate
            ? {
                id: statusCandidate.id,
                fullName: statusCandidate.full_name,
                admissionNumber: statusCandidate.admission_number,
                className: statusCandidate.class_name,
                status: statusCandidate.status ?? "active",
                statusReason: statusCandidate.status_reason,
              }
            : null
        }
        canManageStatus={canManageStatus}
        onClose={() => setStatusCandidate(null)}
      />
    </div>
  );
}
