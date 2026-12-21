"use client";

import * as React from "react";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  ChevronDown,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  LayoutGrid,
  Printer,
  Search,
  Table2,
  AlertTriangle,
} from "lucide-react";
import {
  buildBroadsheetCsv,
  type ClassBroadsheetData,
} from "@/lib/reports/broadsheet";
import { sanitizePdfFilenamePart } from "@/lib/reports/filename";

interface ClassBroadsheetTableProps {
  data: ClassBroadsheetData;
  /** Default collapsed inside remarks/reports pages so comments remain prominent. */
  defaultExpanded?: boolean;
  /** Dedicated full-page A4 landscape print view. */
  printMode?: boolean;
  /** Link to open the dedicated full-width / printable broadsheet page. */
  fullViewHref?: string;
  /** Optional href to toggle `?drafts=1` server-side preview. */
  draftToggleHref?: string;
  /** Optional callback when a student row is clicked (e.g. scroll to their comment card). */
  onSelectStudent?: (studentId: string) => void;
}

function getGradeCellClass(grade: string | null, isDraft: boolean): string {
  if (isDraft) {
    return "bg-amber-50/80 text-amber-900 dark:bg-amber-950/30 dark:text-amber-200 italic";
  }
  switch (grade) {
    case "A":
      return "text-emerald-800 bg-emerald-50/60 dark:text-emerald-300 dark:bg-emerald-950/30 font-bold";
    case "B":
      return "text-blue-800 bg-blue-50/50 dark:text-blue-300 dark:bg-blue-950/30 font-semibold";
    case "C":
      return "text-slate-800 dark:text-slate-200";
    case "D":
    case "E":
      return "text-amber-800 bg-amber-50/40 dark:text-amber-300 dark:bg-amber-950/20";
    case "F":
      return "text-red-700 bg-red-50/60 dark:text-red-300 dark:bg-red-950/30 font-semibold";
    default:
      return "text-muted-foreground";
  }
}

