"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Calendar, CheckCircle2, AlertCircle, Loader2, Save, Sparkles } from "lucide-react";
import { upsertAttendanceAction } from "@/lib/teacher/actions";
import type { AttendanceStatus } from "@/lib/teacher/schema";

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
  const [saveMessage, setSaveMessage] = React.useState<{ type: "success" | "error"; text: string } | null>(null);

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
    setIsSaving(true);
    setSaveMessage(null);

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
      const msg = `Attendance for ${selectedDate} saved successfully!`;
      setSaveMessage({ type: "success", text: msg });
      toast.success(msg);
      router.refresh();
    } else {
      const errMsg = res.error ?? "Failed to save attendance.";
      setSaveMessage({ type: "error", text: errMsg });
      toast.error(errMsg);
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

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <Card className="border-border/70 shadow-xs">
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <CardTitle className="text-lg font-bold">{className} — Daily Attendance</CardTitle>
                <Badge variant="outline" className="text-[10px] font-bold uppercase tracking-wider text-blue-600 border-blue-500/20 bg-blue-500/5">
                  {academicSection}
                </Badge>
              </div>
              <CardDescription className="text-xs mt-1">
                {sessionLabel} • {termName.toUpperCase()} TERM • Form Master Attendance Register
              </CardDescription>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 bg-background border border-border/80 rounded-lg px-2.5 py-1">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <Label htmlFor="att-date" className="text-xs sr-only">Date</Label>
                <Input
                  id="att-date"
                  type="date"
                  value={selectedDate}
                  onChange={(e) => {
                    setSelectedDate(e.target.value);
                    router.push(`?date=${e.target.value}`);
                  }}
                  className="h-7 text-xs border-0 bg-transparent p-0 w-32 focus-visible:ring-0 focus-visible:outline-hidden"
                />
              </div>

              <Button
                onClick={handleSave}
                disabled={isSaving || students.length === 0}
                className="h-8 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
              >
                {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <Save className="h-3.5 w-3.5 mr-1" />}
                Save Register
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-0 space-y-4">
          {/* Status Message */}
          {saveMessage && (
            <div
              className={`p-2.5 rounded-lg text-xs font-medium flex items-center gap-2 ${
                saveMessage.type === "success"
                  ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border border-emerald-500/20"
                  : "bg-red-500/10 text-red-800 dark:text-red-300 border border-red-500/20"
              }`}
            >
              {saveMessage.type === "success" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{saveMessage.text}</span>
            </div>
          )}

          {/* Controls & Summary */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg bg-muted/40 border border-border/60">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] font-semibold text-muted-foreground mr-1">Quick Shortcuts:</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleMarkAll("present")}
                className="h-7 text-[11px] font-medium border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10"
              >
                <Sparkles className="h-3 w-3 mr-1" />
                All Present
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleMarkAll("absent")}
                className="h-7 text-[11px] font-medium border-red-500/30 text-red-700 dark:text-red-300 hover:bg-red-500/10"
              >
                All Absent
              </Button>
            </div>

            <div className="flex items-center gap-2 text-xs flex-wrap font-medium">
              <Badge variant="outline" className="text-[11px] bg-background">
                Total: <span className="font-bold ml-1">{counts.total}</span>
              </Badge>
              <Badge variant="outline" className="text-[11px] bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30">
                Present: <span className="font-bold ml-1">{counts.present}</span>
              </Badge>
              <Badge variant="outline" className="text-[11px] bg-red-500/10 text-red-700 dark:text-red-300 border-red-500/30">
                Absent: <span className="font-bold ml-1">{counts.absent}</span>
              </Badge>
              <Badge variant="outline" className="text-[11px] bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30">
                Late: <span className="font-bold ml-1">{counts.late}</span>
              </Badge>
              <Badge variant="outline" className="text-[11px] bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/30">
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
                    <th className="py-2.5 px-3 font-semibold text-muted-foreground w-12 text-center">#</th>
                    <th className="py-2.5 px-3 font-semibold text-muted-foreground w-36">Admission No</th>
                    <th className="py-2.5 px-3 font-semibold text-muted-foreground">Student Full Name</th>
                    <th className="py-2.5 px-3 font-semibold text-muted-foreground text-center">Attendance Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {students.map((student, idx) => {
                    const status = attendanceMap[student.id] ?? "present";
                    return (
                      <tr key={student.id} className="hover:bg-muted/20 transition-colors">
                        <td className="py-2.5 px-3 text-center text-muted-foreground font-medium">{idx + 1}</td>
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
        </CardContent>
      </Card>
    </div>
  );
}
