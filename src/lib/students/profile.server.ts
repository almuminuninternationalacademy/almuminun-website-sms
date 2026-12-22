import { createClient } from "@/lib/supabase/server";
import { requireAuth } from "@/lib/auth/session";
import { canAdminAccessAcademicSection } from "@/lib/parents/schema";
import { normalizeStudentStatus, type StudentStatus } from "@/lib/students/status";
import {
  calculateAgeFromDob,
  summarizeAcademicPerformance,
  type AcademicPerformanceSummary,
  type ProfileScoreInput,
  type StudentGender,
  type StudentProgram,
} from "@/lib/students/profile";

export interface StudentProfileLinkedParent {
  parentId: string;
  fullName: string;
  phone: string | null;
  relationship: string;
}

export interface StudentProfileStatusHistoryItem {
  id: string;
  oldStatus: StudentStatus;
  newStatus: StudentStatus;
  reason: string;
  changedAt: string;
}

export interface StudentProfileViewData {
  student: {
    id: string;
    admissionNumber: string;
    fullName: string;
    enrollmentYear: number;
    status: StudentStatus;
    statusReason: string | null;
    classId: string | null;
    className: string | null;
    academicSection: string | null;
    dateOfBirth: string | null;
    age: number | null;
    gender: StudentGender | null;
    program: StudentProgram | null;
    guardianPhone: string | null;
    address: string | null;
    legacyAdmissionNumber: string | null;
    notes: string | null;
  };
  profileFieldsAvailable: boolean;
  canEdit: boolean;
  viewerRole: "admin" | "teacher" | "parent";
  linkedParents: StudentProfileLinkedParent[];
  performance: AcademicPerformanceSummary;
  restrictedTermLabels: string[];
  statusHistory: StudentProfileStatusHistoryItem[];
  activeTermId: string | null;
}

function formatTermName(termName: string | null | undefined): string {
  if (!termName) return "Term";
  const lower = termName.toLowerCase();
  if (lower === "first") return "First Term";
  if (lower === "second") return "Second Term";
  if (lower === "third") return "Third Term";
  return termName;
}

interface RawStudentProfileRow {
  id: string;
  admission_number: string;
  full_name: string;
  enrollment_year: number;
  status?: string | null;
  status_reason?: string | null;
  class_id: string | null;
  date_of_birth?: string | null;
  gender?: string | null;
  program?: string | null;
  address?: string | null;
  guardian_phone?: string | null;
  legacy_admission_number?: string | null;
  notes?: string | null;
  classes: { id: string; name: string; academic_section: string } | null;
}

/**
 * Loads a student's complete profile using the caller's authenticated Supabase
 * client (respecting RLS). Returns null if not found or unauthorized.
 *
 * Gracefully degrades if Migration 030 profile columns have not yet been
 * applied in the target database (`profileFieldsAvailable: false`).
 */
