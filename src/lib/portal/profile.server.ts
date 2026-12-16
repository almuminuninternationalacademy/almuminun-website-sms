import { createClient as createDirectClient, type SupabaseClient } from "@supabase/supabase-js";
import { isMissingStatusSchemaError } from "@/lib/students/active-query";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";
import {
  computeStaffAssignmentSummary,
  computeSubjectAssignmentStatus,
  formatTermName,
  type StaffAssignmentSummary,
  type SubjectAssignmentStatus,
} from "@/lib/portal/profile";
import {
  formatParentEmailDisplay,
  getSafeParentEmail,
  isPlaceholderParentEmail,
} from "@/lib/parents/schema";

type UserRole = Database["public"]["Enums"]["user_role"];
type AdminSectionScope = Database["public"]["Enums"]["admin_section_scope"];
type AcademicSection = Database["public"]["Enums"]["academic_section"];
type TermName = Database["public"]["Enums"]["term_name"];

export interface ProfileTermOption {
  id: string;
  name: TermName;
  sessionId: string;
  sessionLabel: string;
  isCurrent: boolean;
  displayLabel: string;
}

export interface ProfileFormMasterItem {
  id: string;
  classId: string;
  className: string;
  academicSection: AcademicSection;
  studentCount: number;
}

export interface ProfileSubjectAssignmentItem {
  id: string;
  classId: string;
  className: string;
  academicSection: AcademicSection;
  sectionSubjectId: string;
  subjectCode: string;
  subjectName: string;
  enrolledCount: number;
  status: SubjectAssignmentStatus;
  isSubmitted: boolean;
  submittedAt: string | null;
}

export interface ProfileLinkedChildItem {
  studentId: string;
  fullName: string;
  admissionNumber: string;
  relationship: string;
  className: string;
  academicSection: string;
}

export interface StaffProfileStats {
  homeroomCount: number;
  subjectAssignmentCount: number;
  distinctClassesTaught: number;
  totalStudentsTaught: number;
  submittedSubjectsCount: number;
}

export interface StaffProfileData {
  profile: {
    id: string;
    fullName: string;
    role: UserRole;
    jobTitle: string | null;
    sectionScope: AdminSectionScope | null;
    phone: string | null;
    email: string | null;
    displayEmail: string;
    isPlaceholderEmail: boolean;
    createdAt: string;
    lastSignInAt: string | null;
  };
  selectedTerm: ProfileTermOption | null;
  availableTerms: ProfileTermOption[];
  assignmentSummary: StaffAssignmentSummary;
  stats: StaffProfileStats;
  formMasterClasses: ProfileFormMasterItem[];
  subjectAssignments: ProfileSubjectAssignmentItem[];
  linkedChildren: ProfileLinkedChildItem[];
}

export interface GetStaffProfileOptions {
  /** When true, returns null if target profile does not exist or has role='parent'. */
  requireStaff?: boolean;
  /** Optional already-loaded auth user (avoids extra admin getUserById call for self-profile). */
  authUser?: {
    email?: string | null;
    last_sign_in_at?: string | null;
  };
  /** Optional Supabase client override (used in server tests). */
  supabase?: SupabaseClient<Database>;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const TERM_ORDER: Record<TermName, number> = {
  first: 1,
  second: 2,
  third: 3,
};

async function fetchAuthMetadata(userId: string): Promise<{
  email: string | null;
  lastSignInAt: string | null;
}> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return { email: null, lastSignInAt: null };
  }

  try {
    const adminClient = createDirectClient<Database>(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data, error } = await adminClient.auth.admin.getUserById(userId);
    if (error || !data?.user) {
      return { email: null, lastSignInAt: null };
    }
    const rawEmail = data.user.email ?? null;
    return {
      email: isPlaceholderParentEmail(rawEmail) ? null : rawEmail,
      lastSignInAt: data.user.last_sign_in_at ?? null,
    };
  } catch {
    return { email: null, lastSignInAt: null };
  }
}

/**
 * Shared server-side profile & assignments loader used by both:
 * - `/portal/profile` (signed-in user viewing their own profile)
 * - `/portal/admin/staff/[staffId]` (admin inspecting any staff member)
 *
 * Uses parallel batched queries (zero N+1 queries per assignment row).
 */
