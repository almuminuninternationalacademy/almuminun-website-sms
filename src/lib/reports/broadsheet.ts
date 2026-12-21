import type { ClassReportCardsCalculation } from "@/lib/reports/engine";

export interface BroadsheetSubjectColumn {
  sectionSubjectId: string;
  code: string;
  abbreviation: string;
  name: string;
  isSubmitted: boolean;
  /** Class average across actively enrolled students with a score in this column. */
  classAverage: number | null;
  scoredCount: number;
  enrolledCount: number;
}

export interface BroadsheetScoreCell {
  enrolled: boolean;
  obtained: number | null;
  grade: string | null;
  /** True when the score comes from an unsubmitted draft (preview toggle only). */
  isDraft: boolean;
}

export interface BroadsheetStudentRow {
  studentId: string;
  admissionNumber: string;
  fullName: string;
  scoresBySubjectId: Record<string, BroadsheetScoreCell>;
  enrolledSubjectCount: number;
  totalObtained: number;
  totalObtainable: number;
  percentage: number;
  grade: string;
  remark: string;
  rank: number;
  positionOrdinal: string;
}

export interface BroadsheetPerformanceSummary {
  enrolledSubjectCount: number;
  totalObtained: number;
  totalObtainable: number;
  percentage: number;
  grade: string;
  remark: string;
  positionOrdinal: string;
  rank: number;
}

export interface ClassBroadsheetData {
  classId: string;
  className: string;
  academicSection: "primary" | "jss" | "sss" | "daarul_quran";
  termId: string;
  termName: string;
  sessionLabel: string;
  includesDrafts: boolean;
  columns: BroadsheetSubjectColumn[];
  rows: BroadsheetStudentRow[];
  stats: {
    studentCount: number;
    classAveragePct: number;
    highestPct: number;
    lowestPct: number;
    passCount: number; // >= 50%
    submittedSubjectCount: number;
    totalSubjectCount: number;
  };
}

/**
 * Builds a structured class broadsheet matrix from an already-computed
 * `ClassReportCardsCalculation` so grading, obtainable marks, and percentage
 * ranking strictly reuse the single report card engine.
 */
