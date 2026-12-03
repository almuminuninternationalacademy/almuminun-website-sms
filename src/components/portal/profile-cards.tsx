import Link from "next/link";
import type { Database } from "@/lib/supabase/database.types";
import {
  WORKSPACE_META,
  type WorkspaceId,
} from "@/lib/portal/workspaces";
import {
  formatAcademicSection,
  formatAdminScope,
  formatProfileDate,
  formatRoleLabel,
  getInitials,
  type StaffAssignmentSummary,
} from "@/lib/portal/profile";
import { formatRelationshipLabel } from "@/lib/parents/schema";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  AlertCircle,
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  GraduationCap,
  Layers,
  Mail,
  Phone,
  Shield,
  User,
} from "lucide-react";
import type { ProfileLinkedChildItem } from "@/lib/portal/profile.server";

type UserRole = Database["public"]["Enums"]["user_role"];
type AdminSectionScope = Database["public"]["Enums"]["admin_section_scope"];

export interface ProfileIdentityProps {
  fullName: string;
  role: UserRole;
  jobTitle: string | null;
  sectionScope: AdminSectionScope | null;
  displayEmail: string;
  phone: string | null;
  createdAt: string;
  lastSignInAt: string | null;
}

export function ProfileHeroCard({
  identity,
  termLabel,
  assignmentSummary,
  showRoleAndJobBadges = false,
}: {
  identity: ProfileIdentityProps;
  termLabel: string | null;
  assignmentSummary: StaffAssignmentSummary;
  showRoleAndJobBadges?: boolean;
}) {
  const assignmentBadgeClass =
    assignmentSummary.status === "assigned"
      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
      : assignmentSummary.status === "unassigned" ||
          assignmentSummary.status === "no_active_term"
        ? "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30"
        : "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30";

  return (
    <Card className="border-border/70 shadow-xs overflow-hidden">
      <div className="bg-gradient-to-r from-[#1E3A8A] via-[#1E40AF] to-[#0F172A] px-6 py-6 text-white">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-2xl font-bold ring-2 ring-white/25">
            {showRoleAndJobBadges
              ? getInitials(identity.fullName)
              : identity.fullName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold tracking-tight truncate">
                {identity.fullName}
              </h2>
              {showRoleAndJobBadges ? (
                <>
                  <Badge className="bg-white/20 text-white border-0 text-[10px] font-bold uppercase tracking-wide">
                    {formatRoleLabel(identity.role)}
                  </Badge>
                  {identity.jobTitle && (
                    <Badge className="bg-[#D97706] text-white border-0 text-[10px] font-bold uppercase tracking-wide">
                      {identity.jobTitle}
                    </Badge>
                  )}
                  {identity.role === "admin" && (
                    <Badge className="bg-sky-500/25 text-sky-100 border border-sky-300/30 text-[10px] font-semibold">
                      {formatAdminScope(identity.sectionScope)}
                    </Badge>
                  )}
                </>
              ) : (
                <Badge className="bg-[#D97706] text-white border-0 text-[10px] font-bold uppercase tracking-wide">
                  {identity.jobTitle || formatRoleLabel(identity.role)}
                </Badge>
              )}
            </div>
            <p className="text-xs text-blue-100/90 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="inline-flex items-center gap-1">
                <Mail className="h-3.5 w-3.5" />
                {identity.displayEmail}
              </span>
              {showRoleAndJobBadges && identity.phone && (
                <span className="inline-flex items-center gap-1 font-mono">
                  <Phone className="h-3.5 w-3.5" />
                  {identity.phone}
                </span>
              )}
              {termLabel && (
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" />
                  {termLabel}
                </span>
              )}
            </p>
          </div>
        </div>
      </div>

      {/* Assignment Status Strip */}
      <CardContent className="p-4 sm:px-6 bg-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-2.5">
          {assignmentSummary.status === "assigned" ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5 sm:mt-0" />
          ) : assignmentSummary.status === "unassigned" ||
            assignmentSummary.status === "no_active_term" ? (
            <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
          ) : (
            <Shield className="h-4 w-4 text-blue-600 shrink-0 mt-0.5 sm:mt-0" />
          )}
          <p className="text-xs text-muted-foreground leading-relaxed">
            {assignmentSummary.description}
          </p>
        </div>
        <Badge
          variant="outline"
          className={`shrink-0 text-[11px] font-semibold px-2.5 py-0.5 ${assignmentBadgeClass}`}
        >
          {assignmentSummary.badgeLabel}
        </Badge>
      </CardContent>
    </Card>
  );
}

