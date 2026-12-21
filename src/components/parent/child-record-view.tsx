"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  CalendarCheck,
  FileCheck2,
  FileDown,
  ArrowLeft,
  Clock,
  CheckCircle2,
  XCircle,
  Award,
  Phone,
  ShieldAlert,
} from "lucide-react";
import type { StudentReportCalculation } from "@/lib/reports/engine";
import {
  computeStudentAttendanceSummary,
  formatShortDate,
} from "@/lib/academic/school-days";
import {
  formatTermDisplayName,
  getSchoolContactPhones,
} from "@/lib/restrictions/schema";
import {
  STUDENT_STATUS_META,
  isActiveStudentStatus,
  type StudentStatus,
} from "@/lib/students/status";

export interface AttendanceRecordItem {
  id: string;
  date: string;
  status: "present" | "absent" | "late" | "excused";
}

export interface ParentTermOption {
  id: string;
  name: string;
  sessionLabel: string;
  isCurrent: boolean;
}

export interface ParentResultRestrictionNotice {
  reason: string;
  restrictedAt: string;
}

export interface ChildRecordViewProps {
  student: {
    id: string;
    fullName: string;
    admissionNumber: string;
    relationship: string;
    className: string;
    section: "primary" | "jss" | "sss" | "daarul_quran";
    sessionLabel: string;
    status?: StudentStatus;
  };
  currentTerm: {
    id: string;
    name: string;
    startsOn: string | null;
    endsOn: string | null;
  };
  availableTerms?: ParentTermOption[];
  todayDate: string;
  isPublished: boolean;
  nextTermBegins?: string | null;
  attendanceRecords: AttendanceRecordItem[];
  reportCalculation?: StudentReportCalculation | null;
  resultRestriction?: ParentResultRestrictionNotice | null;
}

