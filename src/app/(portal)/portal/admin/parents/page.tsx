import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import {
  createServiceRoleClient,
  listAllAuthUsers,
} from "@/lib/parents/provision";
import {
  getSafeParentEmail,
  isAuthUserBanned,
  isPlaceholderParentEmail,
} from "@/lib/parents/schema";
import {
  ParentsManager,
  type ParentDirectoryItem,
} from "@/components/admin/parents/parents-manager";

export const metadata: Metadata = {
  title: "Parents & Guardians | Al-Mu'minun Portal",
  description: "Provision parent portal accounts, manage ward links, and bulk import parents.",
};

export default async function AdminParentsPage() {
  await requireRole(["admin"]);
  const adminClient = createServiceRoleClient();

  if (!adminClient) {
    return (
      <div className="p-6 text-sm text-red-600">
        Server service configuration missing.
      </div>
    );
  }

  // Load all profiles (to include pure parents + staff who have linked children) + auth + links
  const [profilesRes, authListed, linksRes] = await Promise.all([
    adminClient
      .from("profiles")
      .select(
        "id, full_name, role, job_title, phone, must_change_password, login_email_is_placeholder, created_at"
      )
      .order("created_at", { ascending: false }),
    listAllAuthUsers(adminClient),
    adminClient
      .from("parent_students")
      .select(
        "parent_id, relationship, students(id, full_name, admission_number, classes(name, academic_section))"
      ),
  ]);

  let profileRows: Array<{
    id: string;
    full_name: string;
    role: string;
    job_title?: string | null;
    phone: string | null;
    must_change_password?: boolean;
    login_email_is_placeholder?: boolean;
    created_at: string;
  }> = profilesRes.data ?? [];

  // Fallback if migration 018 column isn't present yet
  if (profilesRes.error && profilesRes.error.message.includes("login_email_is_placeholder")) {
    const retry = await adminClient
      .from("profiles")
      .select("id, full_name, role, job_title, phone, must_change_password, created_at")
      .order("created_at", { ascending: false });
    profileRows = retry.data ?? [];
  }

  const authById = new Map(authListed.users.map((u) => [u.id, u]));

  const childrenByParent = new Map<
    string,
    Array<{
      studentId: string;
      fullName: string;
      admissionNumber: string;
      className: string;
      relationship: string;
    }>
  >();

  for (const row of linksRes.data ?? []) {
    const student = Array.isArray(row.students) ? row.students[0] : row.students;
    if (!student) continue;
    const cls = Array.isArray(student.classes) ? student.classes[0] : student.classes;
    const list = childrenByParent.get(row.parent_id) ?? [];
    list.push({
      studentId: student.id,
      fullName: student.full_name,
      admissionNumber: student.admission_number,
      className: cls?.name ?? "Unassigned",
      relationship: row.relationship ?? "parent",
    });
    childrenByParent.set(row.parent_id, list);
  }

  // Include all pure parents (role === 'parent') PLUS any staff member who has ≥1 linked child
  const eligibleRows = profileRows.filter(
    (p) => p.role === "parent" || (childrenByParent.get(p.id)?.length ?? 0) > 0
  );

  const parents: ParentDirectoryItem[] = eligibleRows.map((p) => {
    const isStaff = p.role !== "parent";
    const authUser = authById.get(p.id);
    const rawEmail = authUser?.email ?? null;
    const isPlaceholder =
      !isStaff &&
      isPlaceholderParentEmail(
        rawEmail,
        p.login_email_is_placeholder || authUser?.app_metadata?.login_email_is_placeholder === true
      );
    const bannedUntil = (authUser as { banned_until?: string | null } | undefined)?.banned_until;
    const isDisabled = isAuthUserBanned(bannedUntil);
    const mustChange = Boolean(
      p.must_change_password ||
        (authUser?.app_metadata?.must_change_password === true &&
          p.must_change_password !== false)
    );

    const status: ParentDirectoryItem["status"] = isDisabled
      ? "disabled"
      : mustChange
        ? "awaiting_first_login"
        : "active";

    return {
      id: p.id,
      fullName: p.full_name,
      phone: p.phone,
      displayEmail: isStaff ? rawEmail : getSafeParentEmail(rawEmail, isPlaceholder),
      isStaff,
      jobTitle: p.job_title ?? null,
      status,
      lastSignInAt: authUser?.last_sign_in_at ?? null,
      createdAt: p.created_at,
      children: childrenByParent.get(p.id) ?? [],
    };
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
          Parents &amp; Guardians
        </h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Provision parent logins for existing students, link multiple parents per child, and manage account access.
        </p>
      </div>

      <ParentsManager parents={parents} />
    </div>
  );
}