export function ProfileBasicInfoCard({
  identity,
}: {
  identity: ProfileIdentityProps;
}) {
  return (
    <Card className="border-border/70 shadow-xs">
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-bold flex items-center gap-2">
          <User className="h-4 w-4 text-[#1E3A8A]" />
          <span>Basic Information</span>
        </CardTitle>
        <CardDescription className="text-xs">
          Core contact and account details registered in the portal.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3.5 text-xs">
        <div className="flex items-start justify-between gap-4 border-b border-border/50 pb-2.5">
          <span className="text-muted-foreground">Full Name</span>
          <span className="font-semibold text-foreground text-right">
            {identity.fullName}
          </span>
        </div>
        <div className="flex items-start justify-between gap-4 border-b border-border/50 pb-2.5">
          <span className="text-muted-foreground inline-flex items-center gap-1.5">
            <Mail className="h-3.5 w-3.5" />
            Email Address
          </span>
          <span className="font-semibold text-foreground text-right break-all">
            {identity.displayEmail || "—"}
          </span>
        </div>
        <div className="flex items-start justify-between gap-4 border-b border-border/50 pb-2.5">
          <span className="text-muted-foreground inline-flex items-center gap-1.5">
            <Phone className="h-3.5 w-3.5" />
            Phone Number
          </span>
          <span className="font-semibold text-foreground font-mono text-right">
            {identity.phone || "Not provided"}
          </span>
        </div>
        <div className="flex items-start justify-between gap-4 border-b border-border/50 pb-2.5">
          <span className="text-muted-foreground inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" />
            Account Created
          </span>
          <span className="font-medium text-foreground text-right">
            {formatProfileDate(identity.createdAt)}
          </span>
        </div>
        <div className="flex items-start justify-between gap-4">
          <span className="text-muted-foreground">Last Sign-In</span>
          <span className="font-medium text-foreground text-right">
            {formatProfileDate(identity.lastSignInAt)}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

export function ProfileRoleScopeCard({
  identity,
  heldWorkspaces,
  linkWorkspaces = true,
}: {
  identity: ProfileIdentityProps;
  heldWorkspaces?: WorkspaceId[];
  linkWorkspaces?: boolean;
}) {
  return (
    <Card className="border-border/70 shadow-xs">
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-bold flex items-center gap-2">
          <Briefcase className="h-4 w-4 text-[#0284C7]" />
          <span>Role &amp; Access Scope</span>
        </CardTitle>
        <CardDescription className="text-xs">
          Institutional role, designation, and active portal workspaces.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3.5 text-xs">
        <div className="flex items-start justify-between gap-4 border-b border-border/50 pb-2.5">
          <span className="text-muted-foreground">Account Role</span>
          <Badge variant="secondary" className="uppercase text-[10px] font-bold">
            {formatRoleLabel(identity.role)}
          </Badge>
        </div>
        <div className="flex items-start justify-between gap-4 border-b border-border/50 pb-2.5">
          <span className="text-muted-foreground">Job Title / Designation</span>
          <span className="font-semibold text-foreground text-right">
            {identity.jobTitle || "Not specified"}
          </span>
        </div>
        {identity.role === "admin" && (
          <div className="flex items-start justify-between gap-4 border-b border-border/50 pb-2.5">
            <span className="text-muted-foreground inline-flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5" />
              Section Scope
            </span>
            <span className="font-semibold text-foreground text-right">
              {formatAdminScope(identity.sectionScope)}
            </span>
          </div>
        )}
        {heldWorkspaces !== undefined && (
          <div className="flex items-start justify-between gap-4">
            <span className="text-muted-foreground">Active Workspaces</span>
            <div className="flex flex-wrap justify-end gap-1.5">
              {identity.role === "parent" ? (
                <Badge variant="outline" className="text-[10px] font-semibold">
                  Parent Portal
                </Badge>
              ) : heldWorkspaces.length > 0 ? (
                heldWorkspaces.map((ws) =>
                  linkWorkspaces ? (
                    <Link key={ws} href={WORKSPACE_META[ws].homeHref}>
                      <Badge
                        variant="outline"
                        className="text-[10px] font-semibold bg-blue-500/5 text-blue-700 dark:text-blue-400 border-blue-500/20 hover:bg-blue-500/15 transition-colors"
                      >
                        {WORKSPACE_META[ws].label}
                      </Badge>
                    </Link>
                  ) : (
                    <Badge
                      key={ws}
                      variant="outline"
                      className="text-[10px] font-semibold bg-blue-500/5 text-blue-700 dark:text-blue-400 border-blue-500/20"
                    >
                      {WORKSPACE_META[ws].label}
                    </Badge>
                  )
                )
              ) : (
                <Badge
                  variant="outline"
                  className="text-[10px] font-semibold bg-amber-500/10 text-amber-800 border-amber-500/30"
                >
                  Unassigned
                </Badge>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function ProfileLinkedChildrenCard({
  linkedChildren,
  mode,
  staffId,
}: {
  linkedChildren: ProfileLinkedChildItem[];
  mode: "self" | "admin";
  staffId?: string;
}) {
  return (
    <Card className="border-border/70 shadow-xs">
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-bold flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <GraduationCap className="h-4 w-4 text-[#1E3A8A]" />
            <span>{mode === "self" ? "Linked Students" : "Linked Children"}</span>
          </span>
          <div className="flex items-center gap-2">
            {mode === "admin" && staffId && (
              <Link
                href={`/portal/admin/parents/${staffId}`}
                className="text-[11px] font-semibold text-[#1E3A8A] hover:underline"
              >
                Manage Parent Links →
              </Link>
            )}
            <Badge variant="secondary" className="text-[10px] font-bold">
              {linkedChildren.length}
            </Badge>
          </div>
        </CardTitle>
        <CardDescription className="text-xs">
          {mode === "self"
            ? "Students linked to your parent portal account."
            : "Students linked to this staff member's derived Parent workspace."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {linkedChildren.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border/80 bg-muted/30 p-4 text-center text-xs text-muted-foreground">
            No students are currently linked to this account.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {linkedChildren.map((child) => {
              const cardContent = (
                <>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-xs font-bold text-foreground">
                        {child.fullName}
                      </p>
                      <Badge
                        variant="outline"
                        className="text-[10px] font-semibold capitalize"
                      >
                        {formatRelationshipLabel(child.relationship)}
                      </Badge>
                    </div>
                    <p className="text-[11px] text-muted-foreground font-mono">
                      {child.admissionNumber}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {child.className}
                      {child.academicSection
                        ? ` • ${formatAcademicSection(child.academicSection)}`
                        : ""}
                    </p>
                  </div>
                  {mode === "self" && (
                    <span className="text-[11px] font-semibold text-blue-600 shrink-0">
                      View →
                    </span>
                  )}
                </>
              );

              if (mode === "self") {
                return (
                  <Link
                    key={child.studentId}
                    href={`/portal/parent/${child.studentId}`}
                    className="rounded-lg border border-border/70 bg-background p-3 hover:border-blue-500/40 hover:bg-accent/40 transition-colors flex items-center justify-between gap-3"
                  >
                    {cardContent}
                  </Link>
                );
              }

              return (
                <div
                  key={child.studentId}
                  className="rounded-lg border border-border/70 bg-background p-3 flex items-center justify-between gap-3"
                >
                  {cardContent}
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
