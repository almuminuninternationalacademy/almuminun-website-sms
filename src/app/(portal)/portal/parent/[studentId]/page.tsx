import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAuth } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getStudentReportCardData } from "@/lib/reports/actions";
import { ChildRecordView, type AttendanceRecordItem } from "@/components/parent/child-record-view";
import { getTodayNigeriaDate } from "@/lib/academic/school-days";
import {
  isActiveStudentStatus,
  normalizeStudentStatus,
} from "@/lib/students/status";
import { isMissingStatusSchemaError } from "@/lib/students/active-query";

interface PageProps {
  params: Promise<{
    studentId: string;
  }>;
  searchParams: Promise<{
    termId?: string;
  }>;
}

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Child Academic Record | Parent Portal",
  description: "View child attendance register, continuous assessment results, and download official report cards.",
};

export default async function ChildDetailPage({ params, searchParams }: PageProps) {
  const [{ user, profile }, { studentId }, query] = await Promise.all([
    requireAuth(),
    params,
    searchParams,
  ]);
  const supabase = await createClient();

  // 1. Security Check: verify parent_students linkage for all non-admin callers
  //    (pure parents AND teacher-parents must be linked to this student; unlinking yields immediate 404).
  let relationship = "Parent/Guardian";
  if (profile.role !== "admin") {
    const { data: link, error: linkError } = await supabase
      .from("parent_students")
      .select("relationship")
      .eq("parent_id", user.id)
      .eq("student_id", studentId)
      .single();

    if (linkError || !link) {
      notFound();
    }
    relationship = link.relationship || "Parent/Guardian";
  }

  // 2. Fetch Student details (including status) and available terms in parallel
  const [studentRes, { data: allTermsRaw }] = await Promise.all([
    supabase
      .from("students")
      .select(`
        id,
        full_name,
        admission_number,
        class_id,
        enrollment_year,
        status,
        classes (
          id,
          name,
          academic_section,
          sessions (
            label
          )
        )
      `)
      .eq("id", studentId)
      .single(),
    supabase
      .from("terms")
      .select("id, name, is_current, starts_on, ends_on, sessions(label, created_at)")
      .order("is_current", { ascending: false }),
  ]);

  let studentData = studentRes.data as {
    id: string;
    full_name: string;
    admission_number: string;
    class_id: string | null;
    enrollment_year: number;
    status?: string | null;
    classes: unknown;
  } | null;
  let studentError = studentRes.error;

  if (isMissingStatusSchemaError(studentRes.error)) {
    const fb = await supabase
      .from("students")
      .select(`
        id,
        full_name,
        admission_number,
        class_id,
        enrollment_year,
        classes (
          id,
          name,
          academic_section,
          sessions (
            label
          )
        )
      `)
      .eq("id", studentId)
      .single();
    studentData = fb.data as typeof studentData;
    studentError = fb.error;
  }

  const student = studentData;
  if (studentError || !student || !student.class_id) {
    notFound();
  }

  const studentStatus = normalizeStudentStatus(student.status);
  const isStudentActive = isActiveStudentStatus(studentStatus);

  const cls = student.classes as unknown as {
    id: string;
    name: string;
    academic_section: "primary" | "jss" | "sss" | "daarul_quran";
    sessions: { label: string } | null;
  } | null;

  // 3. Resolve selected term:
  //    For non-active students, hide current-term features and default to past terms
  //    (read-only access to past published results).
  const allTerms = allTermsRaw ?? [];
  const visibleTerms = isStudentActive
    ? allTerms
    : allTerms.filter((t) => !t.is_current);
  const selectableTerms = visibleTerms.length > 0 ? visibleTerms : allTerms;
  const selectedTerm =
    (query.termId ? selectableTerms.find((t) => t.id === query.termId) : null) ??
    selectableTerms.find((t) => t.is_current) ??
    selectableTerms[0];

  if (!selectedTerm) {
    notFound();
  }

  const isViewingCurrentTermAsInactive = !isStudentActive && selectedTerm.is_current;

  const todayDate = getTodayNigeriaDate();
  const termSessionMeta = Array.isArray(selectedTerm.sessions)
    ? selectedTerm.sessions[0]
    : selectedTerm.sessions;
  const effectiveStartsOn =
    selectedTerm.starts_on ??
    (termSessionMeta?.created_at ? getTodayNigeriaDate(new Date(termSessionMeta.created_at)) : null);

  // 4. Fetch ungated Attendance, Class Term Status, and Active Result Restrictions in parallel
  const [{ data: attendanceData }, { data: termStatusRow }, restrictionsRpc] = await Promise.all([
    supabase
      .from("attendance")
      .select("id, date, status")
      .eq("student_id", studentId)
      .eq("term_id", selectedTerm.id)
      .order("date", { ascending: false }),
    supabase
      .from("class_term_status")
      .select("status, next_term_begins")
      .eq("class_id", student.class_id)
      .eq("term_id", selectedTerm.id)
      .maybeSingle(),
    supabase.rpc("get_parent_student_restrictions", {
      p_student_id: studentId,
    }),
  ]);

  const activeRestrictions = restrictionsRpc.error ? [] : (restrictionsRpc.data ?? []);
  const selectedTermRestriction = activeRestrictions.find(
    (r) => r.term_id === selectedTerm.id
  );
  const isRestrictedForSelectedTerm =
    profile.role !== "admin" && Boolean(selectedTermRestriction);

  const isPublished = termStatusRow?.status === "published";

  // 5. Fetch report sheet ONLY when published, NOT restricted, AND not viewing current term for a non-active student
  let reportCalculation = null;
  if (isPublished && !isRestrictedForSelectedTerm && !isViewingCurrentTermAsInactive) {
    // Linkage, fee restriction, and publish status are all verified above.
    // Use the trusted server-only reader so parent RLS on
    // `teacher_subject_assignments` does not silently return 0 subjects.
    const reportData = await getStudentReportCardData(
      studentId,
      student.class_id,
      selectedTerm.id,
      { useServiceRole: true }
    );
    reportCalculation = reportData?.student ?? null;
  }

  const termOptions = visibleTerms.map((t) => {
    const sess = Array.isArray(t.sessions) ? t.sessions[0] : t.sessions;
    return {
      id: t.id,
      name: t.name,
      sessionLabel: sess?.label ?? "",
      isCurrent: t.is_current,
    };
  });

  return (
    <div className="space-y-6">
      <ChildRecordView
        student={{
          id: student.id,
          fullName: student.full_name,
          admissionNumber: student.admission_number,
          relationship,
          className: cls?.name || "Assigned Class",
          section: cls?.academic_section || "primary",
          sessionLabel: termSessionMeta?.label || cls?.sessions?.label || "2026/2027",
          status: studentStatus,
        }}
        currentTerm={{
          id: selectedTerm.id,
          name: selectedTerm.name,
          startsOn: effectiveStartsOn,
          endsOn: selectedTerm.ends_on ?? null,
        }}
        availableTerms={termOptions}
        todayDate={todayDate}
        isPublished={isViewingCurrentTermAsInactive ? false : isPublished}
        nextTermBegins={
          isRestrictedForSelectedTerm || isViewingCurrentTermAsInactive
            ? null
            : termStatusRow?.next_term_begins
        }
        attendanceRecords={
          isStudentActive ? ((attendanceData ?? []) as AttendanceRecordItem[]) : []
        }
        reportCalculation={reportCalculation}
        resultRestriction={
          isRestrictedForSelectedTerm && selectedTermRestriction
            ? {
                reason: selectedTermRestriction.reason,
                restrictedAt: selectedTermRestriction.restricted_at,
              }
            : null
        }
      />
    </div>
  );
}
