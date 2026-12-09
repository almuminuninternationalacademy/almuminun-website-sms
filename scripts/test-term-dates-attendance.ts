/**
 * Automated Test Suite: Term Start/End Dates & Mon-Sat Default-Present Attendance
 *
 * Verifies:
 * 1. Mon-Sat school-day counting (single days, full weeks, cross-month, leap years, invalid ranges)
 * 2. Previous / Next school-day stepping skipping Sundays and clamping to bounds
 * 3. Attendance date bounds & validation (rejecting Sundays, pre-term, future, and post-term dates)
 * 4. Default-present attendance computation (Report Card vs Live mode, Pending end dates,
 *    absent/excused subtraction, late counted as present, legacy Sunday filtering)
 * 5. Zod validation in updateTermDatesSchema
 * 6. Live Supabase integration check for updating & restoring term dates (zero leftover test data)
 *
 * Run with: npx tsx scripts/test-term-dates-attendance.ts
 */

import * as dotenv from "dotenv";
import { assertNotProduction } from "./lib/production-guard";
dotenv.config({ path: ".env.local" });
assertNotProduction("scripts/test-term-dates-attendance.ts");

import { createClient } from "@supabase/supabase-js";
import {
  computeStudentAttendanceSummary,
  countSchoolDays,
  getAttendanceDateBounds,
  getNextSchoolDay,
  getPreviousSchoolDay,
  getTodayNigeriaDate,
  isSunday,
  isValidIsoDate,
  validateAttendanceDate,
} from "../src/lib/academic/school-days";
import { updateTermDatesSchema } from "../src/lib/admin/schema";

let passed = 0;
let failed = 0;

function assert(condition: boolean, label: string, detail?: string) {
  if (condition) {
    console.log(`  [PASS] ${label}`);
    passed++;
  } else {
    console.error(`  [FAIL] ${label}${detail ? ` — ${detail}` : ""}`);
    failed++;
  }
}

