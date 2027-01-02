"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth/session";
import {
  publishTermSchema,
  unpublishTermSchema,
  type PublishTermInput,
  type UnpublishTermInput,
} from "./schema";
import {
  computeClassReportCards,
  type ClassReportCardsCalculation,
  type RawStudentInput,
  type StudentSubjectScoreRecord,
} from "./engine";
import { invalidatePdfCache } from "@/lib/pdf/storage";
import {
  computeStudentAttendanceSummary,
  getTodayNigeriaDate,
  type AttendanceStatusValue,
} from "@/lib/academic/school-days";
import { isActiveStudentStatus } from "@/lib/students/status";
import {
  fetchActiveStudentsForClass,
  isMissingStatusSchemaError,
} from "@/lib/students/active-query";
import type {
  HifzProgressUnit,
  HifzRating,
  HifzTermRecordView,
} from "@/lib/daarul-quran/hifz";
import {
  getSignatureServiceClient,
  resolveReportSignaturesForClass,
} from "@/lib/reports/signatures.server";

export interface ReportActionResult {
  success: boolean;
  message?: string;
  error?: string;
}

/**
 * Server action: Publish class term results
 * Allows admin to set or override `next_term_begins` date upon publication for public access does not aloow
 */
export async function publishTermAction(input: PublishTermInput): Promise<ReportActionResult> {
  await requireRole(["admin"]);

  const parsed = publishTermSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid publishing input",
    };
  }

  const { classId, termId, nextTermBegins } = parsed.data;
  const supabase = await createClient();

  const { error } = await supabase.rpc("publish_class_term_results", {
    p_class_id: classId,
    p_term_id: termId,
    p_next_term_begins: nextTermBegins && nextTermBegins.trim() !== "" ? nextTermBegins : undefined,
  });

  if (error) {
    return {
      success: false,
      error: error.message || "Failed to publish term results",
    };
  }

  // Invalidate cached PDFs for all students in class
  const { data: classStudents } = await supabase
    .from("students")
    .select("id")
    .eq("class_id", classId);
  if (classStudents) {
    await Promise.allSettled(
      classStudents.flatMap((s) => [
        invalidatePdfCache("report-cards", `${s.id}_${termId}.pdf`),
        invalidatePdfCache("report-cards", `${s.id}_${termId}_parent.pdf`),
        invalidatePdfCache("report-cards", `${s.id}_${termId}_parent_v2.pdf`),
      ])
    );
  }

  revalidatePath("/portal/admin/reports");
  revalidatePath(`/portal/admin/reports/${classId}/print`);
  return {
    success: true,
    message: "Class results successfully published.",
  };
}

/**
 * Server action: Unpublish class term results (revert to scores_complete)
 */
export async function unpublishTermAction(input: UnpublishTermInput): Promise<ReportActionResult> {
  await requireRole(["admin"]);

  const parsed = unpublishTermSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid unpublish input",
    };
  }

  const { classId, termId } = parsed.data;
  const supabase = await createClient();

  const { error } = await supabase.rpc("unpublish_class_term_results", {
    p_class_id: classId,
    p_term_id: termId,
  });

  if (error) {
    return {
      success: false,
      error: error.message || "Failed to unpublish term results",
    };
  }

  // Invalidate cached PDFs for all students in class
  const { data: classStudents } = await supabase
    .from("students")
    .select("id")
    .eq("class_id", classId);
  if (classStudents) {
    await Promise.allSettled(
      classStudents.flatMap((s) => [
        invalidatePdfCache("report-cards", `${s.id}_${termId}.pdf`),
        invalidatePdfCache("report-cards", `${s.id}_${termId}_parent.pdf`),
        invalidatePdfCache("report-cards", `${s.id}_${termId}_parent_v2.pdf`),
      ])
    );
  }

  revalidatePath("/portal/admin/reports");
  revalidatePath(`/portal/admin/reports/${classId}/print`);
  return {
    success: true,
    message: "Class results unpublished and reverted to review status.",
  };
}

/**
 * Server function: Fetch and calculate full class report cards data
 */
