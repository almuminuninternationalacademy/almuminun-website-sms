/**
 * Pure calendar & week calculation for the Daarul-Qur'an Holiday Muroja'ah Planner.
 *
 * Uses UTC-safe YYYY-MM-DD arithmetic so date boundaries never drift across timezones.
 */

export interface PlannerDayCell {
  isoDate: string | null;
  dayShort: string; // e.g. "Fri", "Sat"
  dayLabel: string; // e.g. "Fri 18" or blank header
}

export interface PlannerWeekRow {
  weekNumber: number;
  startDate: string | null;
  endDate: string | null;
  dateRangeLabel: string; // e.g. "18 Dec – 24 Dec" or ""
  days: PlannerDayCell[];
}

const DAY_NAMES_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const MONTH_NAMES_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

function parseIsoUtc(iso: string): Date | null {
  const m = iso.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return Number.isNaN(d.getTime()) ? null : d;
}

function toIsoUtc(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function formatShortHumanDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = parseIsoUtc(iso);
  if (!d) return iso;
  return `${d.getUTCDate()} ${MONTH_NAMES_SHORT[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

function formatDayMonth(d: Date): string {
  return `${d.getUTCDate()} ${MONTH_NAMES_SHORT[d.getUTCMonth()]}`;
}

/**
 * Computes the exact holiday weeks from `vacationDate` (current term end date)
 * through the day before `resumptionDate` (next term start date).
 *
 * - Example: `2026-12-18` to `2027-01-10` yields 23 holiday days (Dec 18 – Jan 9)
 *   grouped into 4 week rows with real calendar day labels.
 * - If either date is missing or invalid, returns 4 handwriting-ready blank week rows.
 */
export function computeHolidayWeeks(
  vacationDate?: string | null,
  resumptionDate?: string | null
): {
  weeks: PlannerWeekRow[];
  totalDays: number;
  hasRealDates: boolean;
} {
  const start = vacationDate ? parseIsoUtc(vacationDate) : null;
  const resume = resumptionDate ? parseIsoUtc(resumptionDate) : null;

  if (!start || !resume || resume.getTime() <= start.getTime()) {
    const defaultDays = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"];
    const blankWeeks: PlannerWeekRow[] = Array.from({ length: 4 }, (_, idx) => ({
      weekNumber: idx + 1,
      startDate: null,
      endDate: null,
      dateRangeLabel: "",
      days: defaultDays.map((d) => ({
        isoDate: null,
        dayShort: d,
        dayLabel: d,
      })),
    }));
    return { weeks: blankWeeks, totalDays: 0, hasRealDates: false };
  }

  // Holiday runs from vacationDate (inclusive) to resumptionDate - 1 day (inclusive)
  const lastHoliday = new Date(resume.getTime() - 24 * 60 * 60 * 1000);
  const allDays: Date[] = [];
  const cursor = new Date(start.getTime());
  // Cap at 12 weeks (84 days) to guard against accidental multi-year dates
  while (cursor.getTime() <= lastHoliday.getTime() && allDays.length < 84) {
    allDays.push(new Date(cursor.getTime()));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  const weeks: PlannerWeekRow[] = [];
  for (let i = 0; i < allDays.length; i += 7) {
    const slice = allDays.slice(i, i + 7);
    const first = slice[0];
    const last = slice[slice.length - 1];
    weeks.push({
      weekNumber: weeks.length + 1,
      startDate: toIsoUtc(first),
      endDate: toIsoUtc(last),
      dateRangeLabel:
        first.getTime() === last.getTime()
          ? formatDayMonth(first)
          : `${formatDayMonth(first)} – ${formatDayMonth(last)}`,
      days: slice.map((d) => {
        const short = DAY_NAMES_SHORT[d.getUTCDay()];
        return {
          isoDate: toIsoUtc(d),
          dayShort: short,
          dayLabel: `${short} ${d.getUTCDate()}`,
        };
      }),
    });
  }

  return {
    weeks,
    totalDays: allDays.length,
    hasRealDates: true,
  };
}
