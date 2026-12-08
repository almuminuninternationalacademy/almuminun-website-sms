"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Info,
  Loader2,
  Save,
  Sparkles,
} from "lucide-react";
import { upsertAttendanceAction } from "@/lib/teacher/actions";
import type { AttendanceStatus } from "@/lib/teacher/schema";
import {
  countSchoolDays,
  formatShortDate,
  getNextSchoolDay,
  getPreviousSchoolDay,
  validateAttendanceDate,
} from "@/lib/academic/school-days";

interface StudentAttendanceItem {
  id: string;
  admission_number: string;
  full_name: string;
  status: AttendanceStatus | null;
}

interface AttendanceManagerProps {
  classId: string;
  className: string;
  academicSection: string;
  termId: string;
  termName: string;
  sessionLabel: string;
  students: StudentAttendanceItem[];
  initialDate: string;
  minDate: string;
  maxDate: string;
  hasValidSchoolDay: boolean;
  termStartsOn: string;
  termEndsOn: string | null;
  todayDate: string;
  hasSavedRecords: boolean;
  classIdParam: string | null;
  dateNotice: string | null;
}

export function AttendanceManager({
  classId,
  className,
  academicSection,
  termId,
  termName,
  sessionLabel,
  students,
  initialDate,
  minDate,
  maxDate,
  hasValidSchoolDay,
  termStartsOn,
  termEndsOn,
  todayDate,
  hasSavedRecords,
  classIdParam,
  dateNotice,
}: AttendanceManagerProps) {
  const router = useRouter();
  const [selectedDate, setSelectedDate] = React.useState(initialDate);
  const [attendanceMap, setAttendanceMap] = React.useState<Record<string, AttendanceStatus>>(() => {
    const map: Record<string, AttendanceStatus> = {};
    students.forEach((s) => {
      map[s.id] = s.status ?? "present";
    });
    return map;
  });

  const [isSaving, setIsSaving] = React.useState(false);

  React.useEffect(() => {
    if (dateNotice) {
      toast.info(dateNotice, { duration: 6000 });
    }
  }, [dateNotice]);

  const navigateToDate = (nextDate: string) => {
    const check = validateAttendanceDate(
      nextDate,
      { starts_on: termStartsOn, ends_on: termEndsOn },
      todayDate
    );
    if (!check.valid) {
      toast.error(check.reason, { duration: 6000 });
      return;
    }

    setSelectedDate(nextDate);
    const params = new URLSearchParams();
    params.set("date", nextDate);
    if (classIdParam) {
      params.set("classId", classIdParam);
    }
    router.push(`?${params.toString()}`);
  };

  const prevSchoolDay = hasValidSchoolDay ? getPreviousSchoolDay(selectedDate, minDate) : null;
  const nextSchoolDay = hasValidSchoolDay ? getNextSchoolDay(selectedDate, maxDate) : null;

  const handleStatusChange = (studentId: string, status: AttendanceStatus) => {
    setAttendanceMap((prev) => ({ ...prev, [studentId]: status }));
  };

  const handleMarkAll = (status: AttendanceStatus) => {
    const newMap: Record<string, AttendanceStatus> = {};
    students.forEach((s) => {
      newMap[s.id] = status;
    });
    setAttendanceMap(newMap);
  };

  const handleSave = async () => {
    const check = validateAttendanceDate(
      selectedDate,
      { starts_on: termStartsOn, ends_on: termEndsOn },
      todayDate
    );
    if (!check.valid) {
      toast.error(check.reason, { duration: 7000 });
      return;
    }

    setIsSaving(true);

    const records = students.map((s) => ({
      studentId: s.id,
      status: attendanceMap[s.id] ?? "present",
    }));

    const res = await upsertAttendanceAction({
      classId,
      termId,
      date: selectedDate,
      records,
    });

    setIsSaving(false);
    if (res.success) {
      toast.success(`Attendance saved for ${className} (${formatShortDate(selectedDate)}).`);
      router.refresh();
    } else {
      toast.error(res.error ?? "Failed to save attendance.", { duration: 8000 });
    }
  };

  // Compute live statistics
  const counts = React.useMemo(() => {
    const total = students.length;
    let present = 0;
    let absent = 0;
    let late = 0;
    let excused = 0;

    students.forEach((s) => {
      const st = attendanceMap[s.id] ?? "present";
      if (st === "present") present++;
      else if (st === "absent") absent++;
      else if (st === "late") late++;
      else if (st === "excused") excused++;
    });

    return { total, present, absent, late, excused };
  }, [students, attendanceMap]);

  const totalTermSchoolDays = termEndsOn ? countSchoolDays(termStartsOn, termEndsOn) : null;
  const elapsedSchoolDays = countSchoolDays(
    termStartsOn,
    termEndsOn && termEndsOn < todayDate ? termEndsOn : todayDate
  );

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <Card className="border-border/70 shadow-xs">
        <CardHeader className="pb-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-lg font-bold">{className} — Daily Attendance</CardTitle>
                <Badge
                  variant="outline"
                  className="text-[10px] font-bold uppercase tracking-wider text-blue-600 border-blue-500/20 bg-blue-500/5"
                >
                  {academicSection}
                </Badge>
                {hasValidSchoolDay && (
                  hasSavedRecords ? (
                    <Badge
                      variant="outline"
                      className="text-[10px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 gap-1"
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      Saved Register
                    </Badge>
                  ) : (
                    <Badge
                      variant="outline"
                      className="text-[10px] font-semibold bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30 gap-1"
                    >
                      <Clock className="h-3 w-3" />
                      Default: All Present (unsaved)
                    </Badge>
                  )
                )}
              </div>
              <CardDescription className="text-xs mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span>
                  {sessionLabel} • {termName.toUpperCase()} TERM
                </span>
                <span>•</span>
                <span>
                  Term: {formatShortDate(termStartsOn)} →{" "}
                  {termEndsOn ? formatShortDate(termEndsOn) : "End Date Pending"}
                </span>
                <span>•</span>
                <span className="font-medium text-foreground">
                  {totalTermSchoolDays !== null
                    ? `${totalTermSchoolDays} school days (Mon–Sat)`
                    : `${elapsedSchoolDays} school days elapsed (Mon–Sat)`}
                </span>
              </CardDescription>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 bg-background border border-border/80 rounded-lg px-1.5 py-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={!prevSchoolDay}
                  onClick={() => prevSchoolDay && navigateToDate(prevSchoolDay)}
                  className="h-7 w-7 cursor-pointer"
                  title="Previous school day (skips Sunday)"
                  aria-label="Previous school day"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>

                <div className="flex items-center gap-1.5 px-1">
                  <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                  <Label htmlFor="att-date" className="text-xs sr-only">
                    Date
                  </Label>
                  <Input
                    id="att-date"
                    type="date"
                    min={minDate}
                    max={maxDate}
                    disabled={!hasValidSchoolDay}
                    value={selectedDate}
                    onChange={(e) => {
                      if (e.target.value) {
                        navigateToDate(e.target.value);
                      }
                    }}
                    className="h-7 text-xs border-0 bg-transparent p-0 w-32 focus-visible:ring-0 focus-visible:outline-hidden"
                  />
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={!nextSchoolDay}
                  onClick={() => nextSchoolDay && navigateToDate(nextSchoolDay)}
                  className="h-7 w-7 cursor-pointer"
                  title="Next school day (skips Sunday)"
                  aria-label="Next school day"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>

              <Button
                onClick={handleSave}
                disabled={isSaving || students.length === 0 || !hasValidSchoolDay}
                className="h-9 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
              >
                {isSaving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                ) : (
                  <Save className="h-3.5 w-3.5 mr-1" />
                )}
                Save Register
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-0 space-y-4">
          {!hasValidSchoolDay ? (
            <div className="p-6 rounded-lg border border-dashed border-amber-500/40 bg-amber-500/5 text-center space-y-1.5">
              <p className="text-xs font-bold text-amber-800 dark:text-amber-300">
                No Active School Day Available Yet
              </p>
              <p className="text-xs text-muted-foreground">
                The term starts on {formatShortDate(termStartsOn)} (Monday–Saturday schedule). Attendance opens once the first school day begins.
              </p>
            </div>
          ) : (
            <>
              {/* Default-present rule hint */}
              <div className="flex items-start gap-2 rounded-lg border border-blue-500/20 bg-blue-500/5 px-3 py-2 text-[11px] text-blue-900 dark:text-blue-200">
                <Info className="h-3.5 w-3.5 mt-0.5 shrink-0 text-blue-600 dark:text-blue-400" />
                <span>
                  Navigate any school day between{" "}
                  <strong>{formatShortDate(minDate)}</strong> and{" "}
                  <strong>{formatShortDate(maxDate)}</strong> (Sundays excluded). Every student defaults to{" "}
                  <strong>Present</strong> until you mark an exception and click <strong>Save Register</strong>.
                </span>
              </div>

              {/* Controls & Summary */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg bg-muted/40 border border-border/60">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[11px] font-semibold text-muted-foreground mr-1">
                    Quick Shortcuts:
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleMarkAll("present")}
                    className="h-7 text-[11px] font-medium border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10 cursor-pointer"
                  >
                    <Sparkles className="h-3 w-3 mr-1" />
                    All Present
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleMarkAll("absent")}
                    className="h-7 text-[11px] font-medium border-red-500/30 text-red-700 dark:text-red-300 hover:bg-red-500/10 cursor-pointer"
                  >
                    All Absent
                  </Button>
                </div>

                <div className="flex items-center gap-2 text-xs flex-wrap font-medium">
                  <Badge variant="outline" className="text-[11px] bg-background">
                    Total: <span className="font-bold ml-1">{counts.total}</span>
                  </Badge>
                  <Badge
                    variant="outline"
                    className="text-[11px] bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                  >
                    Present: <span className="font-bold ml-1">{counts.present}</span>
                  </Badge>
                  <Badge
                    variant="outline"
                    className="text-[11px] bg-red-500/10 text-red-700 dark:text-red-300 border-red-500/30"
                  >
                    Absent: <span className="font-bold ml-1">{counts.absent}</span>
                  </Badge>
                  <Badge
                    variant="outline"
                    className="text-[11px] bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30"
                  >
                    Late: <span className="font-bold ml-1">{counts.late}</span>
                  </Badge>
                  <Badge
                    variant="outline"
                    className="text-[11px] bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/30"
                  >
                    Excused: <span className="font-bold ml-1">{counts.excused}</span>
                  </Badge>
                </div>
              </div>

              {/* Student Roster Table */}
              {students.length === 0 ? (
                <div className="p-8 text-center text-xs text-muted-foreground">
                  No students are currently admitted into this class.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-border/70">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border/70 bg-muted/30">
                        <th className="py-2.5 px-3 font-semibold text-muted-foreground w-12 text-center">
                          #
                        </th>
                        <th className="py-2.5 px-3 font-semibold text-muted-foreground w-36">
                          Admission No
                        </th>
                        <th className="py-2.5 px-3 font-semibold text-muted-foreground">
                          Student Full Name
                        </th>
                        <th className="py-2.5 px-3 font-semibold text-muted-foreground text-center">
                          Attendance Status
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      {students.map((student, idx) => {
                        const status = attendanceMap[student.id] ?? "present";
                        return (
                          <tr key={student.id} className="hover:bg-muted/20 transition-colors">
                            <td className="py-2.5 px-3 text-center text-muted-foreground font-medium">
                              {idx + 1}
                            </td>
                            <td className="py-2.5 px-3 font-mono font-medium text-blue-700 dark:text-blue-300">
                              {student.admission_number}
                            </td>
                            <td className="py-2.5 px-3 font-semibold">{student.full_name}</td>
                            <td className="py-2.5 px-3">
                              <div className="flex items-center justify-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleStatusChange(student.id, "present")}
                                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
                                    status === "present"
                                      ? "bg-emerald-600 text-white shadow-xs"
                                      : "bg-muted hover:bg-emerald-500/20 text-muted-foreground hover:text-emerald-700"
                                  }`}
                                >
                                  Present
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleStatusChange(student.id, "absent")}
                                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
                                    status === "absent"
                                      ? "bg-red-600 text-white shadow-xs"
                                      : "bg-muted hover:bg-red-500/20 text-muted-foreground hover:text-red-700"
                                  }`}
                                >
                                  Absent
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleStatusChange(student.id, "late")}
                                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
                                    status === "late"
                                      ? "bg-amber-600 text-white shadow-xs"
                                      : "bg-muted hover:bg-amber-500/20 text-muted-foreground hover:text-amber-700"
                                  }`}
                                >
                                  Late
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleStatusChange(student.id, "excused")}
                                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
                                    status === "excused"
                                      ? "bg-blue-600 text-white shadow-xs"
                                      : "bg-muted hover:bg-blue-500/20 text-muted-foreground hover:text-blue-700"
                                  }`}
                                >
                                  Excused
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