async function main() {
  console.log("=== Term Dates & Mon-Sat Default-Present Attendance Tests ===\n");

  // ------------------------------------------------------------------
  // 1. ISO date validation & Sunday detection
  // ------------------------------------------------------------------
  console.log("1. ISO date validation & Sunday detection");
  assert(isValidIsoDate("2026-11-13"), "Valid date 2026-11-13 accepted");
  assert(isValidIsoDate("2024-02-29"), "Leap day 2024-02-29 accepted");
  assert(!isValidIsoDate("2026-02-29"), "Non-leap 2026-02-29 rejected");
  assert(!isValidIsoDate("2026-02-30"), "Impossible 2026-02-30 rejected");
  assert(!isValidIsoDate("2026/11/13"), "Slash format rejected");
  assert(!isValidIsoDate(null), "Null rejected");

  assert(isSunday("2026-12-06") === true, "2026-12-06 (Sunday) detected as Sunday");
  assert(isSunday("2026-12-05") === false, "2026-12-05 (Saturday) is a school day");
  assert(isSunday("2026-12-07") === false, "2026-12-07 (Monday) is a school day");
  assert(
    /^\d{4}-\d{2}-\d{2}$/.test(getTodayNigeriaDate(new Date("2026-12-08T23:30:00Z"))),
    "getTodayNigeriaDate returns strict YYYY-MM-DD"
  );
  assert(
    getTodayNigeriaDate(new Date("2026-12-08T23:30:00Z")) === "2026-12-09",
    "getTodayNigeriaDate rolls over at 23:00 UTC (midnight Africa/Lagos WAT)"
  );

  // ------------------------------------------------------------------
  // 2. Mon-Sat school-day counting
  // ------------------------------------------------------------------
  console.log("\n2. Mon-Sat school-day counting (countSchoolDays)");
  // 2026-12-07 = Mon, 2026-12-12 = Sat, 2026-12-13 = Sun
  assert(countSchoolDays("2026-12-07", "2026-12-07") === 1, "Single Monday = 1 school day");
  assert(countSchoolDays("2026-12-12", "2026-12-12") === 1, "Single Saturday = 1 school day");
  assert(countSchoolDays("2026-12-13", "2026-12-13") === 0, "Single Sunday = 0 school days");
  assert(countSchoolDays("2026-12-07", "2026-12-12") === 6, "Mon -> Sat = 6 school days");
  assert(countSchoolDays("2026-12-07", "2026-12-13") === 6, "Mon -> Sun (full week) = 6 school days");
  assert(countSchoolDays("2026-12-06", "2026-12-12") === 6, "Sun -> Sat (full week) = 6 school days");
  assert(countSchoolDays("2026-12-05", "2026-12-07") === 2, "Sat -> Mon (skips Sun) = 2 school days");
  assert(countSchoolDays("2026-12-06", "2026-12-13") === 6, "Sun -> next Sun (8 days, 2 Sundays) = 6 school days");
  assert(countSchoolDays("2026-12-07", "2026-12-20") === 12, "2 full weeks (14 days) = 12 school days");
  assert(countSchoolDays("2024-02-01", "2024-02-29") === 25, "Leap February 2024 (29 days, 4 Sundays) = 25 school days");
  assert(countSchoolDays("2026-12-10", "2026-12-07") === 0, "Reversed range returns 0");
  assert(countSchoolDays("2026-12-07", null) === 0, "Pending end date returns 0");

  // ------------------------------------------------------------------
  // 3. Prev / Next school-day navigation (Sunday skipping)
  // ------------------------------------------------------------------
  console.log("\n3. Previous / Next school-day stepping");
  assert(
    getPreviousSchoolDay("2026-12-07", "2026-11-13") === "2026-12-05",
    "Monday previous school day skips Sunday -> Saturday (2026-12-05)"
  );
  assert(
    getNextSchoolDay("2026-12-05", "2026-12-20") === "2026-12-07",
    "Saturday next school day skips Sunday -> Monday (2026-12-07)"
  );
  assert(
    getPreviousSchoolDay("2026-12-07", "2026-12-07") === null,
    "At minDate returns null for previous school day"
  );
  assert(
    getNextSchoolDay("2026-12-08", "2026-12-08") === null,
    "At maxDate returns null for next school day"
  );
  assert(
    getPreviousSchoolDay("2026-12-07", "2026-12-06") === null,
    "When minDate is Sunday before Monday, previous school day is null"
  );

  // ------------------------------------------------------------------
  // 4. Attendance date bounds & server validation
  // ------------------------------------------------------------------
  console.log("\n4. Attendance date bounds & validation");
  const termOpen = { starts_on: "2026-11-13", ends_on: null };
  const boundsNormal = getAttendanceDateBounds(termOpen, "2026-12-08");
  assert(
    boundsNormal.minDate === "2026-11-13" &&
      boundsNormal.maxDate === "2026-12-08" &&
      boundsNormal.defaultDate === "2026-12-08" &&
      boundsNormal.hasValidSchoolDay,
    "Open term bounds clamp to [starts_on, today]"
  );

  const boundsSundayToday = getAttendanceDateBounds(termOpen, "2026-12-06");
  assert(
    boundsSundayToday.maxDate === "2026-12-05" && boundsSundayToday.defaultDate === "2026-12-05",
    "When today is Sunday, defaultDate and maxDate step back to Saturday"
  );

  const termEnded = { starts_on: "2026-11-13", ends_on: "2026-12-04" };
  const boundsEnded = getAttendanceDateBounds(termEnded, "2026-12-08");
  assert(
    boundsEnded.maxDate === "2026-12-04",
    "Ended term clamps maxDate to ends_on even when today is later"
  );

  const termFuture = { starts_on: "2027-01-10", ends_on: null };
  const boundsFuture = getAttendanceDateBounds(termFuture, "2026-12-08");
  assert(
    boundsFuture.hasValidSchoolDay === false,
    "Future starts_on > today reports hasValidSchoolDay = false"
  );

  assert(
    validateAttendanceDate("2026-12-08", termOpen, "2026-12-08").valid === true,
    "Today (Tuesday) within term is valid"
  );
  assert(
    validateAttendanceDate("2026-12-06", termOpen, "2026-12-08").valid === false,
    "Sunday is rejected by validateAttendanceDate"
  );
  assert(
    validateAttendanceDate("2026-11-12", termOpen, "2026-12-08").valid === false,
    "Date before term starts_on is rejected"
  );
  assert(
    validateAttendanceDate("2026-12-09", termOpen, "2026-12-08").valid === false,
    "Future date after today is rejected"
  );
  assert(
    validateAttendanceDate("2026-12-05", termEnded, "2026-12-08").valid === false,
    "Date after term ends_on is rejected"
  );

  // ------------------------------------------------------------------
  // 5. Default-present attendance summary calculation
  // ------------------------------------------------------------------
  console.log("\n5. Default-present attendance summary calculation");
  // 2 full weeks: 2026-12-07 (Mon) -> 2026-12-20 (Sun) = 12 Mon-Sat school days
  const zeroRecordsSummary = computeStudentAttendanceSummary({
    startsOn: "2026-12-07",
    endsOn: "2026-12-20",
    today: "2026-12-20",
    records: [],
    mode: "report_card",
  });
  assert(
    zeroRecordsSummary.totalTermSchoolDays === 12 &&
      zeroRecordsSummary.denominatorDays === 12 &&
      zeroRecordsSummary.effectivePresentDays === 12 &&
      zeroRecordsSummary.attendanceRate === 100,
    "Zero saved records in 12-day term defaults to 12/12 (100%)"
  );

  const mixedSummary = computeStudentAttendanceSummary({
    startsOn: "2026-12-07",
    endsOn: "2026-12-20",
    today: "2026-12-20",
    records: [
      { date: "2026-12-07", status: "present" },
      { date: "2026-12-08", status: "late" }, // counted as present
      { date: "2026-12-09", status: "absent" }, // -1
      { date: "2026-12-10", status: "absent" }, // -1
      { date: "2026-12-11", status: "excused" }, // -1
      { date: "2026-12-13", status: "absent" }, // Sunday -> ignored
      { date: "2026-12-01", status: "absent" }, // before term start -> ignored
    ],
    mode: "report_card",
  });
  assert(
    mixedSummary.denominatorDays === 12 &&
      mixedSummary.effectivePresentDays === 9 &&
      mixedSummary.lateDays === 1 &&
      mixedSummary.absentDays === 2 &&
      mixedSummary.excusedDays === 1 &&
      mixedSummary.attendanceRate === 75,
    "2 absent + 1 excused + 1 late (+ ignored Sunday & pre-term) in 12-day term => 9/12 (75%)"
  );

  const pendingEndSummary = computeStudentAttendanceSummary({
    startsOn: "2026-12-07",
    endsOn: null,
    today: "2026-12-10", // Mon, Tue, Wed, Thu = 4 school days elapsed
    records: [{ date: "2026-12-09", status: "absent" }],
    mode: "live",
  });
  assert(
    pendingEndSummary.isEndDatePending === true &&
      pendingEndSummary.totalTermSchoolDays === null &&
      pendingEndSummary.elapsedSchoolDays === 4 &&
      pendingEndSummary.denominatorDays === 4 &&
      pendingEndSummary.effectivePresentDays === 3 &&
      pendingEndSummary.attendanceRate === 75,
    "Pending end date uses elapsed Mon-Sat school days (3/4 = 75%)"
  );

  const midTermLiveVsReport = {
    live: computeStudentAttendanceSummary({
      startsOn: "2026-12-07",
      endsOn: "2026-12-20", // 12 total term days
      today: "2026-12-10", // 4 elapsed days
      records: [{ date: "2026-12-09", status: "absent" }],
      mode: "live",
    }),
    report: computeStudentAttendanceSummary({
      startsOn: "2026-12-07",
      endsOn: "2026-12-20",
      today: "2026-12-10",
      records: [{ date: "2026-12-09", status: "absent" }],
      mode: "report_card",
    }),
  };
  assert(
    midTermLiveVsReport.live.denominatorDays === 4 &&
      midTermLiveVsReport.live.effectivePresentDays === 3 &&
      midTermLiveVsReport.live.totalTermSchoolDays === 12,
    "Live Parent Portal mode mid-term uses elapsed days (3/4) while exposing totalTermSchoolDays (12)"
  );
  assert(
    midTermLiveVsReport.report.denominatorDays === 12 &&
      midTermLiveVsReport.report.effectivePresentDays === 11,
    "Report Card mode uses full starts_on..ends_on term total (11/12)"
  );

  // ------------------------------------------------------------------
  // 6. Zod schema validation (updateTermDatesSchema)
  // ------------------------------------------------------------------
  console.log("\n6. updateTermDatesSchema validation");
  const sampleUuid = "34eccf8e-0928-4357-821d-035ce63bf793";
  const validWithEnd = updateTermDatesSchema.safeParse({
    termId: sampleUuid,
    startsOn: "2026-11-13",
    endsOn: "2026-12-20",
  });
  assert(validWithEnd.success === true, "Valid startsOn + endsOn passes");

  const validPendingNull = updateTermDatesSchema.safeParse({
    termId: sampleUuid,
    startsOn: "2026-11-13",
    endsOn: null,
  });
  assert(
    validPendingNull.success && validPendingNull.data.endsOn === null,
    "endsOn: null (Pending) passes"
  );

  const validPendingEmpty = updateTermDatesSchema.safeParse({
    termId: sampleUuid,
    startsOn: "2026-11-13",
    endsOn: "",
  });
  assert(
    validPendingEmpty.success && validPendingEmpty.data.endsOn === null,
    "endsOn: '' coerces to null (Pending)"
  );

  const invalidOrder = updateTermDatesSchema.safeParse({
    termId: sampleUuid,
    startsOn: "2026-12-10",
    endsOn: "2026-12-01",
  });
  assert(invalidOrder.success === false, "endsOn < startsOn is rejected");

  const invalidCalendar = updateTermDatesSchema.safeParse({
    termId: sampleUuid,
    startsOn: "2026-02-30",
    endsOn: null,
  });
  assert(invalidCalendar.success === false, "Impossible calendar date 2026-02-30 is rejected");

  // ------------------------------------------------------------------
  // 7. Live Supabase round-trip check (strictly restored in finally)
  // ------------------------------------------------------------------
  console.log("\n7. Live Supabase term date round-trip (non-destructive)");
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (supabaseUrl && serviceKey) {
    const adminClient = createClient(supabaseUrl, serviceKey);
    const { data: currentTerm, error: fetchErr } = await adminClient
      .from("terms")
      .select("id, starts_on, ends_on")
      .eq("is_current", true)
      .single();

    assert(!fetchErr && Boolean(currentTerm), "Fetched active term from live database");

    if (currentTerm) {
      const origStartsOn = currentTerm.starts_on;
      const origEndsOn = currentTerm.ends_on;
      try {
        const { error: updErr } = await adminClient
          .from("terms")
          .update({ starts_on: "2026-11-13", ends_on: "2026-12-19" })
          .eq("id", currentTerm.id);
        assert(!updErr, "Updated starts_on and ends_on on active term");

        const { data: verified } = await adminClient
          .from("terms")
          .select("starts_on, ends_on")
          .eq("id", currentTerm.id)
          .single();
        assert(
          verified?.starts_on === "2026-11-13" && verified?.ends_on === "2026-12-19",
          "Verified persisted starts_on & ends_on values"
        );
      } finally {
        await adminClient
          .from("terms")
          .update({ starts_on: origStartsOn, ends_on: origEndsOn })
          .eq("id", currentTerm.id);
      }

      const { data: restored } = await adminClient
        .from("terms")
        .select("starts_on, ends_on")
        .eq("id", currentTerm.id)
        .single();
      assert(
        restored?.starts_on === origStartsOn && restored?.ends_on === origEndsOn,
        "Restored active term dates cleanly to original state"
      );
    }
  } else {
    console.log("  [SKIP] Supabase env vars missing — skipped live DB round-trip");
  }

  console.log(`\n=== Results: ${passed} passed, ${failed} failed ===`);
  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Unhandled test error:", err);
  process.exit(1);
});
