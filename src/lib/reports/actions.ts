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
      classStudents.map((s) => invalidatePdfCache("report-cards", `${s.id}_${termId}.pdf`))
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
      classStudents.map((s) => invalidatePdfCache("report-cards", `${s.id}_${termId}.pdf`))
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
  termId: string
): Promise<ClassReportCardsCalculation | null> {
  const supabase = await createClient();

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

  // 2. Fetch Term
  const { data: term } = await supabase
    .from("terms")
    .select("id, name")
    .eq("id", termId)
    .single();

  if (!term) return null;

  // 3. Fetch Class Term Status (for next_term_begins)
  const { data: cts } = await supabase
    .from("class_term_status")
    .select("status, next_term_begins")
    .eq("class_id", classId)
    .eq("term_id", termId)
    .maybeSingle();

  // 4. Fetch Students in Class
  const { data: students } = await supabase
    .from("students")
    .select("id, admission_number, full_name")
    .eq("class_id", classId)
    .order("full_name", { ascending: true });

  if (!students || students.length === 0) {
    return {
      classId: cls.id,
      className: cls.name,
      academicSection: cls.academic_section,
      termId: term.id,
      termName: term.name,
      sessionLabel: (cls.sessions as { label: string } | null)?.label ?? "",
      totalStudentsInClass: 0,
      nextTermBegins: cts?.next_term_begins ?? null,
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

  // 6. Fetch Attendance
  const { data: attendanceRows } = await supabase
    .from("attendance")
    .select("student_id, status")
    .eq("class_id", classId)
    .eq("term_id", termId);

  const attendanceMap = new Map<string, { present: number; total: number }>();
  (attendanceRows ?? []).forEach((a) => {
    const existing = attendanceMap.get(a.student_id) || { present: 0, total: 0 };
    existing.total += 1;
    if (a.status === "present") {
      existing.present += 1;
    }
    attendanceMap.set(a.student_id, existing);
  });

  // 7. Fetch Section Subjects for this academic section
  const { data: sectionSubjects } = await supabase
    .from("section_subjects")
    .select(`
      id,
      code,
      academic_section,
      subjects (
        id,
        name,
        abbreviation
      )
    `)
    .eq("academic_section", cls.academic_section)
    .eq("is_active", true);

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

  // 9. Fetch Subject Scores
  const { data: scores } = await supabase
    .from("subject_scores")
    .select("student_id, section_subject_id, ca1, ca2, exam, total, remark")
    .eq("term_id", termId)
    .in("student_id", studentIds);

  type ScoreRecord = NonNullable<typeof scores>[number];
  const scoresMap = new Map<string, ScoreRecord>(); // key: `${student_id}:${section_subject_id}`
  (scores ?? []).forEach((s) => {
    scoresMap.set(`${s.student_id}:${s.section_subject_id}`, s);
  });

  // Build raw inputs per student
  const rawStudentInputs: RawStudentInput[] = students.map((s) => {
    const studentSubjects: StudentSubjectScoreRecord[] = (sectionSubjects ?? []).map((ss) => {
      const sub = ss.subjects as { name: string; abbreviation: string } | null;
      const key = `${s.id}:${ss.id}`;
      // An enrollment is active if explicitly set to true, or defaults to true if not explicitly dropped
      const isActiveEnrollment = enrollmentMap.has(key) ? enrollmentMap.get(key) === true : true;
      const score = scoresMap.get(key);

      return {
        sectionSubjectId: ss.id,
        subjectCode: ss.code,
        subjectAbbreviation: sub?.abbreviation ?? "",
        subjectName: sub?.name ?? ss.code,
        ca1: score?.ca1 ?? null,
        ca2: score?.ca2 ?? null,
        exam: score?.exam ?? null,
        total: score?.total ?? null,
        remark: score?.remark ?? null,
        isActiveEnrollment,
      };
    });

    const att = attendanceMap.get(s.id) || { present: 0, total: 0 };
    const rem = remarksMap.get(s.id);

    return {
      studentId: s.id,
      admissionNumber: s.admission_number,
      fullName: s.full_name,
      formTeacherRemark: rem?.ft ?? null,
      adminComment: rem?.admin ?? null,
      attendancePresent: att.present,
      attendanceTotalDays: att.total,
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
      nextTermBegins: cts?.next_term_begins ?? null,
    },
    rawStudentInputs
  );
}

/**
 * Server function: Fetch single student report card data within the full class context
 */
export async function getStudentReportCardData(
  studentId: string,
  classId: string,
  termId: string
) {
  const classCards = await getClassReportCardsData(classId, termId);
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
    },
    student,
  };
}
