import type { Metadata } from "next";
import { requireAuth } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { AttendanceManager } from "@/components/teacher/attendance-manager";
import { Card } from "@/components/ui/card";
import { ShieldAlert } from "lucide-react";
import {
  getAttendanceDateBounds,
  getTodayNigeriaDate,
  validateAttendanceDate,
} from "@/lib/academic/school-days";

export const metadata: Metadata = {
  title: "Class Attendance | Teacher Workspace",
  description: "Daily class-level attendance register for Form Masters.",
};

interface PageProps {
  searchParams: Promise<{ date?: string; classId?: string }>;
}

export default async function TeacherAttendancePage({ searchParams }: PageProps) {
  const { user, profile } = await requireAuth();
  const params = await searchParams;
  const supabase = await createClient();

  const today = getTodayNigeriaDate();

  // 1. Get current active term (including starts_on and ends_on)
  const { data: currentTerm } = await supabase
    .from("terms")
    .select(`
      id,
      name,
      starts_on,
      ends_on,
      sessions (
        id,
        label,
        created_at
      )
    `)
    .eq("is_current", true)
    .single();

  if (!currentTerm) {
    return (
      <Card className="border-border/70 p-8 text-center text-xs text-muted-foreground">
        No active academic session or term configured. Please contact an administrator.
      </Card>
    );
  }

  const sessionObj = currentTerm.sessions as {
    id: string;
    label: string;
    created_at?: string;
  } | null;

  const effectiveStartsOn =
    currentTerm.starts_on ??
    (sessionObj?.created_at ? getTodayNigeriaDate(new Date(sessionObj.created_at)) : today);

  const termWindow = {
    starts_on: effectiveStartsOn,
    ends_on: currentTerm.ends_on ?? null,
  };

  const bounds = getAttendanceDateBounds(termWindow, today);

  let selectedDate = bounds.defaultDate;
  let dateNotice: string | null = null;

  if (params.date) {
    const check = validateAttendanceDate(params.date, termWindow, today);
    if (check.valid) {
      selectedDate = params.date;
    } else {
      dateNotice = `${check.reason} Showing ${bounds.defaultDate} instead.`;
    }
  }

  // 2. Check profile role
  const isAdmin = profile.role === "admin";

  // 3. Find Form Master assignment (prefer user's own homeroom class first, even if also an admin)
  let classId = params.classId;
  if (!classId) {
    const { data: fmRow } = await supabase
      .from("class_teachers")
      .select("class_id")
      .eq("teacher_id", user.id)
      .eq("term_id", currentTerm.id)
      .limit(1)
      .maybeSingle();

    classId = fmRow?.class_id;

    if (!classId && isAdmin) {
      const { data: firstClass } = await supabase
        .from("classes")
        .select("id")
        .limit(1)
        .single();
      classId = firstClass?.id;
    }
  }

  if (!classId) {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Daily Class Attendance</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Form Master Daily Attendance Register.
          </p>
        </div>
        <Card className="border-border/70 p-8 text-center space-y-3">
          <ShieldAlert className="h-10 w-10 text-amber-500 mx-auto" />
          <h2 className="text-sm font-bold">Form Master Role Required</h2>
          <p className="text-xs text-muted-foreground max-w-md mx-auto">
            You are not assigned as a Form Master for the active term ({sessionObj?.label} •{" "}
            {currentTerm.name.toUpperCase()} TERM). Daily attendance registers are exclusively maintained by designated Form Masters.
          </p>
        </Card>
      </div>
    );
  }

  // 4. Query class information
  const { data: classData } = await supabase
    .from("classes")
    .select("id, name, academic_section")
    .eq("id", classId)
    .single();

  if (!classData) {
    return (
      <Card className="border-border/70 p-8 text-center text-xs text-muted-foreground">
        Class not found.
      </Card>
    );
  }

  // 5. Query students in class
  const { data: students } = await supabase
    .from("students")
    .select("id, admission_number, full_name")
    .eq("class_id", classId)
    .order("full_name", { ascending: true });

  // 6. Query existing attendance for the selected date
  const { data: attendanceRows } = await supabase
    .from("attendance")
    .select("student_id, status")
    .eq("class_id", classId)
    .eq("term_id", currentTerm.id)
    .eq("date", selectedDate);

  const statusMap = new Map<string, "present" | "absent" | "late" | "excused">();
  (attendanceRows ?? []).forEach((r) => {
    statusMap.set(r.student_id, r.status);
  });

  const studentList = (students ?? []).map((s) => ({
    id: s.id,
    admission_number: s.admission_number,
    full_name: s.full_name,
    status: statusMap.get(s.id) ?? null,
  }));

  const sessionLabel = sessionObj?.label ?? "Current Session";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Daily Class Attendance</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          School runs Monday to Saturday. All students default to Present until updated and saved.
        </p>
      </div>

      <AttendanceManager
        key={`${classData.id}:${selectedDate}`}
        classId={classData.id}
        className={classData.name}
        academicSection={classData.academic_section}
        termId={currentTerm.id}
        termName={currentTerm.name}
        sessionLabel={sessionLabel}
        students={studentList}
        initialDate={selectedDate}
        minDate={bounds.minDate}
        maxDate={bounds.maxDate}
        hasValidSchoolDay={bounds.hasValidSchoolDay}
        termStartsOn={effectiveStartsOn}
        termEndsOn={currentTerm.ends_on ?? null}
        todayDate={today}
        hasSavedRecords={(attendanceRows?.length ?? 0) > 0}
        classIdParam={params.classId ?? null}
        dateNotice={dateNotice}
      />
    </div>
  );
}
