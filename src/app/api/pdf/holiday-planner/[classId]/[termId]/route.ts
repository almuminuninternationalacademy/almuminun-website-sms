import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { fetchActiveStudentsForClass } from "@/lib/students/active-query";
import { getCanonicalSchoolIdentity } from "@/lib/settings/school-identity.server";
import {
  generateHolidayMurojaahPlannerHtml,
  type HolidayPlannerStudentInput,
} from "@/lib/pdf/holiday-planner-template";
import { renderHtmlToPdf } from "@/lib/pdf/render";
import {
  buildHolidayPlannerCircleFilename,
  buildHolidayPlannerStudentFilename,
} from "@/lib/reports/filename";
import type {
  HifzProgressUnit,
  HifzRating,
  HifzTermRecordView,
} from "@/lib/daarul-quran/hifz";

export const runtime = "nodejs";
export const maxDuration = 60;

interface RouteParams {
  params: Promise<{
    classId: string;
    termId: string;
  }>;
}

/**
 * Server-side PDF endpoint for the Daarul-Qur'an Holiday Muroja'ah Planner.
 *
 * - Admin / Circle Form Master ONLY (parents and unauthorized teachers receive 403).
 * - Excludes non-active students (uses shared `fetchActiveStudentsForClass`).
 * - Supports `?studentId=<uuid>` for a single student or no query param for the
 *   whole Circle as one multi-page A4 PDF (one page per active student).
 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  const { classId, termId } = await params;
  const studentIdParam = request.nextUrl.searchParams.get("studentId")?.trim() || null;

  const supabase = await createClient();

  // 1. Authenticate user
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, role, section_scope")
    .eq("id", user.id)
    .single();

  if (!profile) {
    return NextResponse.json({ error: "Profile not found" }, { status: 403 });
  }

  // Parents are explicitly NOT permitted to access the Holiday Planner in this version
  if (profile.role === "parent" || (profile.role !== "admin" && profile.role !== "teacher")) {
    return NextResponse.json(
      { error: "Forbidden: Holiday Muroja'ah Planner is an admin/staff document only." },
      { status: 403 }
    );
  }

  // 2. Verify class is Daarul-Qur'an
  const { data: cls } = await supabase
    .from("classes")
    .select("id, name, academic_section, sessions(label)")
    .eq("id", classId)
    .single();

  if (!cls) {
    return NextResponse.json({ error: "Class not found" }, { status: 404 });
  }

  if (cls.academic_section !== "daarul_quran") {
    return NextResponse.json(
      { error: "Holiday Muroja'ah Planner is only available for Daarul-Qur'an Circles." },
      { status: 400 }
    );
  }

  // 3. Authorize staff (Admin or Form Master of this Circle for this term)
  if (profile.role === "teacher") {
    const { data: fmRow } = await supabase
      .from("class_teachers")
      .select("id")
      .eq("teacher_id", user.id)
      .eq("class_id", classId)
      .eq("term_id", termId)
      .maybeSingle();

    if (!fmRow) {
      return NextResponse.json(
        { error: "Forbidden: Only the Circle Form Master or school administration can print this planner." },
        { status: 403 }
      );
    }
  } else if (
    profile.role === "admin" &&
    profile.section_scope &&
    profile.section_scope !== "daarul_quran"
  ) {
    return NextResponse.json(
      { error: "Forbidden: You do not have access to the Daarul-Qur'an section." },
      { status: 403 }
    );
  }

  // 4. Fetch term dates, school-wide next_term_begins, and Circle Form Master name
  let termRes = await supabase
    .from("terms")
    .select("id, name, ends_on, next_term_begins")
    .eq("id", termId)
    .single();

  if (termRes.error && termRes.error.message.includes("next_term_begins")) {
    const fb = await supabase
      .from("terms")
      .select("id, name, ends_on")
      .eq("id", termId)
      .single();
    termRes = fb as unknown as typeof termRes;
  }

  const term = termRes.data;

  const [{ data: cts }, { data: formMasterRow }] = await Promise.all([
    supabase
      .from("class_term_status")
      .select("next_term_begins")
      .eq("class_id", classId)
      .eq("term_id", termId)
      .maybeSingle(),
    supabase
      .from("class_teachers")
      .select("profiles(full_name)")
      .eq("class_id", classId)
      .eq("term_id", termId)
      .limit(1)
      .maybeSingle(),
  ]);

  if (!term) {
    return NextResponse.json({ error: "Term not found" }, { status: 404 });
  }

  const fmProfile = Array.isArray(formMasterRow?.profiles)
    ? formMasterRow.profiles[0]
    : formMasterRow?.profiles;
  const circleTeacherName = (fmProfile as { full_name?: string } | null)?.full_name ?? null;

  // 5. Fetch active students ONLY (excludes withdrawn/transferred/graduated)
  const activeStudents = await fetchActiveStudentsForClass(supabase, classId);
  const targetStudents = studentIdParam
    ? activeStudents.filter((s) => s.id === studentIdParam)
    : activeStudents;

  if (targetStudents.length === 0) {
    return NextResponse.json(
      {
        error: studentIdParam
          ? "Active student not found in this Circle."
          : "No active students enrolled in this Circle.",
      },
      { status: 404 }
    );
  }

  // 6. Fetch Hifz term records (graceful fallback if migration 025 is pending)
  const targetIds = targetStudents.map((s) => s.id);
  const hifzMap = new Map<string, HifzTermRecordView>();

  const { data: hifzRows, error: hifzErr } = await supabase
    .from("hifz_term_records")
    .select(
      "student_id, progress_unit, hifz_start_rub, hifz_end_rub, term_target_rub, next_term_target_rub, surah_start_count, surah_end_count, term_target_surah, next_term_target_surah, portion_from, portion_to, revision_from, revision_to, retention, muroja_consistency, fluency, adab, hifz_remark, resumption_test_result, resumption_test_rating, submitted_at"
    )
    .eq("term_id", termId)
    .in("student_id", targetIds);

  if (!hifzErr && hifzRows) {
    for (const h of hifzRows) {
      hifzMap.set(h.student_id, {
        progressUnit: (h.progress_unit === "surah" ? "surah" : "hizb") as HifzProgressUnit,
        hifzStartRub: h.hifz_start_rub,
        hifzEndRub: h.hifz_end_rub,
        termTargetRub: h.term_target_rub,
        nextTermTargetRub: h.next_term_target_rub,
        surahStartCount: h.surah_start_count,
        surahEndCount: h.surah_end_count,
        termTargetSurah: h.term_target_surah,
        nextTermTargetSurah: h.next_term_target_surah,
        portionFrom: h.portion_from,
        portionTo: h.portion_to,
        revisionFrom: h.revision_from,
        revisionTo: h.revision_to,
        retention: (h.retention as HifzRating | null) ?? null,
        murojaConsistency: (h.muroja_consistency as HifzRating | null) ?? null,
        fluency: (h.fluency as HifzRating | null) ?? null,
        adab: (h.adab as HifzRating | null) ?? null,
        hifzRemark: h.hifz_remark,
        resumptionTestResult: h.resumption_test_result,
        resumptionTestRating: (h.resumption_test_rating as HifzRating | null) ?? null,
        submittedAt: h.submitted_at,
      });
    }
  }

  const sessionObj = Array.isArray(cls.sessions) ? cls.sessions[0] : cls.sessions;
  const sessionLabel = (sessionObj as { label?: string } | null)?.label ?? "";

  const plannerStudents: HolidayPlannerStudentInput[] = targetStudents.map((s) => ({
    studentId: s.id,
    fullName: s.full_name,
    admissionNumber: s.admission_number,
    hifzRecord: hifzMap.get(s.id) ?? null,
  }));

  const schoolIdentity = await getCanonicalSchoolIdentity();

  const html = generateHolidayMurojaahPlannerHtml({
    circleName: cls.name,
    termName: term.name,
    sessionLabel,
    vacationDate: term.ends_on ?? null,
    resumptionDate:
      (term as { next_term_begins?: string | null }).next_term_begins ??
      cts?.next_term_begins ??
      null,
    circleTeacherName,
    schoolIdentity,
    students: plannerStudents,
  });

  const baseName = studentIdParam
    ? buildHolidayPlannerStudentFilename({
        admissionNumber: targetStudents[0].admission_number,
        studentName: targetStudents[0].full_name,
        circleName: cls.name,
        termName: term.name,
        sessionLabel,
      })
    : buildHolidayPlannerCircleFilename({
        circleName: cls.name,
        termName: term.name,
        sessionLabel,
      });

  const pdfFilename = `${baseName}.pdf`;
  const asciiFallback = pdfFilename.replace(/[^\x20-\x7E]/g, "-");

  try {
    const pdfBuffer = await renderHtmlToPdf(html, {
      format: "A4",
      margin: { top: "0mm", bottom: "0mm", left: "0mm", right: "0mm" },
    });

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(pdfFilename)}`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    console.error("Holiday Muroja'ah Planner PDF rendering failed:", err);
    return NextResponse.json(
      { error: "Failed to render Holiday Muroja'ah Planner PDF." },
      { status: 500 }
    );
  }
}
