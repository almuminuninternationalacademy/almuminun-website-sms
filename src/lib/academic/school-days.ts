/**
 * Al-Muminun School Calendar & Attendance Math
 *
 * Business rules:
 * - School runs Monday through Saturday (Sunday excluded).
 * - Term start date defaults to creation date (Africa/Lagos); term end date remains
 *   Pending (null) until explicitly set by an administrator.
 * - Total school days for a term = inclusive Monday–Saturday count from starts_on to ends_on.
 * - All students default to Present on every school day unless updated and saved by the
 *   Form Master (present & late count as present; absent & excused subtract from present days).
 */

export type AttendanceStatusValue = "present" | "absent" | "late" | "excused";

export interface TermDateWindow {
  starts_on: string | null;
  ends_on: string | null;
}

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 86_400_000;

/**
 * Validates strict YYYY-MM-DD format and calendar existence (rejects e.g. 2026-02-30).
 */
export function isValidIsoDate(dateStr: string | null | undefined): dateStr is string {
  if (!dateStr || !ISO_DATE_REGEX.test(dateStr)) return false;
  const [y, m, d] = dateStr.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  return (
    utc.getUTCFullYear() === y &&
    utc.getUTCMonth() === m - 1 &&
    utc.getUTCDate() === d
  );
}

function parseUtcDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function formatUtcDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Returns today's YYYY-MM-DD date in Nigeria local time (Africa/Lagos, WAT / UTC+1).
 */