export function ClassBroadsheetTable({
  data,
  defaultExpanded = false,
  printMode = false,
  fullViewHref,
  draftToggleHref,
  onSelectStudent,
}: ClassBroadsheetTableProps) {
  const [expanded, setExpanded] = React.useState(printMode || defaultExpanded);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [sortBy, setSortBy] = React.useState<"rank" | "name">("rank");
  const [mobileView, setMobileView] = React.useState<"cards" | "matrix">("cards");

  const pendingColumns = React.useMemo(
    () => data.columns.filter((c) => !c.isSubmitted),
    [data.columns]
  );

  const visibleRows = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? data.rows.filter(
          (r) =>
            r.fullName.toLowerCase().includes(q) ||
            r.admissionNumber.toLowerCase().includes(q)
        )
      : data.rows;

    return [...filtered].sort((a, b) => {
      if (sortBy === "name") {
        return a.fullName.localeCompare(b.fullName);
      }
      if (a.rank !== b.rank) return a.rank - b.rank;
      return a.fullName.localeCompare(b.fullName);
    });
  }, [data.rows, searchQuery, sortBy]);

  const handleDownloadCsv = () => {
    const csv = buildBroadsheetCsv(data);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const safeClass = sanitizePdfFilenamePart(data.className);
    const safeTerm = sanitizePdfFilenamePart(`${data.termName}-${data.sessionLabel}`);
    const draftSuffix = data.includesDrafts ? "_DRAFT-PREVIEW" : "";
    link.href = url;
    link.setAttribute(
      "download",
      `${safeClass}_Broadsheet_${safeTerm}${draftSuffix}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <Card
      className={
        printMode
          ? "border-none shadow-none bg-white text-slate-900"
          : "border-border/70 shadow-xs overflow-hidden"
      }
    >
      {/* Header / Collapse Toggle */}
      <CardHeader
        className={`pb-3 ${
          printMode
            ? "p-0 pb-2"
            : "p-3.5 sm:p-4 bg-muted/20 border-b border-border/60"
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              {!printMode ? (
                <button
                  type="button"
                  onClick={() => setExpanded((prev) => !prev)}
                  className="flex items-center gap-1.5 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-xs"
                  aria-expanded={expanded}
                >
                  {expanded ? (
                    <ChevronDown className="h-4 w-4 text-blue-600 shrink-0" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-blue-600 shrink-0" />
                  )}
                  <CardTitle className="text-sm sm:text-base font-bold">
                    {data.className} — Class Broadsheet
                  </CardTitle>
                </button>
              ) : (
                <CardTitle className="text-base font-black uppercase tracking-tight">
                  {data.className} — Class Performance Broadsheet
                </CardTitle>
              )}

              <Badge
                variant="outline"
                className="text-[10px] font-mono bg-background"
              >
                {data.stats.submittedSubjectCount}/{data.stats.totalSubjectCount} Submitted
              </Badge>

              {data.includesDrafts && (
                <Badge className="text-[10px] bg-amber-500/15 text-amber-800 dark:text-amber-200 border border-amber-500/40 gap-1">
                  <AlertTriangle className="h-3 w-3" />
                  Draft Preview (Not Official)
                </Badge>
              )}
            </div>

            <CardDescription className="text-[11px] mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>
                <strong>{data.stats.studentCount}</strong> students
              </span>
              <span>•</span>
              <span>
                Class Avg: <strong>{data.stats.classAveragePct}%</strong>
              </span>
              <span>•</span>
              <span>
                High: <strong className="text-emerald-700 dark:text-emerald-400">{data.stats.highestPct}%</strong>
              </span>
              <span>•</span>
              <span>
                Pass (≥50%): <strong>{data.stats.passCount}/{data.stats.studentCount}</strong>
              </span>
            </CardDescription>
          </div>

          {/* Action Buttons */}
          {!printMode && (
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {draftToggleHref && (
                <Link href={draftToggleHref}>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className={`h-7 px-2.5 text-[11px] font-semibold gap-1 cursor-pointer ${
                      data.includesDrafts
                        ? "border-amber-500/60 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-200"
                        : ""
                    }`}
                  >
                    {data.includesDrafts ? (
                      <>
                        <EyeOff className="h-3 w-3" />
                        <span>Submitted Only</span>
                      </>
                    ) : (
                      <>
                        <Eye className="h-3 w-3" />
                        <span>Preview Drafts</span>
                      </>
                    )}
                  </Button>
                </Link>
              )}

              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleDownloadCsv}
                disabled={data.rows.length === 0}
                className="h-7 px-2.5 text-[11px] font-semibold gap-1 cursor-pointer"
              >
                <Download className="h-3 w-3" />
                <span>CSV</span>
              </Button>

              {fullViewHref && (
                <Link href={fullViewHref} target="_blank">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 px-2.5 text-[11px] font-semibold gap-1 cursor-pointer"
                  >
                    <Printer className="h-3 w-3 text-blue-600" />
                    <span className="hidden sm:inline">Print (Landscape)</span>
                    <span className="sm:hidden">Print</span>
                    <ExternalLink className="h-2.5 w-2.5 text-muted-foreground" />
                  </Button>
                </Link>
              )}
            </div>
          )}
        </div>
      </CardHeader>

      {expanded && (
        <CardContent className={printMode ? "p-0 pt-2 space-y-2" : "p-3 sm:p-4 space-y-3"}>
          {/* Pending subjects notice */}
          {pendingColumns.length > 0 && (
            <div className="rounded-md border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-2">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-600" />
              <div>
                <strong>
                  {pendingColumns.length} subject{pendingColumns.length === 1 ? "" : "s"} not yet submitted:
                </strong>{" "}
                {pendingColumns.map((c) => `${c.name} (${c.abbreviation})`).join(", ")}.
                {data.includesDrafts
                  ? " Draft preview scores are marked with * and are NOT official."
                  : " Cells remain blank (-) until each teacher submits."}
              </div>
            </div>
          )}

          {/* Controls Toolbar (hidden in print) */}
          {!printMode && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 print:hidden">
              <div className="relative flex-1 sm:max-w-xs">
                <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search student or admission no..."
                  className="h-8 pl-8 text-xs"
                />
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-2">
                {/* Sort Toggle */}
                <div className="inline-flex rounded-md border border-border overflow-hidden text-[11px]">
                  <button
                    type="button"
                    onClick={() => setSortBy("rank")}
                    className={`px-2.5 py-1 font-semibold cursor-pointer ${
                      sortBy === "rank"
                        ? "bg-blue-600 text-white"
                        : "bg-background text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    By Rank
                  </button>
                  <button
                    type="button"
                    onClick={() => setSortBy("name")}
                    className={`px-2.5 py-1 font-semibold cursor-pointer border-l border-border ${
                      sortBy === "name"
                        ? "bg-blue-600 text-white"
                        : "bg-background text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    A–Z
                  </button>
                </div>

                {/* Mobile Cards / Matrix Switcher */}
                <div className="inline-flex md:hidden rounded-md border border-border overflow-hidden text-[11px]">
                  <button
                    type="button"
                    onClick={() => setMobileView("cards")}
                    className={`px-2 py-1 flex items-center gap-1 cursor-pointer ${
                      mobileView === "cards"
                        ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                        : "bg-background text-muted-foreground"
                    }`}
                    aria-label="Card view"
                  >
                    <LayoutGrid className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileView("matrix")}
                    className={`px-2 py-1 flex items-center gap-1 cursor-pointer border-l border-border ${
                      mobileView === "matrix"
                        ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                        : "bg-background text-muted-foreground"
                    }`}
                    aria-label="Table view"
                  >
                    <Table2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {visibleRows.length === 0 ? (
            <div className="p-6 text-center text-xs text-muted-foreground border border-dashed rounded-lg">
              No students match your filter.
            </div>
          ) : (
            <>
              {/* Mobile Summary Cards View (hidden on md+ and in printMode) */}
              {!printMode && mobileView === "cards" && (
                <div className="grid grid-cols-1 gap-2.5 md:hidden print:hidden">
                  {visibleRows.map((row) => (
                    <div
                      key={row.studentId}
                      onClick={() => onSelectStudent?.(row.studentId)}
                      className={`p-3 rounded-lg border border-border/80 bg-card space-y-2 ${
                        onSelectStudent ? "cursor-pointer active:bg-accent/50" : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-foreground truncate">
                            {row.fullName}
                          </p>
                          <p className="text-[10px] font-mono text-muted-foreground">
                            {row.admissionNumber} • {row.enrolledSubjectCount} subjects
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="inline-block text-[11px] font-black text-blue-700 dark:text-blue-300 bg-blue-500/10 px-2 py-0.5 rounded-full">
                            {row.positionOrdinal}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-center rounded-md bg-muted/40 p-1.5 text-[11px]">
                        <div>
                          <span className="block text-[9px] uppercase text-muted-foreground">Total</span>
                          <span className="font-mono font-bold">
                            {row.totalObtained}/{row.totalObtainable}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[9px] uppercase text-muted-foreground">Percent</span>
                          <span className="font-mono font-bold">{row.percentage}%</span>
                        </div>
                        <div>
                          <span className="block text-[9px] uppercase text-muted-foreground">Grade</span>
                          <span className="font-bold">{row.grade}</span>
                        </div>
                      </div>

                      {/* Compact per-subject pill grid */}
                      <div className="flex flex-wrap gap-1">
                        {data.columns.map((col) => {
                          const cell = row.scoresBySubjectId[col.sectionSubjectId];
                          if (!cell || !cell.enrolled) return null;
                          return (
                            <span
                              key={col.sectionSubjectId}
                              title={`${col.name}${col.isSubmitted ? "" : " (Pending)"}`}
                              className={`text-[9.5px] font-mono px-1.5 py-0.5 rounded border border-border/60 ${getGradeCellClass(
                                cell.grade,
                                cell.isDraft
                              )}`}
                            >
                              {col.abbreviation}:{" "}
                              {cell.obtained !== null
                                ? `${cell.obtained}${cell.isDraft ? "*" : ""}`
                                : "-"}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Full Matrix Table (always visible on md+, printMode, or mobile matrix toggle) */}
              <div
                className={`${
                  !printMode && mobileView === "cards" ? "hidden md:block" : "block"
                } overflow-x-auto border border-slate-300 dark:border-border rounded-md print:overflow-visible print:border-slate-800`}
              >
                <table
                  className={`w-full border-collapse text-left ${
                    printMode
                      ? "text-[7.5px] leading-tight"
                      : "text-[11px] leading-tight"
                  }`}
                >
                  <thead>
                    <tr className="bg-blue-950 text-white border-b border-slate-700">
                      <th
                        className={`py-1.5 px-1.5 text-center font-bold border-r border-slate-700 ${
                          printMode
                            ? "w-6"
                            : "sticky left-0 z-20 bg-blue-950 w-8 min-w-8"
                        }`}
                      >
                        #
                      </th>
                      <th
                        className={`py-1.5 px-2 font-bold border-r border-slate-700 ${
                          printMode
                            ? "min-w-[110px]"
                            : "sticky left-8 z-20 bg-blue-950 min-w-[150px] max-w-[180px]"
                        }`}
                      >
                        Student
                      </th>

                      {data.columns.map((col) => (
                        <th
                          key={col.sectionSubjectId}
                          title={`${col.name} (${col.code}) — ${
                            col.isSubmitted ? "Submitted" : "Pending submission"
                          }`}
                          className={`py-1.5 px-1 text-center font-bold border-r border-slate-700 whitespace-nowrap ${
                            !col.isSubmitted ? "bg-amber-900/80 text-amber-100" : ""
                          }`}
                        >
                          <div>{col.abbreviation}</div>
                          {!col.isSubmitted && (
                            <div className="text-[7px] font-semibold uppercase text-amber-200">
                              Pend
                            </div>
                          )}
                        </th>
                      ))}

                      <th className="py-1.5 px-1.5 text-center font-bold border-r border-slate-700 bg-slate-900">
                        Subj
                      </th>
                      <th className="py-1.5 px-1.5 text-center font-bold border-r border-slate-700 bg-slate-900 whitespace-nowrap">
                        Total
                      </th>
                      <th className="py-1.5 px-1.5 text-center font-bold border-r border-slate-700 bg-blue-900">
                        %
                      </th>
                      <th className="py-1.5 px-1 text-center font-bold border-r border-slate-700 bg-blue-900">
                        Grd
                      </th>
                      <th className="py-1.5 px-1.5 text-center font-bold bg-blue-900">
                        Pos
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-border">
                    {visibleRows.map((row, idx) => (
                      <tr
                        key={row.studentId}
                        onClick={() => onSelectStudent?.(row.studentId)}
                        className={`${
                          idx % 2 === 0
                            ? "bg-white dark:bg-card"
                            : "bg-slate-50/70 dark:bg-muted/20"
                        } ${
                          onSelectStudent
                            ? "hover:bg-blue-50/60 dark:hover:bg-blue-950/30 cursor-pointer"
                            : ""
                        }`}
                      >
                        <td
                          className={`py-1 px-1 text-center font-mono text-muted-foreground border-r border-slate-200 dark:border-border ${
                            printMode
                              ? ""
                              : "sticky left-0 z-10 bg-inherit"
                          }`}
                        >
                          {idx + 1}
                        </td>
                        <td
                          className={`py-1 px-2 border-r border-slate-200 dark:border-border ${
                            printMode
                              ? ""
                              : "sticky left-8 z-10 bg-inherit"
                          }`}
                        >
                          <div className="font-semibold text-foreground truncate max-w-[165px]">
                            {row.fullName}
                          </div>
                          {!printMode && (
                            <div className="text-[9.5px] font-mono text-muted-foreground">
                              {row.admissionNumber}
                            </div>
                          )}
                        </td>

                        {data.columns.map((col) => {
                          const cell = row.scoresBySubjectId[col.sectionSubjectId];
                          if (!cell || !cell.enrolled) {
                            return (
                              <td
                                key={col.sectionSubjectId}
                                className="py-1 px-1 text-center font-mono text-slate-300 dark:text-slate-600 border-r border-slate-200 dark:border-border"
                                title="Not enrolled / exempted"
                              >
                                —
                              </td>
                            );
                          }
                          return (
                            <td
                              key={col.sectionSubjectId}
                              className={`py-1 px-1 text-center font-mono border-r border-slate-200 dark:border-border ${getGradeCellClass(
                                cell.grade,
                                cell.isDraft
                              )}`}
                            >
                              {cell.obtained !== null
                                ? `${cell.obtained}${cell.isDraft ? "*" : ""}`
                                : "-"}
                            </td>
                          );
                        })}

                        <td className="py-1 px-1 text-center font-mono border-r border-slate-200 dark:border-border">
                          {row.enrolledSubjectCount}
                        </td>
                        <td className="py-1 px-1.5 text-center font-mono font-bold whitespace-nowrap border-r border-slate-200 dark:border-border">
                          {row.totalObtained}/{row.totalObtainable}
                        </td>
                        <td className="py-1 px-1.5 text-center font-mono font-extrabold text-blue-900 dark:text-blue-300 border-r border-slate-200 dark:border-border">
                          {row.percentage}%
                        </td>
                        <td className="py-1 px-1 text-center font-bold border-r border-slate-200 dark:border-border">
                          {row.grade}
                        </td>
                        <td className="py-1 px-1.5 text-center font-extrabold text-blue-900 dark:text-blue-300">
                          {row.positionOrdinal}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-200/80 dark:bg-muted font-bold border-t-2 border-slate-400 dark:border-border">
                      <td
                        colSpan={2}
                        className={`py-1.5 px-2 text-left uppercase tracking-wide text-[10px] border-r border-slate-300 dark:border-border ${
                          printMode ? "" : "sticky left-0 z-10 bg-slate-200/95 dark:bg-muted"
                        }`}
                      >
                        Class Average
                      </td>
                      {data.columns.map((col) => (
                        <td
                          key={col.sectionSubjectId}
                          className="py-1.5 px-1 text-center font-mono text-[10px] border-r border-slate-300 dark:border-border"
                        >
                          {col.classAverage !== null ? col.classAverage : "-"}
                        </td>
                      ))}
                      <td className="py-1.5 px-1 text-center border-r border-slate-300 dark:border-border">
                        —
                      </td>
                      <td className="py-1.5 px-1 text-center border-r border-slate-300 dark:border-border">
                        —
                      </td>
                      <td className="py-1.5 px-1.5 text-center font-mono text-blue-950 dark:text-blue-200 border-r border-slate-300 dark:border-border">
                        {data.stats.classAveragePct}%
                      </td>
                      <td colSpan={2} className="py-1.5 px-1 text-center text-[9.5px] text-muted-foreground">
                        {data.stats.passCount}/{data.stats.studentCount} pass
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {!printMode && (
                <p className="text-[10px] text-muted-foreground md:hidden">
                  Tap the table icon above to view the full horizontally scrollable matrix, or tap any student card to jump to their remark.
                </p>
              )}
            </>
          )}
        </CardContent>
      )}
    </Card>
  );
}
