import type { StudentReportCalculation } from "@/lib/reports/engine";
import type { ResolvedReportSignatures } from "@/lib/reports/signatures";

export interface MissingReportFieldItem {
  key:
    | "next_term_begins"
    | "teacher_remark"
    | "admin_comment"
    | "subject_scores"
    | "hifz_records"
    | "report_signatures";
  label: string;
  detail: string;
}

/**
 * Inspects a single student or a whole class report batch for missing
 * optional/expected fields before printing or downloading.
 */
export function getMissingReportFields(params: {
  academicSection: "primary" | "jss" | "sss" | "daarul_quran";
  nextTermBegins: string | null;
  students: StudentReportCalculation[];
  signatures?: ResolvedReportSignatures;
}): MissingReportFieldItem[] {
  const { academicSection, nextTermBegins, students, signatures } = params;
  const items: MissingReportFieldItem[] = [];
  const headTitle =
    academicSection === "primary"
      ? "Headmaster / Headmistress's Comment"
      : academicSection === "daarul_quran"
        ? "Head of Daarul-Qur'an's Comment"
        : "Principal's Comment";

  if (!nextTermBegins || !nextTermBegins.trim()) {
    items.push({
      key: "next_term_begins",
      label: "Next Term Resumption Date",
      detail: '"NEXT TERM BEGINS" will appear blank on the report card.',
    });
  }

  if (signatures && signatures.warnings.length > 0) {
    items.push({
      key: "report_signatures",
      label: "Report Card Signatures / Stamp",
      detail: signatures.warnings.join(" "),
    });
  }

  if (students.length === 0) {
    return items;
  }

  const missingTeacher = students.filter(
    (s) => !s.formTeacherRemark || !s.formTeacherRemark.trim()
  );
  if (missingTeacher.length > 0) {
    const sample = missingTeacher
      .slice(0, 3)
      .map((s) => s.fullName)
      .join(", ");
    items.push({
      key: "teacher_remark",
      label: "Class Teacher's Comment",
      detail:
        students.length === 1
          ? "Class Teacher's Comment has not been entered yet."
          : `Missing for ${missingTeacher.length} of ${students.length} student(s) (e.g. ${sample}${missingTeacher.length > 3 ? ", ..." : ""}).`,
    });
  }

  const missingAdmin = students.filter(
    (s) => !s.adminComment || !s.adminComment.trim()
  );
  if (missingAdmin.length > 0) {
    const sample = missingAdmin
      .slice(0, 3)
      .map((s) => s.fullName)
      .join(", ");
    items.push({
      key: "admin_comment",
      label: headTitle,
      detail:
        students.length === 1
          ? `${headTitle} has not been entered yet.`
          : `Missing for ${missingAdmin.length} of ${students.length} student(s) (e.g. ${sample}${missingAdmin.length > 3 ? ", ..." : ""}).`,
    });
  }

  const missingScores = students.filter((s) =>
    s.subjects.some((sub) => sub.obtained === null)
  );
  if (missingScores.length > 0) {
    const sample = missingScores
      .slice(0, 3)
      .map((s) => s.fullName)
      .join(", ");
    items.push({
      key: "subject_scores",
      label: "Incomplete Subject Scores",
      detail:
        students.length === 1
          ? `${missingScores[0].subjects.filter((sub) => sub.obtained === null).length} enrolled subject(s) have no recorded score yet.`
          : `${missingScores.length} student(s) have unscored subjects (e.g. ${sample}${missingScores.length > 3 ? ", ..." : ""}).`,
    });
  }

  if (academicSection === "daarul_quran") {
    const missingHifz = students.filter((s) => !s.hifzRecord);
    if (missingHifz.length > 0) {
      const sample = missingHifz
        .slice(0, 3)
        .map((s) => s.fullName)
        .join(", ");
      items.push({
        key: "hifz_records",
        label: "Qur'an Memorization Report (Hifz)",
        detail:
          students.length === 1
            ? "Qur'an Memorization Report has not been entered yet (will print with blank lines)."
            : `Missing for ${missingHifz.length} of ${students.length} student(s) (e.g. ${sample}${missingHifz.length > 3 ? ", ..." : ""}). Blank lines will print; publishing is not blocked.`,
      });
    }
  }

  return items;
}
