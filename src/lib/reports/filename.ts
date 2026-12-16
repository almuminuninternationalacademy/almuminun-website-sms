/**
 * Pure filename sanitization & PDF document title builders for Report Cards.
 *
 * Ensures Chrome "Save as PDF" and server-side Content-Disposition produce
 * clean, filesystem-safe filenames while preserving Arabic and Unicode letters.
 */

const FORBIDDEN_FILENAME_CHARS = /[\/\\:*?"<>|]/g;

/**
 * Sanitizes a single filename segment:
 * - Replaces `/`, `\`, `:`, `*`, `?`, `"`, `<`, `>`, `|` with `-`
 * - Collapses whitespace to `-`
 * - Collapses consecutive `-` to a single `-`
 * - Trims leading/trailing `-`
 * - Preserves Arabic and other Unicode letters/digits
 */
export function sanitizePdfFilenamePart(input: string, maxLength = 80): string {
  const cleaned = input
    .trim()
    .replace(FORBIDDEN_FILENAME_CHARS, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");

  if (maxLength > 0 && cleaned.length > maxLength) {
    return cleaned.slice(0, maxLength).replace(/-+$/g, "");
  }
  return cleaned;
}

function formatTermSegment(termName: string): string {
  const lower = termName.trim().toLowerCase();
  if (lower === "first" || lower === "1st") return "First-Term";
  if (lower === "second" || lower === "2nd") return "Second-Term";
  if (lower === "third" || lower === "3rd") return "Third-Term";
  return sanitizePdfFilenamePart(termName);
}

/**
 * Builds the student report card PDF filename (without `.pdf` extension):
 * `{ADMISSION_NO}_{STUDENT_NAME}_{CLASS}_{TERM}-{SESSION}`
 *
 * Example:
 * `ALM-2024-0003_ABDUL-FATTAH-ABDUS-SALAM_Primary-1_First-Term-2026-2027`
 */
export function buildStudentReportFilename(params: {
  admissionNumber: string;
  studentName: string;
  className: string;
  termName: string;
  sessionLabel: string;
}): string {
  const adm = sanitizePdfFilenamePart(params.admissionNumber, 40);
  const name = sanitizePdfFilenamePart(params.studentName, 80);
  const cls = sanitizePdfFilenamePart(params.className, 40);
  const term = formatTermSegment(params.termName);
  const session = sanitizePdfFilenamePart(params.sessionLabel, 24);
  const termSession = [term, session].filter(Boolean).join("-");

  return [adm, name, cls, termSession].filter(Boolean).join("_");
}

/**
 * Builds the class bulk report cards PDF filename (without `.pdf` extension):
 * `{CLASS}_{TERM}-{SESSION}_Report-Cards`
 */
export function buildClassReportFilename(params: {
  className: string;
  termName: string;
  sessionLabel: string;
}): string {
  const cls = sanitizePdfFilenamePart(params.className, 40);
  const term = formatTermSegment(params.termName);
  const session = sanitizePdfFilenamePart(params.sessionLabel, 24);
  const termSession = [term, session].filter(Boolean).join("-");

  return [cls, termSession, "Report-Cards"].filter(Boolean).join("_");
}

function stripApostrophes(input: string): string {
  return input.replace(/['’`]/g, "");
}

/**
 * Builds the Holiday Muroja'ah Planner PDF filename for a single student:
 * `{ADMISSION_NO}_{NAME}_{CIRCLE}_Holiday-Murojaah-Planner_{TERM}-{SESSION}`
 * (no `/` or apostrophes).
 */
export function buildHolidayPlannerStudentFilename(params: {
  admissionNumber: string;
  studentName: string;
  circleName: string;
  termName: string;
  sessionLabel: string;
}): string {
  const adm = sanitizePdfFilenamePart(stripApostrophes(params.admissionNumber), 40);
  const name = sanitizePdfFilenamePart(stripApostrophes(params.studentName), 80);
  const circle = sanitizePdfFilenamePart(stripApostrophes(params.circleName), 40);
  const term = formatTermSegment(params.termName);
  const session = sanitizePdfFilenamePart(stripApostrophes(params.sessionLabel), 24);
  const termSession = [term, session].filter(Boolean).join("-");

  return [adm, name, circle, "Holiday-Murojaah-Planner", termSession]
    .filter(Boolean)
    .join("_");
}

/**
 * Builds the Holiday Muroja'ah Planner PDF filename for an entire Circle:
 * `{CIRCLE}_Holiday-Murojaah-Planner_{TERM}-{SESSION}`
 */
export function buildHolidayPlannerCircleFilename(params: {
  circleName: string;
  termName: string;
  sessionLabel: string;
}): string {
  const circle = sanitizePdfFilenamePart(stripApostrophes(params.circleName), 40);
  const term = formatTermSegment(params.termName);
  const session = sanitizePdfFilenamePart(stripApostrophes(params.sessionLabel), 24);
  const termSession = [term, session].filter(Boolean).join("-");

  return [circle, "Holiday-Murojaah-Planner", termSession]
    .filter(Boolean)
    .join("_");
}