export function buildClassBroadsheet(
  calc: ClassReportCardsCalculation,
  options?: { includesDrafts?: boolean }
): ClassBroadsheetData {
  const includesDrafts = options?.includesDrafts === true;

  // Collect all unique assigned subjects seen across students
  const colMetaMap = new Map<
    string,
    {
      sectionSubjectId: string;
      code: string;
      abbreviation: string;
      name: string;
      isSubmitted: boolean;
      scoreSum: number;
      scoredCount: number;
      enrolledCount: number;
    }
  >();

  for (const stu of calc.students) {
    for (const sub of stu.subjects) {
      let col = colMetaMap.get(sub.sectionSubjectId);
      if (!col) {
        col = {
          sectionSubjectId: sub.sectionSubjectId,
          code: sub.subjectCode,
          abbreviation:
            sub.subjectAbbreviation ||
            sub.subjectCode.split("-").pop() ||
            sub.subjectCode,
          name: sub.subjectName,
          isSubmitted: sub.isSubmitted !== false,
          scoreSum: 0,
          scoredCount: 0,
          enrolledCount: 0,
        };
        colMetaMap.set(sub.sectionSubjectId, col);
      }
      col.enrolledCount += 1;
      if (sub.obtained !== null) {
        col.scoreSum += sub.obtained;
        col.scoredCount += 1;
      }
    }
  }

  const columns: BroadsheetSubjectColumn[] = Array.from(colMetaMap.values())
    .sort((a, b) => a.code.localeCompare(b.code))
    .map((c) => ({
      sectionSubjectId: c.sectionSubjectId,
      code: c.code,
      abbreviation: c.abbreviation,
      name: c.name,
      isSubmitted: c.isSubmitted,
      classAverage:
        c.scoredCount > 0
          ? Math.round((c.scoreSum / c.scoredCount) * 10) / 10
          : null,
      scoredCount: c.scoredCount,
      enrolledCount: c.enrolledCount,
    }));

  const rows: BroadsheetStudentRow[] = calc.students.map((stu) => {
    const scoresBySubjectId: Record<string, BroadsheetScoreCell> = {};
    const subMap = new Map(stu.subjects.map((s) => [s.sectionSubjectId, s]));

    for (const col of columns) {
      const sub = subMap.get(col.sectionSubjectId);
      if (!sub) {
        scoresBySubjectId[col.sectionSubjectId] = {
          enrolled: false,
          obtained: null,
          grade: null,
          isDraft: false,
        };
      } else {
        scoresBySubjectId[col.sectionSubjectId] = {
          enrolled: true,
          obtained: sub.obtained,
          grade: sub.gradeInfo?.grade ?? null,
          isDraft: sub.isSubmitted === false && sub.obtained !== null,
        };
      }
    }

    return {
      studentId: stu.studentId,
      admissionNumber: stu.admissionNumber,
      fullName: stu.fullName,
      scoresBySubjectId,
      enrolledSubjectCount: stu.enrolledSubjectCount,
      totalObtained: stu.totalObtained,
      totalObtainable: stu.totalObtainable,
      percentage: stu.percentage,
      grade: stu.grade.grade,
      remark: stu.grade.remark,
      rank: stu.rank,
      positionOrdinal: stu.positionOrdinal,
    };
  });

  const studentCount = rows.length;
  const pctValues = rows.map((r) => r.percentage);
  const classAveragePct =
    studentCount > 0
      ? Math.round((pctValues.reduce((a, b) => a + b, 0) / studentCount) * 100) /
        100
      : 0;
  const highestPct = studentCount > 0 ? Math.max(...pctValues) : 0;
  const lowestPct = studentCount > 0 ? Math.min(...pctValues) : 0;
  const passCount = rows.filter((r) => r.percentage >= 50).length;
  const submittedSubjectCount = columns.filter((c) => c.isSubmitted).length;

  return {
    classId: calc.classId,
    className: calc.className,
    academicSection: calc.academicSection,
    termId: calc.termId,
    termName: calc.termName,
    sessionLabel: calc.sessionLabel,
    includesDrafts,
    columns,
    rows,
    stats: {
      studentCount,
      classAveragePct,
      highestPct,
      lowestPct,
      passCount,
      submittedSubjectCount,
      totalSubjectCount: columns.length,
    },
  };
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? "" : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Generates an RFC-4180 CSV export of the class broadsheet.
 */
export function buildBroadsheetCsv(data: ClassBroadsheetData): string {
  const headers = [
    "Position",
    "Admission No",
    "Student Name",
    ...data.columns.map(
      (c) => `${c.abbreviation}${c.isSubmitted ? "" : " (Pending)"}`
    ),
    "Subjects",
    "Total Obtained",
    "Total Obtainable",
    "Percentage (%)",
    "Grade",
    "Remark",
  ];

  const lines: string[] = [headers.map(escapeCsvCell).join(",")];

  for (const row of data.rows) {
    const cells: (string | number)[] = [
      row.positionOrdinal,
      row.admissionNumber,
      row.fullName,
      ...data.columns.map((col) => {
        const cell = row.scoresBySubjectId[col.sectionSubjectId];
        if (!cell || !cell.enrolled) return "N/E";
        if (cell.obtained === null) return "-";
        return cell.isDraft ? `${cell.obtained}*` : cell.obtained;
      }),
      row.enrolledSubjectCount,
      row.totalObtained,
      row.totalObtainable,
      row.percentage,
      row.grade,
      row.remark,
    ];
    lines.push(cells.map(escapeCsvCell).join(","));
  }

  // Footer class average row
  const avgCells: (string | number)[] = [
    "",
    "",
    "CLASS AVERAGE",
    ...data.columns.map((c) => (c.classAverage !== null ? c.classAverage : "-")),
    "",
    "",
    "",
    data.stats.classAveragePct,
    "",
    "",
  ];
  lines.push(avgCells.map(escapeCsvCell).join(","));

  return lines.join("\r\n");
}
