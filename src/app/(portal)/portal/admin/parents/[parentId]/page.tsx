import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { createServiceRoleClient } from "@/lib/parents/provision";
import {
  canAdminAccessAcademicSection,
  getSafeParentEmail,
  isAuthUserBanned,
  isPlaceholderParentEmail,
} from "@/lib/parents/schema";
import {
  ParentDetailManager,
  type ParentDetailData,
} from "@/components/admin/parents/parent-detail-manager";
import { canManageResultRestrictions } from "@/lib/restrictions/schema";
import type { RestrictionTermOption } from "@/components/admin/restrictions/student-restriction-dialogs";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";

export const metadata: Metadata = {
  title: "Parent Account Detail | Al-Mu'minun Portal",
  description: "Manage parent account details, linked children, password resets, and login access.",
};

interface PageProps {
  params: Promise<{ parentId: string }>;
}

export default async function AdminParentDetailPage({ params }: PageProps) {
  const { profile: adminProfile } = await requireRole(["admin"]);
  const { parentId } = await params;

  const adminClient = createServiceRoleClient();
  if (!adminClient) {
    notFound();
  }

  // Fetch parent profile (pure parent OR staff-parent), auth record, and links
  const [profileRes, authRes, linksRes] = await Promise.all([
    adminClient
      .from("profiles")
      .select(
        "id, full_name, role, job_title, phone, must_change_password, login_email_is_placeholder, created_at"
      )
      .eq("id", parentId)
      .maybeSingle(),
    adminClient.auth.admin.getUserById(parentId),
    adminClient
      .from("parent_students")
      .select(
        "id, student_id, relationship, created_at, linked_by, students(id, full_name, admission_number, classes(id, name, academic_section))"
      )
      .eq("parent_id", parentId)
      .order("created_at", { ascending: false }),
  ]);

  let parentRow: {
    id: string;
    full_name: string;
    role: string;
    job_title?: string | null;
    phone: string | null;
    must_change_password?: boolean;
    login_email_is_placeholder?: boolean;
    created_at: string;
  } | null = profileRes.data;

  if (profileRes.error && profileRes.error.message.includes("login_email_is_placeholder")) {
    const retry = await adminClient
      .from("profiles")
      .select("id, full_name, role, job_title, phone, must_change_password, created_at")
      .eq("id", parentId)
      .maybeSingle();
    parentRow = retry.data;
  }

  if (
    !parentRow ||
    (parentRow.role !== "parent" && parentRow.role !== "teacher" && parentRow.role !== "admin")
  ) {
    notFound();
  }

  let rawLinks: Array<{
    id: string;
    student_id: string;
    relationship: string | null;
    created_at: string;
    linked_by?: string | null;
    students: unknown;
  }> = (linksRes.data as typeof rawLinks) ?? [];

  if (linksRes.error && linksRes.error.message.includes("linked_by")) {
    const retryLinks = await adminClient
      .from("parent_students")
      .select(
        "id, student_id, relationship, created_at, students(id, full_name, admission_number, classes(id, name, academic_section))"
      )
      .eq("parent_id", parentId)
      .order("created_at", { ascending: false });
    rawLinks = (retryLinks.data as typeof rawLinks) ?? [];
  }

  // Resolve linked_by admin names if present
  const linkedByIds = Array.from(
    new Set(rawLinks.map((l) => l.linked_by).filter((v): v is string => Boolean(v)))
  );
  const linkedByNames = new Map<string, string>();
  if (linkedByIds.length > 0) {
    const { data: admins } = await adminClient
      .from("profiles")
      .select("id, full_name")
      .in("id", linkedByIds);
    for (const a of admins ?? []) {
      linkedByNames.set(a.id, a.full_name);
    }
  }

  const authUser = authRes.data?.user;
  const rawEmail = authUser?.email ?? null;
  const isPlaceholder = isPlaceholderParentEmail(
    rawEmail,
    parentRow.login_email_is_placeholder ||
      authUser?.app_metadata?.login_email_is_placeholder === true
  );
  const bannedUntil = (authUser as { banned_until?: string | null } | undefined)?.banned_until;
  const isDisabled = isAuthUserBanned(bannedUntil);
  const mustChangePassword = Boolean(
    parentRow.must_change_password ||
      (authUser?.app_metadata?.must_change_password === true &&
        parentRow.must_change_password !== false)
  );

  const linkedChildren: ParentDetailData["linkedChildren"] = [];
  for (const row of rawLinks) {
    const s = Array.isArray(row.students) ? row.students[0] : row.students;
    const student = s as {
      id: string;
      full_name: string;
      admission_number: string;
      classes:
        | { id: string; name: string; academic_section: string }
        | Array<{ id: string; name: string; academic_section: string }>
        | null;
    } | null;
    if (!student) continue;

    const cls = Array.isArray(student.classes) ? student.classes[0] : student.classes;
    const academicSection = cls?.academic_section ?? null;

    linkedChildren.push({
      linkId: row.id,
      studentId: student.id,
      fullName: student.full_name,
      admissionNumber: student.admission_number,
      classId: cls?.id ?? null,
      className: cls?.name ?? "Unassigned",
      academicSection: academicSection ?? "",
      relationship: row.relationship ?? "parent",
      linkedAt: row.created_at,
      linkedByName: row.linked_by ? linkedByNames.get(row.linked_by) ?? null : null,
      canAdminManage: canAdminAccessAcademicSection(adminProfile.section_scope, academicSection),
    });
  }

  const isStaff = parentRow.role !== "parent";
  const detail: ParentDetailData = {
    id: parentRow.id,
    fullName: parentRow.full_name,
    phone: parentRow.phone ?? "",
    displayEmail: isStaff ? rawEmail : getSafeParentEmail(rawEmail, isPlaceholder),
    isPlaceholderEmail: !isStaff && isPlaceholder,
    isStaff,
    role: parentRow.role as "parent" | "teacher" | "admin",
    jobTitle: parentRow.job_title ?? null,
    mustChangePassword,
    isDisabled,
    createdAt: parentRow.created_at,
    lastSignInAt: authUser?.last_sign_in_at ?? null,
    linkedChildren,
  };

  const canManageRestrictions = canManageResultRestrictions(adminProfile);
  let terms: RestrictionTermOption[] = [];
  if (canManageRestrictions) {
    const { data: termsRaw } = await adminClient
      .from("terms")
      .select("id, name, is_current, sessions(label)")
      .order("is_current", { ascending: false });
    terms = (termsRaw ?? []).map((t) => {
      const sess = Array.isArray(t.sessions) ? t.sessions[0] : t.sessions;
      return {
        id: t.id,
        name: t.name,
        sessionLabel: sess?.label ?? "",
        isCurrent: t.is_current,
      };
    });
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <Link href="/portal/admin/parents">
          <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5 cursor-pointer">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Parents &amp; Guardians</span>
          </Button>
        </Link>
      </div>

      <ParentDetailManager
        parent={detail}
        canManageRestrictions={canManageRestrictions}
        terms={terms}
      />
    </div>
  );
}
