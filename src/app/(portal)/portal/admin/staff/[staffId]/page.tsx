import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAuth } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getStaffProfileData } from "@/lib/portal/profile.server";
import { listWorkspaces } from "@/lib/portal/workspaces";
import {
  ProfileBasicInfoCard,
  ProfileHeroCard,
  ProfileLinkedChildrenCard,
  ProfileRoleScopeCard,
} from "@/components/portal/profile-cards";
import { StaffProfileManager } from "@/components/admin/staff-profile-manager";
import { ArrowLeft } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Staff Profile & Assignments | Admin Portal",
  description:
    "View a staff member's institutional profile, homeroom classes, subject assignments, and submission progress.",
};

interface PageProps {
  params: Promise<{ staffId: string }>;
  searchParams: Promise<{ termId?: string }>;
}

export default async function AdminStaffProfilePage({
  params,
  searchParams,
}: PageProps) {
  const { profile: adminProfile } = await requireAuth();
  // Only admins can open this page; teachers and parents receive the branded 404.
  if (adminProfile.role !== "admin") {
    notFound();
  }

  const [{ staffId }, { termId }] = await Promise.all([params, searchParams]);
  const supabase = await createClient();

  // Parallel fetch: staff profile data + assignable classes & active section subjects
  const [data, classesRes, sectionSubjectsRes] = await Promise.all([
    getStaffProfileData(staffId, termId ?? null, { requireStaff: true }),
    supabase
      .from("classes")
      .select("id, name, academic_section")
      .order("name", { ascending: true }),
    supabase
      .from("section_subjects")
      .select("id, code, academic_section, subjects(name)")
      .eq("is_active", true)
      .order("code", { ascending: true }),
  ]);

  if (!data) {
    notFound();
  }

  type RawSecSub = NonNullable<typeof sectionSubjectsRes.data>[number];
  const assignableSectionSubjects = (sectionSubjectsRes.data ?? []).map(
    (ss: RawSecSub) => {
      const subObj = Array.isArray(ss.subjects) ? ss.subjects[0] : ss.subjects;
      return {
        id: ss.id,
        code: ss.code,
        academic_section: ss.academic_section,
        subject_name: subObj?.name ?? ss.code,
      };
    }
  );

  const heldWorkspaces = listWorkspaces({
    hasAdminRole: data.profile.role === "admin",
    hasFormMasterRole: data.formMasterClasses.length > 0,
    hasSubjectTeacherRole: data.subjectAssignments.length > 0,
    hasParentRole: data.linkedChildren.length > 0,
  });

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Top Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Link
            href="/portal/admin/teachers"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Teachers &amp; Assignments</span>
          </Link>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
            Staff Profile
          </h1>
        </div>
      </div>

      {/* Shared Header Card */}
      <ProfileHeroCard
        identity={data.profile}
        termLabel={data.selectedTerm?.displayLabel ?? null}
        assignmentSummary={data.assignmentSummary}
        showRoleAndJobBadges
      />

      {/* Shared Basic Info + Role & Access Scope */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <ProfileBasicInfoCard identity={data.profile} />
        <ProfileRoleScopeCard
          identity={data.profile}
          heldWorkspaces={heldWorkspaces}
          linkWorkspaces={false}
        />
      </div>

      {/* Interactive Term Selector, Stats, Form Master, Quick Assign & Subject Assignments Table */}
      <StaffProfileManager
        data={data}
        adminScope={adminProfile.section_scope}
        assignableClasses={classesRes.data ?? []}
        assignableSectionSubjects={assignableSectionSubjects}
      />

      {/* Linked Children (shown ONLY if this staff member has parent_students links) */}
      {data.linkedChildren.length > 0 && (
        <ProfileLinkedChildrenCard
          linkedChildren={data.linkedChildren}
          mode="admin"
          staffId={data.profile.id}
        />
      )}
    </div>
  );
}