export async function getClassReportCardsData(
  classId: string,
  termId: string,
  options?: {
    includeDrafts?: boolean;
    includeSignatures?: boolean;
    useServiceRole?: boolean;
  }
): Promise<ClassReportCardsCalculation | null> {
  const includeDrafts = options?.includeDrafts === true;
  const includeSignatures = options?.includeSignatures !== false;
  // Trusted server-only path for the PDF route AFTER it has verified linkage,
  // fee restriction, and publication status. Prevents parent RLS on
  // `teacher_subject_assignments` from silently returning 0 subjects.
  const supabase = options?.useServiceRole
    ? (getSignatureServiceClient() ?? (await createClient()))
    : await createClient();

  // 1. Fetch Class and Session
  const { data: cls } = await supabase
    .from("classes")
    .select(`
      id,
      name,
      academic_section,
      session_id,
      sessions (
        id,
        label
      )
    `)
    .eq("id", classId)
    .single();

  if (!cls) return null;

  // 2. Fetch Term (including is_current, starts_on, ends_on, and school-wide next_term_begins)
  let termRes = await supabase
    .from("terms")
    .select("id, name, is_current, starts_on, ends_on, next_term_begins, sessions(created_at)")
    .eq("id", termId)
    .single();

  if (termRes.error && termRes.error.message.includes("next_term_begins")) {
    const fb = await supabase
      .from("terms")
      .select("id, name, is_current, starts_on, ends_on, sessions(created_at)")
      .eq("id", termId)
      .single();
    termRes = fb as unknown as typeof termRes;
  }

  const term = termRes.data;
  if (!term) return null;

  const schoolWideNextTermBegins =
    (term as { next_term_begins?: string | null }).next_term_begins ?? null;

  const termSessionMeta = Array.isArray(term.sessions) ? term.sessions[0] : term.sessions;
  const todayNigeria = getTodayNigeriaDate();
  const effectiveStartsOn =
    term.starts_on ??
    (termSessionMeta?.created_at ? getTodayNigeriaDate(new Date(termSessionMeta.created_at)) : null);

  // 3. Fetch Class Term Status (for next_term_begins, published_at & historical/published detection)
  const { data: cts } = await supabase
    .from("class_term_status")
    .select("status, next_term_begins, published_at")
    .eq("class_id", classId)
    .eq("term_id", termId)
    .maybeSingle();

  const publishedAt = cts?.status === "published" ? (cts.published_at ?? null) : null;
  const isPublished = cts?.status === "published";

  const signatures = includeSignatures
    ? await resolveReportSignaturesForClass({
        academicSection: cls.academic_section,
        isPublished,
        publishedAt,
        termEndsOn: term.ends_on ?? null,
      })
    : undefined;

  // 4. Fetch Students in Class:
  //    - For CURRENT unpublished term: active students ONLY (via active_students view).
  //    - For PUBLISHED or HISTORICAL (non-current) terms: include active students PLUS
  //      any student in this class who has recorded scores/remarks for this term so past
  //      report cards and class sizes remain stable after a later withdrawal.
  const isHistoricalOrPublished = !term.is_current || cts?.status === "published";
  let students: Array<{ id: string; admission_number: string; full_name: string }> = [];

  if (!isHistoricalOrPublished) {
    students = await fetchActiveStudentsForClass(supabase, classId);
  } else {
    let allRes = await supabase
      .from("students")
      .select("id, admission_number, full_name, status")
      .eq("class_id", classId)
      .order("full_name", { ascending: true });

    if (isMissingStatusSchemaError(allRes.error)) {
      const fb = await supabase
        .from("students")
        .select("id, admission_number, full_name")
        .eq("class_id", classId)
        .order("full_name", { ascending: true });
      allRes = fb as unknown as typeof allRes;
    }

    const allInClass = (allRes.data ?? []) as Array<{
      id: string;
      admission_number: string;
      full_name: string;
      status?: string | null;
    }>;
    const nonActiveIds = allInClass
      .filter((s) => !isActiveStudentStatus(s.status))
      .map((s) => s.id);

    const historicalParticipantIds = new Set<string>();
    if (nonActiveIds.length > 0) {
      const [{ data: termScoreStudents }, { data: termRemarkStudents }] = await Promise.all([
        supabase
          .from("subject_scores")
          .select("student_id")
          .eq("term_id", termId)
          .in("student_id", nonActiveIds),
        supabase
          .from("class_term_remarks")
          .select("student_id")
          .eq("class_id", classId)
          .eq("term_id", termId)
          .in("student_id", nonActiveIds),
      ]);
      for (const r of termScoreStudents ?? []) historicalParticipantIds.add(r.student_id);
      for (const r of termRemarkStudents ?? []) historicalParticipantIds.add(r.student_id);
    }

    students = allInClass.filter(
      (s) => isActiveStudentStatus(s.status) || historicalParticipantIds.has(s.id)
    );
  }

  if (!students || students.length === 0) {
    return {
      classId: cls.id,
      className: cls.name,
      academicSection: cls.academic_section,
      termId: term.id,
      termName: term.name,
      sessionLabel: (cls.sessions as { label: string } | null)?.label ?? "",
      totalStudentsInClass: 0,
      nextTermBegins: schoolWideNextTermBegins ?? cts?.next_term_begins ?? null,
      publishedAt,
      signatures,
      students: [],
    };
  }

  const studentIds = students.map((s) => s.id);

  // 5. Fetch Remarks
  const { data: remarks } = await supabase
    .from("class_term_remarks")
    .select("student_id, form_teacher_remark, admin_comment")
    .eq("class_id", classId)
    .eq("term_id", termId);

  const remarksMap = new Map<string, { ft: string | null; admin: string | null }>();
  (remarks ?? []).forEach((r) => {
    remarksMap.set(r.student_id, {
      ft: r.form_teacher_remark,
      admin: r.admin_comment,
    });
  });

  // 6. Fetch Attendance (Mon-Sat default-present semantics over term start -> end)
  const { data: attendanceRows } = await supabase
    .from("attendance")
    .select("student_id, date, status")
    .eq("class_id", classId)
    .eq("term_id", termId);

  const attendanceByStudent = new Map<
    string,
    Array<{ date: string; status: AttendanceStatusValue }>
  >();
  (attendanceRows ?? []).forEach((a) => {
    const list = attendanceByStudent.get(a.student_id) ?? [];
    list.push({ date: a.date, status: a.status as AttendanceStatusValue });
    attendanceByStudent.set(a.student_id, list);
  });

  // 7. Fetch ONLY subjects assigned to a Subject Teacher for this (class_id, term_id)
  //    Gracefully falls back if migration 023 (`subjects.name_ar`) has not yet been applied.
  let assignedOfferingsRes = await supabase
    .from("teacher_subject_assignments")
    .select(`
      section_subject_id,
      is_submitted,
      section_subjects (
        id,
        code,
        academic_section,
        subjects (
          id,
          name,
          abbreviation,
          name_ar
        )
      )
    `)
    .eq("class_id", classId)
    .eq("term_id", termId);

  if (assignedOfferingsRes.error && assignedOfferingsRes.error.message.includes("name_ar")) {
    const fallback = await supabase
      .from("teacher_subject_assignments")
      .select(`
        section_subject_id,
        is_submitted,
        section_subjects (
          id,
          code,
          academic_section,
          subjects (
            id,
            name,
            abbreviation
          )
        )
      `)
      .eq("class_id", classId)
      .eq("term_id", termId);
    assignedOfferingsRes = fallback as unknown as typeof assignedOfferingsRes;
  }

  const assignedOfferings = assignedOfferingsRes.data;

  const submittedSubjectIds = new Set<string>();
  for (const row of assignedOfferings ?? []) {
    if (row.is_submitted === true) {
      submittedSubjectIds.add(row.section_subject_id);
    }
  }

  type RawAssignedOffering = NonNullable<typeof assignedOfferings>[number];
  const sectionSubjects = (assignedOfferings ?? [])
    .map((row: RawAssignedOffering) => {
      const ss = Array.isArray(row.section_subjects)
        ? row.section_subjects[0]
        : row.section_subjects;
      return ss ?? null;
    })
    .filter((ss): ss is NonNullable<typeof ss> => ss !== null)
    .sort((a, b) => a.code.localeCompare(b.code));

  // 8. Fetch Enrollments for these students
  const { data: enrollments } = await supabase
    .from("student_subject_enrollments")
    .select("student_id, section_subject_id, is_active")
    .eq("class_id", classId)
    .eq("term_id", termId)
    .in("student_id", studentIds);

  const enrollmentMap = new Map<string, boolean>(); // key: `${student_id}:${section_subject_id}`
  (enrollments ?? []).forEach((e) => {
    enrollmentMap.set(`${e.student_id}:${e.section_subject_id}`, e.is_active);
  });

  // 9. Fetch Subject Scores (fail loudly on query/timeout error rather than rendering blank report cards)
  const { data: scores, error: scoresError } = await supabase
    .from("subject_scores")
    .select("student_id, section_subject_id, ca1, ca2, exam, total, remark")
    .eq("term_id", termId)
    .in("student_id", studentIds);

  if (scoresError) {
    console.error("Failed to fetch subject_scores for report cards:", scoresError);
    throw new Error(
      `Unable to load student scores (${scoresError.code ?? "DB_ERROR"}): ${scoresError.message}`
    );
  }

  type ScoreRecord = NonNullable<typeof scores>[number];
  const scoresMap = new Map<string, ScoreRecord>(); // key: `${student_id}:${section_subject_id}`
  (scores ?? []).forEach((s) => {
    scoresMap.set(`${s.student_id}:${s.section_subject_id}`, s);
  });

  // 10. For Daarul-Qur'an classes, fetch per-student Hifz memorization records
  //     (gracefully falls back to empty if migration 025 has not been applied yet).
  const hifzMap = new Map<string, HifzTermRecordView>();
  if (cls.academic_section === "daarul_quran") {
    const { data: hifzRows, error: hifzErr } = await supabase
      .from("hifz_term_records")
      .select(
        "student_id, progress_unit, hifz_start_rub, hifz_end_rub, term_target_rub, next_term_target_rub, surah_start_count, surah_end_count, term_target_surah, next_term_target_surah, portion_from, portion_to, revision_from, revision_to, retention, muroja_consistency, fluency, adab, hifz_remark, resumption_test_result, resumption_test_rating, submitted_at"
      )
      .eq("term_id", termId)
      .in("student_id", studentIds);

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
  }

  // Build raw inputs per student
  const rawStudentInputs: RawStudentInput[] = students.map((s) => {
    const studentSubjects: StudentSubjectScoreRecord[] = sectionSubjects.map((ss) => {
      const sub = Array.isArray(ss.subjects) ? ss.subjects[0] : ss.subjects;
      const key = `${s.id}:${ss.id}`;
      // Only explicitly enrolled (is_active = true) teacher-assigned subjects count
      const isActiveEnrollment = enrollmentMap.get(key) === true;
      // Only submitted assignments (is_submitted = true) may contribute scores on official reports;
      // drafts are included ONLY when the broadsheet draft-preview toggle is explicitly enabled.
      const isSubmitted = submittedSubjectIds.has(ss.id);
      const score = isSubmitted || includeDrafts ? scoresMap.get(key) : undefined;

      return {
        sectionSubjectId: ss.id,
        subjectCode: ss.code,
        subjectAbbreviation: sub?.abbreviation ?? "",
        subjectName: sub?.name ?? ss.code,
        subjectNameAr: (sub as { name_ar?: string | null } | null)?.name_ar ?? null,
        ca1: score?.ca1 ?? null,
        ca2: score?.ca2 ?? null,
        exam: score?.exam ?? null,
        total: score?.total ?? null,
        remark: score?.remark ?? null,
        isActiveEnrollment,
        isSubmitted,
      };
    });

    const attSummary = computeStudentAttendanceSummary({
      startsOn: effectiveStartsOn,
      endsOn: term.ends_on ?? null,
      today: todayNigeria,
      records: attendanceByStudent.get(s.id) ?? [],
      mode: "report_card",
    });
    const rem = remarksMap.get(s.id);

    return {
      studentId: s.id,
      admissionNumber: s.admission_number,
      fullName: s.full_name,
      formTeacherRemark: rem?.ft ?? null,
      adminComment: rem?.admin ?? null,
      attendancePresent: attSummary.effectivePresentDays,
      attendanceTotalDays: attSummary.denominatorDays,
      hifzRecord: cls.academic_section === "daarul_quran" ? (hifzMap.get(s.id) ?? null) : null,
      subjects: studentSubjects,
    };
  });

  return computeClassReportCards(
    {
      classId: cls.id,
      className: cls.name,
      academicSection: cls.academic_section,
      termId: term.id,
      termName: term.name,
      sessionLabel: (cls.sessions as { label: string } | null)?.label ?? "",
      nextTermBegins: schoolWideNextTermBegins ?? cts?.next_term_begins ?? null,
      publishedAt,
      signatures,
    },
    rawStudentInputs,
    { includeDrafts }
  );
}

/**
 * Server function: Fetch single student report card data within the full class context
 */
export async function getStudentReportCardData(
  studentId: string,
  classId: string,
  termId: string,
  options?: { useServiceRole?: boolean }
) {
  const classCards = await getClassReportCardsData(classId, termId, {
    useServiceRole: options?.useServiceRole,
  });
  if (!classCards) return null;

  const student = classCards.students.find((s) => s.studentId === studentId);
  if (!student) return null;

  return {
    classInfo: {
      classId: classCards.classId,
      className: classCards.className,
      academicSection: classCards.academicSection,
      termId: classCards.termId,
      termName: classCards.termName,
      sessionLabel: classCards.sessionLabel,
      totalStudentsInClass: classCards.totalStudentsInClass,
      nextTermBegins: classCards.nextTermBegins,
      publishedAt: classCards.publishedAt ?? null,
      signatures: classCards.signatures,
    },
    student,
  };
}
