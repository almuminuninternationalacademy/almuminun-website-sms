import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAuth } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getStudentReportCardData } from "@/lib/reports/actions";
import { ChildRecordView, type AttendanceRecordItem } from "@/components/parent/child-record-view";
import { getTodayNigeriaDate } from "@/lib/academic/school-days";

interface PageProps {
  params: Promise<{
    studentId: string;
  }>;
}

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Child Academic Record | Parent Portal",
  description: "View child attendance register, continuous assessment results, and download official report cards.",
};

export default async function ChildDetailPage({ params }: PageProps) {
  const { user, profile } = await requireAuth();
  const { studentId } = await params;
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

  // 2. Fetch Student details
  const { data: student, error: studentError } = await supabase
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

  if (studentError || !student || !student.class_id) {
    notFound();
  }

  const cls = student.classes as unknown as {
    id: string;
    name: string;
    academic_section: "primary" | "jss" | "sss";
    sessions: { label: string } | null;
  } | null;

  // 3. Fetch active term (including starts_on and ends_on for Mon-Sat school-day attendance math)
  const { data: currentTerm } = await supabase
    .from("terms")
    .select("id, name, starts_on, ends_on, sessions(created_at)")
    .eq("is_current", true)
    .single();

  if (!currentTerm) {
    notFound();
  }

  const todayDate = getTodayNigeriaDate();
  const termSessionMeta = Array.isArray(currentTerm.sessions)
    ? currentTerm.sessions[0]
    : currentTerm.sessions;
  const effectiveStartsOn =
    currentTerm.starts_on ??
    (termSessionMeta?.created_at ? getTodayNigeriaDate(new Date(termSessionMeta.created_at)) : null);

  // 4. Fetch Attendance records for student in this term (ungated)
  const { data: attendanceData } = await supabase
    .from("attendance")
    .select("id, date, status")
    .eq("student_id", studentId)
    .eq("term_id", currentTerm.id)
    .order("date", { ascending: false });

  // 5. Fetch Class Term Status for publication gate
  const { data: termStatusRow } = await supabase
    .from("class_term_status")
    .select("status, next_term_begins")
    .eq("class_id", student.class_id)
    .eq("term_id", currentTerm.id)
    .single();

  const isPublished = termStatusRow?.status === "published";

  // 6. If published, fetch calculated student report sheet data
  let reportCalculation = null;
  if (isPublished) {
    const reportData = await getStudentReportCardData(studentId, student.class_id, currentTerm.id);
    reportCalculation = reportData?.student ?? null;
  }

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
          sessionLabel: cls?.sessions?.label || "2026/2027",
        }}
        currentTerm={{
          id: currentTerm.id,
          name: currentTerm.name,
          startsOn: effectiveStartsOn,
          endsOn: currentTerm.ends_on ?? null,
        }}
        todayDate={todayDate}
        isPublished={isPublished}
        nextTermBegins={termStatusRow?.next_term_begins}
        attendanceRecords={(attendanceData ?? []) as AttendanceRecordItem[]}
        reportCalculation={reportCalculation}
      />
    </div>
  );
}