export async function getStudentProfileData(
  studentId: string
): Promise<StudentProfileViewData | null> {
  const { user, profile } = await requireAuth();
  const supabase = await createClient();

  let profileFieldsAvailable = true;
  let studentRow: RawStudentProfileRow | null = null;

  // Attempt query including Migration 030 profile columns first.
  const fullQuery = await supabase
    .from("students")
    .select(
      "id, admission_number, full_name, enrollment_year, status, status_reason, class_id, date_of_birth, gender, program, address, guardian_phone, legacy_admission_number, notes, classes(id, name, academic_section)"
    )
    .eq("id", studentId)
    .maybeSingle();

  if (!fullQuery.error && fullQuery.data) {
    studentRow = fullQuery.data as unknown as RawStudentProfileRow;
  } else if (
    fullQuery.error &&
    (fullQuery.error.code === "42703" ||
      /does not exist/i.test(fullQuery.error.message))
  ) {
    // Migration 030 not yet applied — fall back to core columns so the page still renders.
    profileFieldsAvailable = false;
    const baseQuery = await supabase
      .from("students")
      .select(
        "id, admission_number, full_name, enrollment_year, status, status_reason, class_id, classes(id, name, academic_section)"
      )
      .eq("id", studentId)
      .maybeSingle();
    if (!baseQuery.error && baseQuery.data) {
      studentRow = baseQuery.data as unknown as RawStudentProfileRow;
    }
  }

  if (!studentRow) {
    return null;
  }

  const cls = Array.isArray(studentRow.classes)
    ? (studentRow.classes[0] ?? null)
    : studentRow.classes;
  const academicSection = cls?.academic_section ?? null;

  // Authorization check per role
  const isAdmin = profile.role === "admin";
  if (
    isAdmin &&
    academicSection &&
    !canAdminAccessAcademicSection(profile.section_scope, academicSection)
  ) {
    return null;
  }

  if (profile.role === "parent") {
    const { data: link } = await supabase
      .from("parent_students")
      .select("id")
      .eq("student_id", studentId)
      .eq("parent_id", user.id)
      .maybeSingle();
    if (!link) return null;
  }

  // Run secondary reads in parallel
  const [parentsRes, scoresRes, assignmentsRes, termsRes, statusHistRes, restrictionsRes] =
    await Promise.all([
      supabase
        .from("parent_students")
        .select(
          "parent_id, relationship, profiles!parent_students_parent_id_fkey(full_name, phone)"
        )
        .eq("student_id", studentId),
      supabase
        .from("subject_scores")
        .select(
          "term_id, section_subject_id, total, section_subjects(code, subjects(name)), terms(id, name, sessions(label))"
        )
        .eq("student_id", studentId),
      studentRow.class_id
        ? supabase
            .from("teacher_subject_assignments")
            .select("term_id, section_subject_id, is_submitted")
            .eq("class_id", studentRow.class_id)
        : Promise.resolve({ data: [], error: null }),
      supabase
        .from("terms")
        .select("id, is_current")
        .order("is_current", { ascending: false })
        .limit(1),
      isAdmin
        ? supabase
            .from("student_status_history")
            .select("id, old_status, new_status, reason, changed_at")
            .eq("student_id", studentId)
            .order("changed_at", { ascending: false })
            .limit(12)
        : Promise.resolve({ data: [], error: null }),
      profile.role === "parent"
        ? supabase
            .from("result_restrictions")
            .select("term_id, terms(name, sessions(label))")
            .eq("student_id", studentId)
            .eq("status", "active")
        : Promise.resolve({ data: [], error: null }),
    ]);

  // Build set of submitted (term_id::section_subject_id) keys
  const submittedKeys = new Set<string>();
  for (const a of assignmentsRes.data ?? []) {
    if (a.is_submitted) {
      submittedKeys.add(`${a.term_id}::${a.section_subject_id}`);
    }
  }

  const restrictedTermIds = new Set<string>();
  const restrictedTermLabels: string[] = [];
  if (profile.role === "parent" && !restrictionsRes.error) {
    for (const r of restrictionsRes.data ?? []) {
      restrictedTermIds.add(r.term_id);
      const tObj = Array.isArray(r.terms) ? r.terms[0] : r.terms;
      const sessObj = tObj && Array.isArray(tObj.sessions) ? tObj.sessions[0] : tObj?.sessions;
      const label = `${formatTermName(tObj?.name)}${sessObj?.label ? ` ${sessObj.label}` : ""}`;
      restrictedTermLabels.push(label);
    }
  }

  // Build submitted-only score inputs for performance calculation
  const scoreInputs: ProfileScoreInput[] = [];
  if (!scoresRes.error) {
    for (const sc of scoresRes.data ?? []) {
      if (restrictedTermIds.has(sc.term_id)) continue;
      if (sc.total === null || sc.total === undefined) continue;
      const isSubmitted = submittedKeys.has(
        `${sc.term_id}::${sc.section_subject_id}`
      );
      const ssObj = Array.isArray(sc.section_subjects)
        ? sc.section_subjects[0]
        : sc.section_subjects;
      const subObj =
        ssObj && Array.isArray(ssObj.subjects)
          ? ssObj.subjects[0]
          : ssObj?.subjects;
      const termObj = Array.isArray(sc.terms) ? sc.terms[0] : sc.terms;
      const sessObj =
        termObj && Array.isArray(termObj.sessions)
          ? termObj.sessions[0]
          : termObj?.sessions;

      scoreInputs.push({
        termId: sc.term_id,
        termLabel: formatTermName(termObj?.name),
        sessionLabel: sessObj?.label ?? "",
        subjectCode: ssObj?.code ?? "",
        subjectName: subObj?.name ?? ssObj?.code ?? "Subject",
        total: Number(sc.total),
        isSubmitted,
      });
    }
  }

  const linkedParents: StudentProfileLinkedParent[] = [];
  if (!parentsRes.error) {
    for (const p of parentsRes.data ?? []) {
      const prof = Array.isArray(p.profiles) ? p.profiles[0] : p.profiles;
      linkedParents.push({
        parentId: p.parent_id,
        fullName: prof?.full_name ?? "Parent / Guardian",
        phone: prof?.phone ?? null,
        relationship: p.relationship ?? "guardian",
      });
    }
  }

  const statusHistory: StudentProfileStatusHistoryItem[] = [];
  if (isAdmin && !statusHistRes.error) {
    for (const h of statusHistRes.data ?? []) {
      statusHistory.push({
        id: h.id,
        oldStatus: normalizeStudentStatus(h.old_status),
        newStatus: normalizeStudentStatus(h.new_status),
        reason: h.reason,
        changedAt: h.changed_at,
      });
    }
  }

  const dob = studentRow.date_of_birth ?? null;
  const genderRaw = studentRow.gender ?? null;
  const programRaw = studentRow.program ?? null;

  return {
    student: {
      id: studentRow.id,
      admissionNumber: studentRow.admission_number,
      fullName: studentRow.full_name,
      enrollmentYear: studentRow.enrollment_year,
      status: normalizeStudentStatus(studentRow.status),
      statusReason: studentRow.status_reason ?? null,
      classId: studentRow.class_id,
      className: cls?.name ?? null,
      academicSection,
      dateOfBirth: dob,
      age: calculateAgeFromDob(dob),
      gender:
        genderRaw === "male" || genderRaw === "female" ? genderRaw : null,
      program:
        programRaw === "boarding" || programRaw === "day" ? programRaw : null,
      guardianPhone: studentRow.guardian_phone ?? null,
      address: studentRow.address ?? null,
      legacyAdmissionNumber: studentRow.legacy_admission_number ?? null,
      notes: studentRow.notes ?? null,
    },
    profileFieldsAvailable,
    canEdit: isAdmin,
    viewerRole: profile.role,
    linkedParents,
    performance: summarizeAcademicPerformance(scoreInputs),
    restrictedTermLabels,
    statusHistory,
    activeTermId: termsRes.data?.[0]?.id ?? null,
  };
}