export function ChildRecordView({
  student,
  currentTerm,
  availableTerms = [],
  todayDate,
  isPublished,
  nextTermBegins,
  attendanceRecords,
  reportCalculation,
  resultRestriction = null,
}: ChildRecordViewProps) {
  const [activeTab, setActiveTab] = React.useState<"results" | "attendance" | "report">("results");
  const contactPhones = React.useMemo(() => getSchoolContactPhones(), []);
  const isRestricted = Boolean(resultRestriction);
  const studentStatus: StudentStatus = student.status ?? "active";
  const isStudentActive = isActiveStudentStatus(studentStatus);

  // Attendance statistics (ungated, Mon-Sat default-present semantics)
  const attSummary = computeStudentAttendanceSummary({
    startsOn: currentTerm.startsOn,
    endsOn: currentTerm.endsOn,
    today: todayDate,
    records: attendanceRecords,
    mode: "live",
  });
  const totalDays = attSummary.denominatorDays;
  const presentDays = attSummary.effectivePresentDays;
  const lateDays = attSummary.lateDays;
  const absentDays = attSummary.absentDays;
  const attendanceRate = attSummary.attendanceRate;

  const termTitle =
    currentTerm.name === "first"
      ? "First Term"
      : currentTerm.name === "second"
        ? "Second Term"
        : "Third Term";

  return (
    <div className="space-y-6">
      {/* Top Navigation & Term Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/portal/parent">
          <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" />
            <span>Back to All Children</span>
          </Button>
        </Link>

        {availableTerms.length > 1 && (
          <div className="flex items-center gap-1.5 flex-wrap">
            {availableTerms.map((t) => {
              const isSelected = t.id === currentTerm.id;
              return (
                <Link
                  key={t.id}
                  href={`/portal/parent/${student.id}?termId=${t.id}`}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    isSelected
                      ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                      : "bg-card text-muted-foreground border-border/70 hover:bg-muted hover:text-foreground"
                  }`}
                >
                  {formatTermDisplayName(t.name, t.sessionLabel)}
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {/* Child Summary Profile Card */}
      <div className="rounded-2xl border border-border/70 bg-card p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300">
              {student.section.toUpperCase()} SECTION
            </span>
            <span className="text-[10px] font-semibold text-muted-foreground">
              {student.relationship}
            </span>
            {!isStudentActive && (
              <span
                className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${STUDENT_STATUS_META[studentStatus].badgeClass}`}
              >
                {STUDENT_STATUS_META[studentStatus].label} • Past Records Only
              </span>
            )}
          </div>

          <h1 className="text-xl sm:text-2xl font-black text-foreground">{student.fullName}</h1>

          <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground pt-0.5">
            <span>
              Class: <strong className="text-foreground">{student.className}</strong>
            </span>
            <span>•</span>
            <span>
              Admission No: <strong className="font-mono text-foreground">{student.admissionNumber}</strong>
            </span>
            <span>•</span>
            <span>
              Session: <strong className="text-foreground">{student.sessionLabel}</strong>
            </span>
          </div>
        </div>

        {/* Quick PDF action if results are published AND not restricted */}
        {isPublished && !isRestricted && (
          <a
            href={`/api/pdf/report-card/${student.id}/${currentTerm.id}`}
            download
            className="shrink-0"
          >
            <Button className="bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs gap-1.5 py-2 px-4 shadow-sm">
              <FileDown className="h-4 w-4 text-sky-300" />
              <span>Download Official PDF</span>
            </Button>
          </a>
        )}
      </div>

      {/* Navigation Tabs */}
      <div className="border-b border-border/60 flex items-center gap-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab("results")}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all cursor-pointer ${activeTab === "results"
              ? "border-blue-600 text-blue-600 dark:text-sky-400 font-extrabold"
              : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
        >
          <Award className="h-4 w-4" />
          <span>Academic Results</span>
        </button>

        {isStudentActive && (
          <button
            onClick={() => setActiveTab("attendance")}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all cursor-pointer ${activeTab === "attendance"
                ? "border-blue-600 text-blue-600 dark:text-sky-400 font-extrabold"
                : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
          >
            <CalendarCheck className="h-4 w-4" />
            <span>Attendance Register</span>
            {attendanceRecords.length > 0 && (
              <span className="text-[10px] bg-muted px-1.5 py-0.2 rounded font-mono">
                {attSummary.totalTermSchoolDays ?? totalDays} days
              </span>
            )}
          </button>
        )}

        <button
          onClick={() => setActiveTab("report")}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all cursor-pointer ${activeTab === "report"
              ? "border-blue-600 text-blue-600 dark:text-sky-400 font-extrabold"
              : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
        >
          <FileCheck2 className="h-4 w-4" />
          <span>Official Report Card</span>
          {isPublished && !isRestricted && (
            <span className="text-[9.5px] bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 px-1.5 py-0.2 rounded font-bold uppercase">
              Ready
            </span>
          )}
        </button>
      </div>

      {/* Tab 1: Results View (Restriction & Publication Gated) */}
      {activeTab === "results" && (
        <div className="space-y-6">
          {isRestricted && resultRestriction ? (
            <div className="rounded-2xl border border-amber-500/35 bg-amber-50/50 dark:bg-amber-950/20 p-6 sm:p-10 text-center space-y-5 max-w-2xl mx-auto">
              <div className="h-14 w-14 rounded-2xl bg-amber-500/15 text-amber-700 dark:text-amber-400 flex items-center justify-center mx-auto">
                <ShieldAlert className="h-7 w-7" />
              </div>
              <div className="space-y-2">
                <h3 className="text-base sm:text-lg font-extrabold text-foreground">
                  Results for {termTitle} are currently unavailable
                </h3>
                <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed max-w-lg mx-auto bg-card/80 border border-border/70 rounded-xl p-4">
                  {resultRestriction.reason}
                </p>
              </div>
              <div className="space-y-2 pt-2 border-t border-border/50">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Contact School Management
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {contactPhones.map((p) => (
                    <a
                      key={p.href}
                      href={p.href}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border/70 bg-card hover:bg-muted text-xs font-semibold text-blue-700 dark:text-sky-400 transition-colors"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      <span>{p.display}</span>
                    </a>
                  ))}
                </div>
                <p className="text-[11px] text-muted-foreground pt-1">
                  Attendance records and other terms remain accessible normally.
                </p>
              </div>
            </div>
          ) : !isPublished || !reportCalculation ? (
            <div className="rounded-2xl border border-dashed border-border p-8 sm:p-12 text-center bg-card space-y-4">
              <div className="h-14 w-14 rounded-2xl bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 flex items-center justify-center mx-auto">
                <Clock className="h-7 w-7" />
              </div>
              <div className="space-y-1.5 max-w-md mx-auto">
                <h3 className="text-base font-bold text-foreground">
                  Results for {termTitle} Not Yet Published
                </h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Academic scores and Form Master remarks for this term are currently undergoing final administrative compilation and verification.
                </p>
                <p className="text-[11px] text-muted-foreground pt-1">
                  Once published by the administration, your child&apos;s full subject scores and report card will appear here instantly.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Performance Key Metrics (Position intentionally hidden for parents) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-4 rounded-xl border border-border/60 bg-card">
                  <span className="text-[10px] text-muted-foreground font-bold uppercase block">
                    Average Score
                  </span>
                  <span className="text-xl font-black text-foreground mt-1 block">
                    {reportCalculation.percentage}%
                  </span>
                  <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                    Grade {reportCalculation.grade.grade} ({reportCalculation.grade.remark})
                  </span>
                </div>

                <div className="p-4 rounded-xl border border-border/60 bg-card">
                  <span className="text-[10px] text-muted-foreground font-bold uppercase block">
                    Total Obtained
                  </span>
                  <span className="text-xl font-black text-foreground mt-1 block">
                    {reportCalculation.totalObtained} / {reportCalculation.totalObtainable}
                  </span>
                  <span className="text-[10px] text-muted-foreground">Across {reportCalculation.enrolledSubjectCount} subjects</span>
                </div>

                <div className="p-4 rounded-xl border border-border/60 bg-card">
                  <span className="text-[10px] text-muted-foreground font-bold uppercase block">
                    Next Term Begins
                  </span>
                  <span className="text-sm font-bold text-foreground mt-1.5 block">
                    {nextTermBegins || "—"}
                  </span>
                  <span className="text-[10px] text-muted-foreground">Resumption Date</span>
                </div>
              </div>

              {/* Subject Scores Table */}
              <div className="border border-border/70 rounded-xl overflow-hidden bg-card shadow-xs">
                <div className="p-4 border-b border-border/60 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-foreground">
                    Continuous Assessment &amp; Examination Breakdown
                  </h3>
                  <span className="text-xs text-muted-foreground">
                    {termTitle} • {student.sessionLabel}
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border bg-muted/40 text-[11px] font-bold text-muted-foreground uppercase">
                        <th className="py-2.5 px-4">Subject</th>
                        <th className="py-2.5 px-3 text-center">CA Test (40)</th>
                        <th className="py-2.5 px-3 text-center">Exam (60)</th>
                        <th className="py-2.5 px-3 text-center">Total (100)</th>
                        <th className="py-2.5 px-3 text-center">Grade</th>
                        <th className="py-2.5 px-4 text-left">Remark</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {reportCalculation.subjects.map((sub) => (
                        <tr key={sub.sectionSubjectId} className="hover:bg-muted/20">
                          <td className="py-2.5 px-4 font-semibold text-foreground">
                            {sub.subjectName}
                            <span dir="rtl" className="block text-[10px] font-serif text-muted-foreground">
                              {sub.arabicName}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono">
                            {sub.caTotal !== null ? sub.caTotal : "-"}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono">
                            {sub.exam !== null ? sub.exam : "-"}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono font-bold text-blue-600 dark:text-sky-400">
                            {sub.obtained !== null ? sub.obtained : "-"}
                          </td>
                          <td className="py-2.5 px-3 text-center font-bold">
                            {sub.gradeInfo?.grade || "-"}
                          </td>
                          <td className="py-2.5 px-4 text-xs font-medium text-muted-foreground">
                            {sub.remark || sub.gradeInfo?.remark || "-"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Teacher Remarks Box */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-border/60 bg-card space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
                    Class Teacher&apos;s Remark
                  </span>
                  {reportCalculation.formTeacherRemark ? (
                    <p className="text-xs italic text-foreground leading-relaxed">
                      &ldquo;{reportCalculation.formTeacherRemark}&rdquo;
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground">—</p>
                  )}
                </div>

                <div className="p-4 rounded-xl border border-border/60 bg-card space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
                    Principal / Headmaster&apos;s Comment
                  </span>
                  {reportCalculation.adminComment ? (
                    <p className="text-xs italic text-foreground leading-relaxed">
                      &ldquo;{reportCalculation.adminComment}&rdquo;
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground">—</p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Attendance Register View (Blank/notice when not recorded for this term) */}
      {activeTab === "attendance" && (
        <div className="space-y-6">
          {attendanceRecords.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border p-8 sm:p-12 text-center bg-card space-y-2">
              <CalendarCheck className="h-8 w-8 text-muted-foreground mx-auto" />
              <h3 className="font-bold text-sm text-foreground">
                Attendance Not Recorded for {termTitle}
              </h3>
              <p className="text-xs text-muted-foreground max-w-md mx-auto">
                Daily attendance registers were not marked on the portal for this term, so school-day counts are left blank.
              </p>
            </div>
          ) : (
            <>
              {/* Metrics summary */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-4 rounded-xl border border-border/60 bg-card">
                  <span className="text-[10px] text-muted-foreground font-bold uppercase block">Attendance Rate</span>
                  <span className="text-xl font-black text-emerald-600 dark:text-emerald-400 mt-1 block">
                    {attendanceRate}%
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    {attSummary.totalTermSchoolDays !== null
                      ? `${attSummary.elapsedSchoolDays} of ${attSummary.totalTermSchoolDays} term days`
                      : "Term end date pending"}
                  </span>
                </div>

                <div className="p-4 rounded-xl border border-border/60 bg-card">
                  <span className="text-[10px] text-muted-foreground font-bold uppercase block">Days Present</span>
                  <span className="text-xl font-black text-foreground mt-1 block">{presentDays}</span>
                  <span className="text-[10px] text-muted-foreground">
                    Out of {totalDays} school days (Mon–Sat)
                  </span>
                </div>

                <div className="p-4 rounded-xl border border-border/60 bg-card">
                  <span className="text-[10px] text-muted-foreground font-bold uppercase block">Days Late</span>
                  <span className="text-xl font-black text-amber-600 mt-1 block">{lateDays}</span>
                  <span className="text-[10px] text-muted-foreground">Counted as present</span>
                </div>

                <div className="p-4 rounded-xl border border-border/60 bg-card">
                  <span className="text-[10px] text-muted-foreground font-bold uppercase block">Days Absent</span>
                  <span className="text-xl font-black text-red-600 mt-1 block">{absentDays}</span>
                  <span className="text-[10px] text-muted-foreground">
                    {attSummary.excusedDays > 0
                      ? `Plus ${attSummary.excusedDays} excused`
                      : "Unexcused absences"}
                  </span>
                </div>
              </div>

              {/* Daily Attendance Log */}
              <div className="border border-border/70 rounded-xl overflow-hidden bg-card shadow-xs">
                <div className="p-4 border-b border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <div>
                    <h3 className="text-sm font-bold text-foreground">
                      Daily Attendance Register — {termTitle}
                    </h3>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      School runs Monday–Saturday ({formatShortDate(currentTerm.startsOn)} →{" "}
                      {currentTerm.endsOn ? formatShortDate(currentTerm.endsOn) : "End Date Pending"}). Students default to Present unless updated by the Form Master.
                    </p>
                  </div>
                  <span className="text-xs text-muted-foreground shrink-0">
                    Form Master Register
                  </span>
                </div>

                <div className="divide-y divide-border/60 max-h-96 overflow-y-auto">
                  {attendanceRecords.map((att) => {
                    const dateStr = new Date(`${att.date}T00:00:00Z`).toLocaleDateString("en-GB", {
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                      timeZone: "UTC",
                    });

                    return (
                      <div
                        key={att.id}
                        className="p-3.5 sm:px-4 flex items-center justify-between text-xs hover:bg-muted/20"
                      >
                        <span className="font-semibold text-foreground">{dateStr}</span>

                        {att.status === "present" ? (
                          <span className="px-2.5 py-0.5 rounded-full font-bold text-[10px] bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3" />
                            <span>Present (حاضر)</span>
                          </span>
                        ) : att.status === "late" ? (
                          <span className="px-2.5 py-0.5 rounded-full font-bold text-[10px] bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            <span>Late (متأخر)</span>
                          </span>
                        ) : att.status === "excused" ? (
                          <span className="px-2.5 py-0.5 rounded-full font-bold text-[10px] bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 flex items-center gap-1">
                            <span>Excused (معذور)</span>
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full font-bold text-[10px] bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-300 flex items-center gap-1">
                            <XCircle className="h-3 w-3" />
                            <span>Absent (غائب)</span>
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Tab 3: Official Report Card Download View */}
      {activeTab === "report" && (
        <div className="space-y-6">
          {isRestricted && resultRestriction ? (
            <div className="rounded-2xl border border-amber-500/35 bg-amber-50/50 dark:bg-amber-950/20 p-6 sm:p-10 text-center space-y-5 max-w-2xl mx-auto">
              <div className="h-14 w-14 rounded-2xl bg-amber-500/15 text-amber-700 dark:text-amber-400 flex items-center justify-center mx-auto">
                <ShieldAlert className="h-7 w-7" />
              </div>
              <div className="space-y-2">
                <h3 className="text-base sm:text-lg font-extrabold text-foreground">
                  Results for {termTitle} are currently unavailable
                </h3>
                <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed max-w-lg mx-auto bg-card/80 border border-border/70 rounded-xl p-4">
                  {resultRestriction.reason}
                </p>
              </div>
              <div className="space-y-2 pt-2 border-t border-border/50">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Contact School Management
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {contactPhones.map((p) => (
                    <a
                      key={p.href}
                      href={p.href}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border/70 bg-card hover:bg-muted text-xs font-semibold text-blue-700 dark:text-sky-400 transition-colors"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      <span>{p.display}</span>
                    </a>
                  ))}
                </div>
                <p className="text-[11px] text-muted-foreground pt-1">
                  Report card PDF download will become available immediately once the restriction is lifted.
                </p>
              </div>
            </div>
          ) : !isPublished ? (
            <div className="rounded-2xl border border-dashed border-border p-8 sm:p-12 text-center bg-card space-y-3">
              <Clock className="h-8 w-8 text-amber-600 mx-auto" />
              <h3 className="font-bold text-sm text-foreground">Report Card Not Published</h3>
              <p className="text-xs text-muted-foreground max-w-md mx-auto">
                Official terminal report cards become downloadable immediately upon batch publication by the administration.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-border/80 bg-card p-6 sm:p-8 space-y-5 text-center max-w-xl mx-auto shadow-sm">
              <div className="h-16 w-16 rounded-2xl bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 flex items-center justify-center mx-auto">
                <FileCheck2 className="h-8 w-8 text-blue-600" />
              </div>

              <div className="space-y-1.5">
                <h3 className="text-lg font-black text-foreground">
                  Official Terminal Report Sheet Ready
                </h3>
                <p className="text-xs text-muted-foreground">
                  High-fidelity printable bilingual report sheet for {student.fullName} ({student.admissionNumber}) for {termTitle} {student.sessionLabel}.
                </p>
              </div>

              <div className="pt-2">
                <a
                  href={`/api/pdf/report-card/${student.id}/${currentTerm.id}`}
                  download
                >
                  <Button size="lg" className="bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs gap-2 py-3 px-6 shadow-md">
                    <FileDown className="h-4 w-4 text-sky-300" />
                    <span>Download Official Report Card (PDF)</span>
                  </Button>
                </a>
              </div>

              <p className="text-[10px] text-muted-foreground">
                Document generated with authentic Arabic-Indic numerals, institutional watermark, and administrative sign-offs.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