export function getTodayNigeriaDate(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = parts.find((p) => p.type === "year")?.value ?? String(now.getUTCFullYear());
  const month = parts.find((p) => p.type === "month")?.value ?? String(now.getUTCMonth() + 1).padStart(2, "0");
  const day = parts.find((p) => p.type === "day")?.value ?? String(now.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Returns true if the given ISO date falls on a Sunday (non-school day).
 */
export function isSunday(dateStr: string): boolean {
  if (!isValidIsoDate(dateStr)) return false;
  return parseUtcDate(dateStr).getUTCDay() === 0;
}

/**
 * Shifts a valid YYYY-MM-DD date by deltaDays in UTC.
 */
export function addDays(dateStr: string, deltaDays: number): string {
  const utc = parseUtcDate(dateStr);
  utc.setUTCDate(utc.getUTCDate() + deltaDays);
  return formatUtcDate(utc);
}

/**
 * Formats YYYY-MM-DD as a compact human-readable UTC date (e.g. "13 Nov 2026").
 */
export function formatShortDate(dateStr: string | null | undefined): string {
  if (!isValidIsoDate(dateStr)) return "Pending";
  return parseUtcDate(dateStr).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/**
 * Counts inclusive Monday–Saturday school days between startDate and endDate (Sundays excluded).
 * Returns 0 if either date is missing/invalid or endDate < startDate.
 */
export function countSchoolDays(
  startDate: string | null | undefined,
  endDate: string | null | undefined
): number {
  if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) return 0;
  if (endDate < startDate) return 0;

  const startUtc = parseUtcDate(startDate);
  const endUtc = parseUtcDate(endDate);
  const totalDays = Math.floor((endUtc.getTime() - startUtc.getTime()) / MS_PER_DAY) + 1;

  const fullWeeks = Math.floor(totalDays / 7);
  const remainder = totalDays % 7;
  const startDow = startUtc.getUTCDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat

  let extraSundays = 0;
  if (remainder > 0 && (startDow === 0 || startDow + remainder > 7)) {
    extraSundays = 1;
  }

  return totalDays - (fullWeeks + extraSundays);
}

/**
 * Returns the previous Monday–Saturday date strictly before dateStr and >= minDate,
 * skipping Sundays. Returns null if no valid school day exists.
 */
export function getPreviousSchoolDay(dateStr: string, minDate: string): string | null {
  if (!isValidIsoDate(dateStr) || !isValidIsoDate(minDate)) return null;
  let candidate = addDays(dateStr, -1);
  if (isSunday(candidate)) {
    candidate = addDays(candidate, -1);
  }
  return candidate >= minDate ? candidate : null;
}

/**
 * Returns the next Monday–Saturday date strictly after dateStr and <= maxDate,
 * skipping Sundays. Returns null if no valid school day exists.
 */
export function getNextSchoolDay(dateStr: string, maxDate: string): string | null {
  if (!isValidIsoDate(dateStr) || !isValidIsoDate(maxDate)) return null;
  let candidate = addDays(dateStr, 1);
  if (isSunday(candidate)) {
    candidate = addDays(candidate, 1);
  }
  return candidate <= maxDate ? candidate : null;
}

export interface AttendanceDateBounds {
  minDate: string;
  maxDate: string;
  defaultDate: string;
  hasValidSchoolDay: boolean;
}

/**
 * Computes the navigable [minDate, maxDate] window for Form Master attendance:
 * starts_on -> min(today, ends_on ?? today), adjusted off Sundays at the bounds.
 */
export function getAttendanceDateBounds(
  term: TermDateWindow,
  today: string = getTodayNigeriaDate()
): AttendanceDateBounds {
  const rawMin = isValidIsoDate(term.starts_on) ? term.starts_on : today;
  const rawMax =
    isValidIsoDate(term.ends_on) && term.ends_on < today ? term.ends_on : today;

  if (rawMin > rawMax) {
    return {
      minDate: rawMin,
      maxDate: rawMax,
      defaultDate: rawMin,
      hasValidSchoolDay: false,
    };
  }

  const minDate = isSunday(rawMin) ? addDays(rawMin, 1) : rawMin;
  const maxDate = isSunday(rawMax) ? addDays(rawMax, -1) : rawMax;

  if (minDate > maxDate) {
    return {
      minDate: rawMin,
      maxDate: rawMax,
      defaultDate: rawMax,
      hasValidSchoolDay: false,
    };
  }

  return {
    minDate,
    maxDate,
    defaultDate: maxDate,
    hasValidSchoolDay: true,
  };
}

export type AttendanceDateValidationResult =
  | { valid: true }
  | { valid: false; reason: string };

/**
 * Server- and client-side guard for attendance dates.
 * Enforces: valid ISO date, not Sunday, >= term.starts_on, <= today, and <= term.ends_on (if set).
 */
export function validateAttendanceDate(
  dateStr: string,
  term: TermDateWindow,
  today: string = getTodayNigeriaDate()
): AttendanceDateValidationResult {
  if (!isValidIsoDate(dateStr)) {
    return { valid: false, reason: "Invalid attendance date format (expected YYYY-MM-DD)." };
  }

  if (isSunday(dateStr)) {
    return {
      valid: false,
      reason: "School runs Monday to Saturday. Attendance cannot be recorded on a Sunday.",
    };
  }

  if (isValidIsoDate(term.starts_on) && dateStr < term.starts_on) {
    return {
      valid: false,
      reason: `Attendance date cannot be earlier than the term start date (${formatShortDate(term.starts_on)}).`,
    };
  }

  if (dateStr > today) {
    return {
      valid: false,
      reason: `Attendance cannot be recorded for a future date after today (${formatShortDate(today)}).`,
    };
  }

  if (isValidIsoDate(term.ends_on) && dateStr > term.ends_on) {
    return {
      valid: false,
      reason: `Attendance date cannot be after the term end date (${formatShortDate(term.ends_on)}).`,
    };
  }

  return { valid: true };
}

export interface StudentAttendanceSummary {
  /** Inclusive Mon-Sat school days between starts_on and ends_on, or null while ends_on is Pending. */
  totalTermSchoolDays: number | null;
  /** Inclusive Mon-Sat school days elapsed from starts_on up to min(today, ends_on ?? today). */
  elapsedSchoolDays: number;
  /** Denominator used for effectivePresentDays and attendanceRate. */
  denominatorDays: number;
  /** Effective days present under default-present rule (present + late + unmarked school days). */
  effectivePresentDays: number;
  /** Explicit recorded status counts within the active Mon-Sat window. */
  explicitPresentDays: number;
  lateDays: number;
  absentDays: number;
  excusedDays: number;
  /** Percentage (0-100) rounded to nearest integer. */
  attendanceRate: number;
  isEndDatePending: boolean;
}

export function computeStudentAttendanceSummary(params: {
  startsOn: string | null;
  endsOn: string | null;
  today?: string;
  records: ReadonlyArray<{ date: string; status: AttendanceStatusValue }>;
  /**
   * "report_card": uses full term school days (starts_on -> ends_on) whenever ends_on is set,
   *                falling back to elapsed school days only while ends_on is Pending.
   * "live": uses elapsed school days (starts_on -> min(today, ends_on ?? today)) so mid-term
   *         parent views do not count un-lived future days as already attended.
   */
  mode?: "report_card" | "live";
}): StudentAttendanceSummary {
  const today = params.today ?? getTodayNigeriaDate();
  const mode = params.mode ?? "report_card";
  const hasStart = isValidIsoDate(params.startsOn);
  const hasEnd = isValidIsoDate(params.endsOn);

  const totalTermSchoolDays =
    hasStart && hasEnd && params.endsOn! >= params.startsOn!
      ? countSchoolDays(params.startsOn, params.endsOn)
      : null;

  const elapsedEnd = hasEnd && params.endsOn! < today ? params.endsOn! : today;
  const elapsedSchoolDays =
    hasStart && elapsedEnd >= params.startsOn!
      ? countSchoolDays(params.startsOn, elapsedEnd)
      : 0;

  let denominatorDays: number;
  let rangeEnd: string | null;

  if (mode === "report_card" && totalTermSchoolDays !== null) {
    denominatorDays = totalTermSchoolDays;
    rangeEnd = params.endsOn;
  } else {
    denominatorDays = elapsedSchoolDays;
    rangeEnd = hasStart && elapsedEnd >= params.startsOn! ? elapsedEnd : null;
  }

  // Deduplicate by date and keep only Mon-Sat dates inside [startsOn, rangeEnd]
  const byDate = new Map<string, AttendanceStatusValue>();
  for (const r of params.records) {
    if (!isValidIsoDate(r.date) || isSunday(r.date)) continue;
    if (hasStart && r.date < params.startsOn!) continue;
    if (rangeEnd && r.date > rangeEnd) continue;
    byDate.set(r.date, r.status);
  }

  let explicitPresentDays = 0;
  let lateDays = 0;
  let absentDays = 0;
  let excusedDays = 0;

  for (const status of byDate.values()) {
    if (status === "present") explicitPresentDays++;
    else if (status === "late") lateDays++;
    else if (status === "absent") absentDays++;
    else if (status === "excused") excusedDays++;
  }

  // Fallback if term has no starts_on configured at all (pre-migration safety)
  if (!hasStart) {
    const recordedTotal = byDate.size;
    const effective = explicitPresentDays + lateDays;
    return {
      totalTermSchoolDays: null,
      elapsedSchoolDays: recordedTotal,
      denominatorDays: recordedTotal,
      effectivePresentDays: effective,
      explicitPresentDays,
      lateDays,
      absentDays,
      excusedDays,
      attendanceRate: recordedTotal > 0 ? Math.round((effective / recordedTotal) * 100) : 0,
      isEndDatePending: true,
    };
  }

  // Default-present semantics: present & late count as present; absent & excused subtract
  const notPresentDays = absentDays + excusedDays;
  const effectivePresentDays = Math.max(0, denominatorDays - notPresentDays);
  const attendanceRate =
    denominatorDays > 0 ? Math.round((effectivePresentDays / denominatorDays) * 100) : 0;

  return {
    totalTermSchoolDays,
    elapsedSchoolDays,
    denominatorDays,
    effectivePresentDays,
    explicitPresentDays,
    lateDays,
    absentDays,
    excusedDays,
    attendanceRate,
    isEndDatePending: totalTermSchoolDays === null,
  };
}
