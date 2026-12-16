import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { canAdminAccessAcademicSection } from "@/lib/parents/schema";
import {
  canManageResultRestrictions,
  formatTermDisplayName,
} from "@/lib/restrictions/schema";
import { isActiveStudentStatus } from "@/lib/students/status";
import { isMissingStatusSchemaError } from "@/lib/students/active-query";
import {
  RestrictionsManager,
  type RestrictionClassOption,
  type RestrictionRecordItem,
  type RestrictionStudentOption,
} from "@/components/admin/restrictions/restrictions-manager";
import type { RestrictionTermOption } from "@/components/admin/restrictions/student-restriction-dialogs";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Result Access Restrictions | Al-Mu'minun Admin Portal",
  description:
    "Manage per-student, per-term Parent Portal result access restrictions and view permanent restriction audit history.",
};

export default async function AdminRestrictionsPage() {
  const { profile } = await requireRole(["admin"]);
  const supabase = await createClient();
  const canManage = canManageResultRestrictions(profile);

  const [termsRes, classesRes, studentsRes, restrictionsRes] = await Promise.all([
    supabase
      .from("terms")
      .select("id, name, is_current, sessions(label)")
      .order("is_current", { ascending: false }),
    supabase
      .from("classes")
      .select("id, name, academic_section")
      .order("name", { ascending: true }),
    supabase
      .from("students")
      .select("id, full_name, admission_number, class_id, status, classes(id, name, academic_section)")
      .order("full_name", { ascending: true }),
    supabase
      .from("result_restrictions")
      .select(
        "id, student_id, term_id, reason, status, source, restricted_by, restricted_at, lifted_by, lifted_at, lift_note"
      )
      .order("restricted_at", { ascending: false }),
  ]);

  const migrationPending = Boolean(
    restrictionsRes.error &&
      (restrictionsRes.error.code === "42P01" ||
        restrictionsRes.error.message.includes("result_restrictions"))
  );

  const terms: RestrictionTermOption[] = (termsRes.data ?? []).map((t) => {
    const sess = Array.isArray(t.sessions) ? t.sessions[0] : t.sessions;
    return {
      id: t.id,
      name: t.name,
      sessionLabel: sess?.label ?? "",
      isCurrent: t.is_current,
    };
  });

  const termLabelById = new Map<string, string>(
    terms.map((t) => [t.id, formatTermDisplayName(t.name, t.sessionLabel)])
  );

  // Filter classes & students by admin section scope
  const scopedClasses: RestrictionClassOption[] = (classesRes.data ?? [])
    .filter((c) => canAdminAccessAcademicSection(profile.section_scope, c.academic_section))
    .map((c) => ({
      id: c.id,
      name: c.name,
      academicSection: c.academic_section,
    }));

  const studentById = new Map<
    string,
    {
      id: string;
      fullName: string;
      admissionNumber: string;
      classId: string | null;
      className: string;
      academicSection: string | null;
    }
  >();

  let studentRows = (studentsRes.data ?? []) as Array<{
    id: string;
    full_name: string;
    admission_number: string;
    class_id: string | null;
    status?: string | null;
    classes: unknown;
  }>;
  if (isMissingStatusSchemaError(studentsRes.error)) {
    const fb = await supabase
      .from("students")
      .select("id, full_name, admission_number, class_id, classes(id, name, academic_section)")
      .order("full_name", { ascending: true });
    studentRows = (fb.data ?? []) as typeof studentRows;
  }

  const scopedStudents: RestrictionStudentOption[] = [];
  for (const s of studentRows) {
    const cls = (Array.isArray(s.classes) ? s.classes[0] : s.classes) as {
      id: string;
      name: string;
      academic_section: string;
    } | null;

    if (cls && !canAdminAccessAcademicSection(profile.section_scope, cls.academic_section)) {
      continue;
    }
    if (!cls && profile.section_scope !== null) {
      continue;
    }

    const entry = {
      id: s.id,
      fullName: s.full_name,
      admissionNumber: s.admission_number,
      classId: s.class_id,
      className: cls?.name ?? "Unassigned",
      academicSection: cls?.academic_section ?? null,
    };
    studentById.set(s.id, entry);
    // Bulk restrict checklist only includes active students; audit log keeps all
    if (isActiveStudentStatus(s.status)) {
      scopedStudents.push({
        id: entry.id,
        fullName: entry.fullName,
        admissionNumber: entry.admissionNumber,
        classId: entry.classId,
        className: entry.className,
      });
    }
  }

  // Resolve actor profile names (restricted_by / lifted_by)
  const rawRestrictions = migrationPending ? [] : (restrictionsRes.data ?? []);
  const actorIds = Array.from(
    new Set(
      rawRestrictions
        .flatMap((r) => [r.restricted_by, r.lifted_by])
        .filter((id): id is string => Boolean(id))
    )
  );

  const actorNameById = new Map<string, string>();
  if (actorIds.length > 0) {
    const { data: actors } = await supabase
      .from("profiles")
      .select("id, full_name, job_title")
      .in("id", actorIds);
    for (const a of actors ?? []) {
      actorNameById.set(
        a.id,
        a.job_title ? `${a.full_name} (${a.job_title})` : a.full_name
      );
    }
  }

  const restrictions: RestrictionRecordItem[] = rawRestrictions
    .map((r) => {
      const stu = studentById.get(r.student_id);
      if (!stu) return null;
      return {
        id: r.id,
        studentId: r.student_id,
        studentName: stu.fullName,
        admissionNumber: stu.admissionNumber,
        classId: stu.classId,
        className: stu.className,
        termId: r.term_id,
        termLabel: termLabelById.get(r.term_id) ?? "Term",
        reason: r.reason,
        status: r.status as "active" | "lifted",
        source: r.source,
        restrictedByName: r.restricted_by
          ? actorNameById.get(r.restricted_by) ?? "Administrator"
          : "Automated",
        restrictedAt: r.restricted_at,
        liftedByName: r.lifted_by
          ? actorNameById.get(r.lifted_by) ?? "Administrator"
          : null,
        liftedAt: r.lifted_at,
        liftNote: r.lift_note,
      };
    })
    .filter((item): item is RestrictionRecordItem => item !== null);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
          Result Access Restrictions
        </h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Control Parent Portal access to term results per student per term. All restriction and lift actions are permanently recorded.
        </p>
      </div>

      <RestrictionsManager
        canManage={canManage}
        adminJobTitle={profile.job_title}
        sectionScope={profile.section_scope}
        migrationPending={migrationPending}
        terms={terms}
        classes={scopedClasses}
        students={scopedStudents}
        restrictions={restrictions}
      />
    </div>
  );
}