export async function getStaffProfileData(
  userId: string,
  termId?: string | null,
  options?: GetStaffProfileOptions
): Promise<StaffProfileData | null> {
  if (!UUID_REGEX.test(userId)) {
    return null;
  }

  const supabase = options?.supabase ?? (await createClient());

  // Round 1 (parallel): profile, auth metadata, all terms with sessions, and linked children
  const [profileRes, authMeta, termsRes, childrenRes] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "id, full_name, role, job_title, section_scope, phone, login_email_is_placeholder, created_at"
      )
      .eq("id", userId)
      .maybeSingle(),
    options?.authUser
      ? Promise.resolve({
          email: options.authUser.email ?? null,
          lastSignInAt: options.authUser.last_sign_in_at ?? null,
        })
      : fetchAuthMetadata(userId),
    supabase
      .from("terms")
      .select("id, name, is_current, session_id, sessions(id, label, is_current, created_at)"),
    supabase
      .from("parent_students")
      .select(
        "relationship, students(id, full_name, admission_number, classes(name, academic_section))"
      )
      .eq("parent_id", userId),
  ]);

  const profileRow = profileRes.data;
  if (!profileRow) {
    return null;
  }

  if (options?.requireStaff && profileRow.role === "parent") {
    return null;
  }

  // Build sorted available terms (current session first, then newest sessions; terms 1->2->3)
  type RawTermRow = NonNullable<typeof termsRes.data>[number];
  const rawTerms = (termsRes.data ?? []) as RawTermRow[];

  const normalizedTerms = rawTerms
    .map((t) => {
      const sessionObj = Array.isArray(t.sessions) ? t.sessions[0] : t.sessions;
      const sessionLabel = sessionObj?.label ?? "";
      const sessionCreatedAt = sessionObj?.created_at ?? "";
      const sessionIsCurrent = Boolean(sessionObj?.is_current);
      const termDisplay = formatTermName(t.name);
      const displayLabel = sessionLabel
        ? `${sessionLabel} • ${termDisplay}`
        : termDisplay;

      return {
        id: t.id,
        name: t.name,
        sessionId: t.session_id,
        sessionLabel,
        isCurrent: t.is_current,
        displayLabel,
        _sessionCreatedAt: sessionCreatedAt,
        _sessionIsCurrent: sessionIsCurrent,
      };
    })
    .sort((a, b) => {
      if (a._sessionIsCurrent !== b._sessionIsCurrent) {
        return a._sessionIsCurrent ? -1 : 1;
      }
      if (a._sessionCreatedAt !== b._sessionCreatedAt) {
        return b._sessionCreatedAt.localeCompare(a._sessionCreatedAt);
      }
      return (TERM_ORDER[a.name] ?? 9) - (TERM_ORDER[b.name] ?? 9);
    });

  const availableTerms: ProfileTermOption[] = normalizedTerms.map(
    ({ id, name, sessionId, sessionLabel, isCurrent, displayLabel }) => ({
      id,
      name,
      sessionId,
      sessionLabel,
      isCurrent,
      displayLabel,
    })
  );

  // Resolve selected term: explicit valid termId -> active term -> null
  const requestedTerm =
    termId && UUID_REGEX.test(termId)
      ? availableTerms.find((t) => t.id === termId) ?? null
      : null;
  const activeTerm = availableTerms.find((t) => t.isCurrent) ?? null;
  const selectedTerm = requestedTerm ?? activeTerm;

  // Map linked children (for both pure parents and staff-who-are-parents)
  const linkedChildren: ProfileLinkedChildItem[] = [];
  for (const row of childrenRes.data ?? []) {
    const student = Array.isArray(row.students) ? row.students[0] : row.students;
    if (student) {
      const cls = Array.isArray(student.classes) ? student.classes[0] : student.classes;
      linkedChildren.push({
        studentId: student.id,
        fullName: student.full_name,
        admissionNumber: student.admission_number ?? "Pending",
        relationship: row.relationship ?? "parent",
        className: cls?.name ?? "Unassigned",
        academicSection: cls?.academic_section ?? "",
      });
    }
  }
  linkedChildren.sort((a, b) => a.fullName.localeCompare(b.fullName));

  // Round 2 (parallel): Form Master classes + Subject Teacher assignments for selectedTerm
  const formMasterClasses: ProfileFormMasterItem[] = [];
  const subjectAssignments: ProfileSubjectAssignmentItem[] = [];
  const distinctClassIds = new Set<string>();
  const distinctTaughtStudentIds = new Set<string>();

  if (profileRow.role !== "parent" && selectedTerm) {
    const [fmRes, stRes] = await Promise.all([
      supabase
        .from("class_teachers")
        .select("id, class_id, classes(id, name, academic_section)")
        .eq("teacher_id", userId)
        .eq("term_id", selectedTerm.id),
      supabase
        .from("teacher_subject_assignments")
        .select(
          "id, class_id, section_subject_id, is_submitted, submitted_at, classes(id, name, academic_section), section_subjects(id, code, subjects(name))"
        )
        .eq("teacher_id", userId)
        .eq("term_id", selectedTerm.id),
    ]);

    const rawFM = fmRes.data ?? [];
    const rawST = stRes.data ?? [];

    const allClassIdSet = new Set<string>();
    const sectionSubjectIdSet = new Set<string>();

    for (const row of rawFM) {
      allClassIdSet.add(row.class_id);
      distinctClassIds.add(row.class_id);
    }
    for (const row of rawST) {
      allClassIdSet.add(row.class_id);
      distinctClassIds.add(row.class_id);
      sectionSubjectIdSet.add(row.section_subject_id);
    }

    const allClassIds = Array.from(allClassIdSet);
    const sectionSubjectIds = Array.from(sectionSubjectIdSet);

    // Round 3 (parallel, batched): active students, active enrollments, draft scores, and class_term_status
    const [studentsRes, enrollmentsRes, scoresRes, ctsRes] = await Promise.all([
      allClassIds.length > 0
        ? supabase
            .from("active_students")
            .select("id, class_id")
            .in("class_id", allClassIds)
            .then(async (r) =>
              isMissingStatusSchemaError(r.error)
                ? supabase.from("students").select("id, class_id").in("class_id", allClassIds)
                : r
            )
        : Promise.resolve({ data: [] as Array<{ id: string; class_id: string | null }> }),
      allClassIds.length > 0 && sectionSubjectIds.length > 0
        ? supabase
            .from("student_subject_enrollments")
            .select("student_id, class_id, section_subject_id")
            .eq("term_id", selectedTerm.id)
            .eq("is_active", true)
            .in("class_id", allClassIds)
            .in("section_subject_id", sectionSubjectIds)
        : Promise.resolve({
            data: [] as Array<{
              student_id: string;
              class_id: string;
              section_subject_id: string;
            }>,
          }),
      sectionSubjectIds.length > 0
        ? supabase
            .from("subject_scores")
            .select("student_id, section_subject_id, ca1, ca2, exam")
            .eq("term_id", selectedTerm.id)
            .in("section_subject_id", sectionSubjectIds)
        : Promise.resolve({
            data: [] as Array<{
              student_id: string;
              section_subject_id: string;
              ca1: number | null;
              ca2: number | null;
              exam: number | null;
            }>,
          }),
      allClassIds.length > 0
        ? supabase
            .from("class_term_status")
            .select("class_id, status")
            .eq("term_id", selectedTerm.id)
            .in("class_id", allClassIds)
        : Promise.resolve({ data: [] as Array<{ class_id: string; status: string }> }),
    ]);

    // Index students by class_id and student_id -> class_id
    const studentCountByClass = new Map<string, number>();
    const studentsByClass = new Map<string, string[]>();
    const classByStudent = new Map<string, string>();
    for (const st of studentsRes.data ?? []) {
      if (!st.class_id) continue;
      studentCountByClass.set(st.class_id, (studentCountByClass.get(st.class_id) ?? 0) + 1);
      classByStudent.set(st.id, st.class_id);
      const list = studentsByClass.get(st.class_id) ?? [];
      list.push(st.id);
      studentsByClass.set(st.class_id, list);
    }

    // Index active enrollments per (class_id::section_subject_id)
    const enrolledCountByPair = new Map<string, number>();
    const enrolledStudentsByPair = new Map<string, string[]>();
    for (const enr of enrollmentsRes.data ?? []) {
      const key = `${enr.class_id}::${enr.section_subject_id}`;
      enrolledCountByPair.set(key, (enrolledCountByPair.get(key) ?? 0) + 1);
      const list = enrolledStudentsByPair.get(key) ?? [];
      list.push(enr.student_id);
      enrolledStudentsByPair.set(key, list);
    }

    // Index draft score presence per (class_id::section_subject_id)
    const pairsWithDraftScores = new Set<string>();
    for (const sc of scoresRes.data ?? []) {
      if (sc.ca1 === null && sc.ca2 === null && sc.exam === null) continue;
      const clsId = classByStudent.get(sc.student_id);
      if (!clsId) continue;
      pairsWithDraftScores.add(`${clsId}::${sc.section_subject_id}`);
    }

    // Index published classes
    const publishedClasses = new Set<string>();
    for (const cts of ctsRes.data ?? []) {
      if (cts.status === "published") {
        publishedClasses.add(cts.class_id);
      }
    }

    for (const row of rawFM) {
      const cls = Array.isArray(row.classes) ? row.classes[0] : row.classes;
      if (!cls) continue;
      const classStudentIds = studentsByClass.get(cls.id) ?? [];
      for (const sid of classStudentIds) distinctTaughtStudentIds.add(sid);

      formMasterClasses.push({
        id: row.id,
        classId: cls.id,
        className: cls.name,
        academicSection: cls.academic_section,
        studentCount: studentCountByClass.get(cls.id) ?? 0,
      });
    }
    formMasterClasses.sort((a, b) => a.className.localeCompare(b.className));

    for (const row of rawST) {
      const cls = Array.isArray(row.classes) ? row.classes[0] : row.classes;
      const secSub = Array.isArray(row.section_subjects)
        ? row.section_subjects[0]
        : row.section_subjects;
      const subject = secSub
        ? Array.isArray(secSub.subjects)
          ? secSub.subjects[0]
          : secSub.subjects
        : null;

      if (!cls || !secSub) continue;

      const pairKey = `${cls.id}::${secSub.id}`;
      const enrolledStudentIds = enrolledStudentsByPair.get(pairKey) ?? [];
      for (const sid of enrolledStudentIds) distinctTaughtStudentIds.add(sid);

      const status = computeSubjectAssignmentStatus({
        isSubmitted: row.is_submitted,
        isClassPublished: publishedClasses.has(cls.id),
        hasDraftScores: pairsWithDraftScores.has(pairKey),
      });

      subjectAssignments.push({
        id: row.id,
        classId: cls.id,
        className: cls.name,
        academicSection: cls.academic_section,
        sectionSubjectId: secSub.id,
        subjectCode: secSub.code,
        subjectName: subject?.name ?? secSub.code,
        enrolledCount: enrolledCountByPair.get(pairKey) ?? 0,
        status,
        isSubmitted: row.is_submitted,
        submittedAt: row.submitted_at,
      });
    }

    subjectAssignments.sort((a, b) => {
      const clsCmp = a.className.localeCompare(b.className);
      if (clsCmp !== 0) return clsCmp;
      return a.subjectCode.localeCompare(b.subjectCode);
    });
  }

  const assignmentSummary = computeStaffAssignmentSummary({
    role: profileRow.role,
    hasActiveTerm: Boolean(selectedTerm),
    formMasterCount: formMasterClasses.length,
    subjectAssignmentCount: subjectAssignments.length,
  });

  const submittedSubjectsCount = subjectAssignments.filter(
    (s) => s.isSubmitted || s.status === "published"
  ).length;

  const isPlaceholder = Boolean(
    profileRow.login_email_is_placeholder || isPlaceholderParentEmail(authMeta.email)
  );
  const safeEmail = isPlaceholder ? null : getSafeParentEmail(authMeta.email);
  const displayEmail =
    profileRow.role === "parent"
      ? formatParentEmailDisplay(authMeta.email, isPlaceholder)
      : safeEmail || "No email on file";

  return {
    profile: {
      id: profileRow.id,
      fullName: profileRow.full_name,
      role: profileRow.role,
      jobTitle: profileRow.job_title,
      sectionScope: profileRow.section_scope,
      phone: profileRow.phone,
      email: safeEmail,
      displayEmail,
      isPlaceholderEmail: isPlaceholder,
      createdAt: profileRow.created_at,
      lastSignInAt: authMeta.lastSignInAt,
    },
    selectedTerm,
    availableTerms,
    assignmentSummary,
    stats: {
      homeroomCount: formMasterClasses.length,
      subjectAssignmentCount: subjectAssignments.length,
      distinctClassesTaught: distinctClassIds.size,
      totalStudentsTaught: distinctTaughtStudentIds.size,
      submittedSubjectsCount,
    },
    formMasterClasses,
    subjectAssignments,
    linkedChildren,
  };
}
