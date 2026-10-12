"use client";

import * as React from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import {
  studentOnboardingSchema,
  type StudentOnboardingInput,
  type BulkStudentRow,
} from "@/lib/admin/schema";
import { enrollStudentAction, bulkEnrollStudentsAction } from "@/lib/admin/actions";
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
} from "lucide-react";

interface ClassOption {
  id: string;
  name: string;
  academic_section: "primary" | "jss" | "sss";
}

interface StudentDirectoryItem {
  id: string;
  admission_number: string;
  full_name: string;
  enrollment_year: number;
  class_name: string | null;
  academic_section: string | null;
  enrolled_subject_count: number;
}

interface StudentOnboardingManagerProps {
  classes: ClassOption[];
  students: StudentDirectoryItem[];
  currentYear: number;
}

export function StudentOnboardingManager({
  classes,
  students,
  currentYear,
}: StudentOnboardingManagerProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [classFilter, setClassFilter] = React.useState("");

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
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await enrollStudentAction(data);
      if (res.error) {
        setErrorMsg(res.error);
      } else if (res.data) {
        setSuccessMsg(
          `Student "${data.fullName}" successfully enrolled! Permanent Admission Number: ${res.data.admissionNumber}`
        );
        resetIndividual({ fullName: "", classId: data.classId, enrollmentYear: data.enrollmentYear });
        router.refresh();
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to enroll student");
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

  const onBulkSubmit = async () => {
    const validRows = parsedRows.filter((r) => r.valid);
    if (validRows.length === 0) {
      setErrorMsg("No valid student rows to import.");
      return;
    }

    // Build classMapByName
    const classMapByName: Record<string, string> = {};
    for (const c of classes) {
      classMapByName[c.name.toLowerCase()] = c.id;
      classMapByName[c.name] = c.id;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const payload: BulkStudentRow[] = validRows.map((r) => ({
        fullName: r.fullName,
        className: r.className,
        enrollmentYear: r.enrollmentYear,
      }));

      const res = await bulkEnrollStudentsAction(payload, classMapByName);
      if (res.error) {
        setErrorMsg(res.error);
      } else if (res.data) {
        setSuccessMsg(`Successfully imported ${res.data.insertedCount} students!`);
        setCsvText("");
        setParsedRows([]);
        router.refresh();
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to import students");
    } finally {
      setIsSubmitting(false);
    }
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
    const matchesSearch =
      s.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.admission_number.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesClass = !classFilter || s.class_name === classFilter;
    return matchesSearch && matchesClass;
  });

  return (
    <div className="space-y-6">
      {/* Alert Messages */}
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
                    Generates permanent admission number and pre-fills active section subjects.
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
                    <div className="flex items-center gap-2">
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
                      filteredStudents.map((s) => (
                        <div
                          key={s.id}
                          className="p-3 rounded-lg border border-border/80 bg-background flex items-center justify-between text-xs"
                        >
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                              <Badge className="font-mono text-[10px] font-bold bg-blue-600 text-white">
                                {s.admission_number}
                              </Badge>
                              <span className="font-bold text-foreground">{s.full_name}</span>
                            </div>
                            <p className="text-[11px] text-muted-foreground">
                              Class: <span className="font-medium text-foreground">{s.class_name || "Unassigned"}</span> • Admitted: {s.enrollment_year}
                            </p>
                          </div>

                          <Badge variant="outline" className="text-[10px] font-semibold text-emerald-700 bg-emerald-500/10 border-emerald-300">
                            {s.enrolled_subject_count} Subjects
                          </Badge>
                        </div>
                      ))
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
                    onClick={onBulkSubmit}
                    disabled={isSubmitting || parsedRows.filter((r) => r.valid).length === 0}
                    className="w-full text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        Importing Students...
                      </>
                    ) : (
                      `Import ${parsedRows.filter((r) => r.valid).length} Valid Students`
                    )}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
