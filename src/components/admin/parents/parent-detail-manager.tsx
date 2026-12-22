"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  linkStudentsToParentAction,
  resetParentPasswordAction,
  searchStudentsForLinkingAction,
  toggleParentLoginStatusAction,
  unlinkStudentFromParentAction,
  updateLinkRelationshipAction,
  updateParentDetailsAction,
  type StudentSearchOption,
} from "@/lib/parents/links";
import {
  PARENT_NO_EMAIL_LABEL,
  PARENT_RELATIONSHIPS,
  formatRelationshipLabel,
  normalizeRelationship,
  type ParentRelationship,
} from "@/lib/parents/schema";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import {
  ParentCredentialsCard,
  type ParentCredentialsSlipInfo,
} from "@/components/admin/parents/credentials-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Ban,
  Briefcase,
  CheckCircle2,
  Clock,
  Info,
  KeyRound,
  Link2,
  Loader2,
  Mail,
  Phone,
  Save,
  Search,
  ShieldBan,
  ShieldCheck,
  Unlink,
  User,
} from "lucide-react";
import {
  RestrictStudentDialog,
  type RestrictionTermOption,
} from "@/components/admin/restrictions/student-restriction-dialogs";

export interface ParentDetailData {
  id: string;
  fullName: string;
  phone: string;
  displayEmail: string | null;
  isPlaceholderEmail: boolean;
  mustChangePassword: boolean;
  isDisabled: boolean;
  isStaff?: boolean;
  role?: "parent" | "teacher" | "admin";
  jobTitle?: string | null;
  createdAt: string;
  lastSignInAt: string | null;
  linkedChildren: Array<{
    linkId: string;
    studentId: string;
    fullName: string;
    admissionNumber: string;
    classId: string | null;
    className: string;
    academicSection: string;
    relationship: string;
    linkedAt: string;
    linkedByName: string | null;
    canAdminManage: boolean;
  }>;
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "Never";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-NG", { year: "numeric", month: "short", day: "numeric" });
}

export function ParentDetailManager({
  parent,
  canManageRestrictions = false,
  terms = [],
}: {
  parent: ParentDetailData;
  canManageRestrictions?: boolean;
  terms?: RestrictionTermOption[];
}) {
  const router = useRouter();
  const [isRestrictAllOpen, setIsRestrictAllOpen] = React.useState(false);

  // Edit details state
  const [fullName, setFullName] = React.useState(parent.fullName);
  const [phone, setPhone] = React.useState(parent.phone);
  const [email, setEmail] = React.useState(parent.displayEmail ?? "");
  const [isSavingDetails, setIsSavingDetails] = React.useState(false);

  // Per-child link actions
  const [unlinkingStudentId, setUnlinkingStudentId] = React.useState<string | null>(null);
  const [unlinkCandidate, setUnlinkCandidate] = React.useState<{ studentId: string; fullName: string } | null>(null);
  const [updatingRelStudentId, setUpdatingRelStudentId] = React.useState<string | null>(null);

  // Link more children search
  const [studentQuery, setStudentQuery] = React.useState("");
  const [searchResults, setSearchResults] = React.useState<StudentSearchOption[]>([]);
  const [isSearching, setIsSearching] = React.useState(false);
  const [linkingStudentId, setLinkingStudentId] = React.useState<string | null>(null);
  const [newLinkRel, setNewLinkRel] = React.useState<ParentRelationship>("parent");

  // Terminal actions: Reset password & Disable/Enable login
  const [isResetConfirmOpen, setIsResetConfirmOpen] = React.useState(false);
  const [resetCredentials, setResetCredentials] =
    React.useState<ParentCredentialsSlipInfo | null>(null);
  const [isDisableConfirmOpen, setIsDisableConfirmOpen] = React.useState(false);
  const [isEnabling, setIsEnabling] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setIsSearching(true);
      const res = await searchStudentsForLinkingAction(studentQuery);
      if (active) {
        setIsSearching(false);
        if (res.success && res.data) {
          setSearchResults(res.data);
        }
      }
    }, 220);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [studentQuery]);

  const linkedStudentIds = React.useMemo(
    () => new Set(parent.linkedChildren.map((c) => c.studentId)),
    [parent.linkedChildren]
  );

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingDetails(true);
    const res = await updateParentDetailsAction({
      parentId: parent.id,
      fullName: fullName.trim(),
      phone: phone.trim(),
      email: email.trim(),
    });
    setIsSavingDetails(false);

    if (!res.success) {
      toast.error(res.error || "Failed to update parent details.");
      return;
    }
    toast.success("Parent details updated.");
    router.refresh();
  };

  const handleRelationshipChange = async (
    studentId: string,
    relationship: ParentRelationship
  ) => {
    setUpdatingRelStudentId(studentId);
    const res = await updateLinkRelationshipAction(parent.id, studentId, relationship);
    setUpdatingRelStudentId(null);

    if (!res.success) {
      toast.error(res.error || "Failed to update relationship.");
      return;
    }
    toast.success("Relationship updated.");
    router.refresh();
  };

  const handleConfirmUnlink = async () => {
    if (!unlinkCandidate) return;
    setUnlinkingStudentId(unlinkCandidate.studentId);
    const res = await unlinkStudentFromParentAction(parent.id, unlinkCandidate.studentId);
    setUnlinkingStudentId(null);

    if (!res.success) {
      return { error: res.error || "Failed to unlink student." };
    }
    toast.success(`Unlinked ${unlinkCandidate.fullName} from ${parent.fullName}.`);
    setUnlinkCandidate(null);
    router.refresh();
  };

  const handleLinkStudent = async (student: StudentSearchOption) => {
    setLinkingStudentId(student.id);
    const res = await linkStudentsToParentAction(parent.id, [
      { studentId: student.id, relationship: newLinkRel },
    ]);
    setLinkingStudentId(null);

    if (!res.success) {
      toast.error(res.error || "Failed to link student.");
      return;
    }
    toast.success(`Linked ${student.fullName} as ${formatRelationshipLabel(newLinkRel)}.`);
    router.refresh();
  };

  const handleConfirmResetPassword = async () => {
    const res = await resetParentPasswordAction(parent.id);
    if (!res.success || !res.data) {
      return { error: res.error || "Failed to reset password." };
    }
    setResetCredentials({
      parentName: parent.fullName,
      phone: parent.phone,
      displayEmail: parent.displayEmail,
      temporaryPassword: res.data.temporaryPassword,
      children: parent.linkedChildren.map((c) => ({
        fullName: c.fullName,
        admissionNumber: c.admissionNumber,
        className: c.className,
      })),
    });
    toast.success("Temporary password generated. Share it securely with the parent.");
    router.refresh();
  };

  const handleConfirmDisable = async () => {
    const res = await toggleParentLoginStatusAction(parent.id, true);
    if (!res.success) {
      return { error: res.error || "Failed to disable login." };
    }
    toast.success(`Login disabled for ${parent.fullName}.`);
    router.refresh();
  };

  const handleEnableLogin = async () => {
    setIsEnabling(true);
    const res = await toggleParentLoginStatusAction(parent.id, false);
    setIsEnabling(false);
    if (!res.success) {
      toast.error(res.error || "Failed to enable login.");
      return;
    }
    toast.success(`Login re-enabled for ${parent.fullName}.`);
    router.refresh();
  };

  const statusBadge = parent.isDisabled ? (
    <Badge className="bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30">
      Disabled
    </Badge>
  ) : parent.mustChangePassword ? (
    <Badge className="bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30">
      Awaiting first login
    </Badge>
  ) : (
    <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30">
      Active
    </Badge>
  );

  return (
    <div className="space-y-6">
      {/* Summary Header */}
      <Card className="border-border/70 shadow-xs">
        <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1E3A8A]/10 text-[#1E3A8A] font-bold text-sm">
                {parent.fullName.charAt(0).toUpperCase()}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-lg sm:text-xl font-bold tracking-tight">
                    {parent.fullName}
                  </h1>
                  {parent.isStaff && (
                    <Badge
                      variant="outline"
                      className="text-[10.5px] font-semibold bg-[#1E3A8A]/10 text-[#1E3A8A] border-[#1E3A8A]/25 inline-flex items-center gap-1"
                    >
                      <Briefcase className="h-3 w-3" />
                      <span>
                        Staff{parent.jobTitle ? ` • ${parent.jobTitle}` : ""}
                      </span>
                    </Badge>
                  )}
                  {statusBadge}
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground mt-0.5">
                  <span className="inline-flex items-center gap-1 font-mono">
                    <Phone className="h-3 w-3" />
                    {parent.phone || "No phone"}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Mail className="h-3 w-3" />
                    {parent.displayEmail ?? PARENT_NO_EMAIL_LABEL}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    Created {formatDate(parent.createdAt)} • Last sign-in{" "}
                    {formatDate(parent.lastSignInAt)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {!parent.isStaff && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setIsResetConfirmOpen(true)}
                className="h-8 text-xs font-semibold gap-1.5 cursor-pointer"
              >
                <KeyRound className="h-3.5 w-3.5 text-[#1E3A8A]" />
                <span>Reset Password</span>
              </Button>

              {parent.isDisabled ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={handleEnableLogin}
                  disabled={isEnabling}
                  className="h-8 text-xs font-semibold gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                >
                  {isEnabling ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ShieldCheck className="h-3.5 w-3.5" />
                  )}
                  <span>Enable Login</span>
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setIsDisableConfirmOpen(true)}
                  className="h-8 text-xs font-semibold gap-1.5 border-red-300 text-[#DC2626] hover:bg-red-50 hover:text-[#B91C1C] cursor-pointer"
                >
                  <Ban className="h-3.5 w-3.5" />
                  <span>Disable Login</span>
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Staff-Parent Governance Notice */}
      {parent.isStaff && (
        <div className="rounded-xl border border-[#1E3A8A]/25 bg-[#1E3A8A]/5 px-4 py-3 flex items-start gap-2.5 text-xs text-foreground">
          <Info className="h-4 w-4 text-[#1E3A8A] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-medium">
              This is a staff account. Manage password/access from{" "}
              <Link
                href="/portal/admin/teachers"
                className="font-semibold text-[#1E3A8A] underline underline-offset-2 hover:opacity-80"
              >
                Staff Management
              </Link>
              . To remove parent access, unlink the children.
            </p>
            <p className="text-muted-foreground">
              When at least one child is linked, this staff member sees a{" "}
              <span className="font-semibold">My Children</span> workspace in their
              portal switcher and can also sign in at the Parent Login page using
              their existing staff password.
            </p>
          </div>
        </div>
      )}

      {/* One-time Reset Password Credentials Card */}
      {resetCredentials && (
        <ParentCredentialsCard
          info={resetCredentials}
          onClose={() => setResetCredentials(null)}
          closeLabel="Dismiss"
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Parent / Staff Account Details */}
        <Card className="lg:col-span-5 border-border/70 shadow-xs h-fit">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-bold flex items-center gap-2">
              {parent.isStaff ? (
                <Briefcase className="h-4 w-4 text-[#1E3A8A]" />
              ) : (
                <User className="h-4 w-4 text-[#1E3A8A]" />
              )}
              <span>
                {parent.isStaff ? "Staff Account Details" : "Parent Account Details"}
              </span>
            </CardTitle>
            <CardDescription className="text-xs">
              {parent.isStaff
                ? "Read-only summary. Edit name, contact info, or login access from Staff Management."
                : "Update contact details. Adding a real email to a phone-only parent enables email login & self-service reset."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {parent.isStaff ? (
              <div className="space-y-3 text-xs">
                <div className="rounded-lg border border-border/70 bg-muted/20 p-3 space-y-2">
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Full Name</span>
                    <span className="font-semibold text-right">{parent.fullName}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Staff Role</span>
                    <span className="font-semibold capitalize text-right">
                      {parent.jobTitle || parent.role || "Staff"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Phone</span>
                    <span className="font-mono text-right">{parent.phone || "—"}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Email</span>
                    <span className="text-right break-all">
                      {parent.displayEmail ?? "—"}
                    </span>
                  </div>
                </div>
                <Button
                  nativeButton={false}
                  render={<Link href="/portal/admin/teachers" />}
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs font-semibold w-full"
                >
                  Open Staff Management
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSaveDetails} className="space-y-3.5">
                <div className="space-y-1.5">
                  <Label htmlFor="pd-name" className="text-xs font-semibold">
                    Full Name
                  </Label>
                  <Input
                    id="pd-name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="h-9 text-xs"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="pd-phone" className="text-xs font-semibold">
                    Nigerian Phone Number
                  </Label>
                  <Input
                    id="pd-phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="h-9 text-xs font-mono"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="pd-email" className="text-xs font-semibold">
                    Email Address{" "}
                    <span className="text-muted-foreground font-normal">
                      ({parent.isPlaceholderEmail ? "Currently phone-only" : "Optional"})
                    </span>
                  </Label>
                  <Input
                    id="pd-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={PARENT_NO_EMAIL_LABEL}
                    className="h-9 text-xs"
                  />
                </div>

                <Button
                  type="submit"
                  size="sm"
                  disabled={isSavingDetails}
                  className="h-9 text-xs font-semibold bg-[#1E3A8A] hover:bg-[#1E3A8A]/90 text-white gap-1.5 cursor-pointer"
                >
                  {isSavingDetails ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  <span>{isSavingDetails ? "Saving..." : "Save Changes"}</span>
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        {/* Right: Linked Children & Link More */}
        <div className="lg:col-span-7 space-y-6">
          <Card className="border-border/70 shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-bold flex items-center justify-between gap-2 flex-wrap">
                <span className="flex items-center gap-2">
                  <Link2 className="h-4 w-4 text-[#0284C7]" />
                  <span>Linked Children</span>
                  <Badge variant="secondary" className="text-[11px] font-bold">
                    {parent.linkedChildren.length}
                  </Badge>
                </span>
                {canManageRestrictions && parent.linkedChildren.length > 0 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setIsRestrictAllOpen(true)}
                    className="h-7 px-2.5 text-[11px] font-semibold text-red-600 border-red-200 hover:bg-red-50 cursor-pointer gap-1"
                  >
                    <ShieldBan className="h-3 w-3" />
                    <span>Restrict all children</span>
                  </Button>
                )}
              </CardTitle>
              <CardDescription className="text-xs">
                Students visible to this parent in the Parent Portal.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {parent.linkedChildren.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                  No children are linked to this parent yet. Use the search box below to link students.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {parent.linkedChildren.map((child) => {
                    const isUnlinking = unlinkingStudentId === child.studentId;
                    const isUpdatingRel = updatingRelStudentId === child.studentId;
                    return (
                      <div
                        key={child.linkId}
                        className="rounded-lg border border-border/70 bg-background p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-foreground">
                              {child.fullName}
                            </span>
                            <span className="font-mono text-[10.5px] text-muted-foreground">
                              {child.admissionNumber}
                            </span>
                            {child.classId ? (
                              <Link href={`/portal/admin/classes/${child.classId}`}>
                                <Badge variant="outline" className="text-[10px] hover:bg-accent">
                                  {child.className}
                                </Badge>
                              </Link>
                            ) : (
                              <Badge variant="outline" className="text-[10px]">
                                {child.className}
                              </Badge>
                            )}
                          </div>
                          <p className="text-[10.5px] text-muted-foreground">
                            Linked {formatDate(child.linkedAt)}
                            {child.linkedByName ? ` by ${child.linkedByName}` : ""}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <select
                            value={normalizeRelationship(child.relationship)}
                            disabled={!child.canAdminManage || isUpdatingRel || isUnlinking}
                            onChange={(e) =>
                              void handleRelationshipChange(
                                child.studentId,
                                e.target.value as ParentRelationship
                              )
                            }
                            aria-label={`Relationship to ${child.fullName}`}
                            className="h-8 rounded-md border border-input bg-background px-2 text-xs font-medium disabled:opacity-50"
                          >
                            {PARENT_RELATIONSHIPS.map((rel) => (
                              <option key={rel} value={rel}>
                                {formatRelationshipLabel(rel)}
                              </option>
                            ))}
                          </select>

                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={!child.canAdminManage || isUnlinking}
                            onClick={() =>
                              setUnlinkCandidate({ studentId: child.studentId, fullName: child.fullName })
                            }
                            title={
                              child.canAdminManage
                                ? "Unlink child"
                                : "Outside your administrative section scope"
                            }
                            className="h-8 text-xs font-semibold gap-1 text-red-600 border-red-200 hover:bg-red-50 cursor-pointer"
                          >
                            {isUnlinking ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Unlink className="h-3.5 w-3.5" />
                            )}
                            <span>Unlink</span>
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Link More Children */}
          <Card className="border-border/70 shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>Link More Children</span>
              </CardTitle>
              <CardDescription className="text-xs">
                Search existing students in your administrative scope and link them immediately.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    value={studentQuery}
                    onChange={(e) => setStudentQuery(e.target.value)}
                    placeholder="Search student name or admission no..."
                    className="pl-9 h-9 text-xs"
                  />
                  {isSearching && (
                    <Loader2 className="absolute right-3 top-2.5 h-4 w-4 animate-spin text-muted-foreground" />
                  )}
                </div>
                <select
                  value={newLinkRel}
                  onChange={(e) => setNewLinkRel(e.target.value as ParentRelationship)}
                  aria-label="Relationship for newly linked student"
                  className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs font-semibold"
                >
                  {PARENT_RELATIONSHIPS.map((rel) => (
                    <option key={rel} value={rel}>
                      As {formatRelationshipLabel(rel)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="max-h-56 overflow-y-auto rounded-lg border border-border/70 divide-y divide-border/50">
                {searchResults.length === 0 ? (
                  <div className="p-4 text-center text-xs text-muted-foreground">
                    No matching students found in your section scope.
                  </div>
                ) : (
                  searchResults.map((s) => {
                    const alreadyLinked = linkedStudentIds.has(s.id);
                    const isLinking = linkingStudentId === s.id;
                    return (
                      <div
                        key={s.id}
                        className="px-3 py-2.5 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-foreground">{s.fullName}</span>
                            <span className="font-mono text-[10px] text-muted-foreground">
                              {s.admissionNumber}
                            </span>
                            <Badge variant="outline" className="text-[10px] py-0">
                              {s.className}
                            </Badge>
                          </div>
                          {s.existingParents.length > 0 && (
                            <span className="text-[10px] text-muted-foreground block mt-0.5">
                              Linked:{" "}
                              {s.existingParents
                                .map(
                                  (p) =>
                                    `${formatRelationshipLabel(p.relationship)} (${p.fullName})`
                                )
                                .join(", ")}
                            </span>
                          )}
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant={alreadyLinked ? "secondary" : "outline"}
                          disabled={alreadyLinked || isLinking}
                          onClick={() => void handleLinkStudent(s)}
                          className="h-7 text-[11px] font-semibold shrink-0 cursor-pointer"
                        >
                          {isLinking ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : alreadyLinked ? (
                            "Linked"
                          ) : (
                            "+ Link"
                          )}
                        </Button>
                      </div>
                    );
                  })
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Terminal Confirmations: pure parent accounts only */}
      {!parent.isStaff && (
        <>
          <ConfirmDialog
            open={isResetConfirmOpen}
            onOpenChange={setIsResetConfirmOpen}
            title={`Reset password for ${parent.fullName}?`}
            description="This immediately invalidates the parent's current password, generates a new one-time temporary password, and forces a password change on next login."
            details={[
              { label: "Parent", value: parent.fullName },
              { label: "Phone", value: parent.phone || "—" },
              { label: "Email", value: parent.displayEmail ?? PARENT_NO_EMAIL_LABEL },
            ]}
            confirmLabel="Generate Temporary Password"
            onConfirm={handleConfirmResetPassword}
          />

          <ConfirmDialog
            open={isDisableConfirmOpen}
            onOpenChange={setIsDisableConfirmOpen}
            title={`Disable login for ${parent.fullName}?`}
            description="This immediately blocks this parent from signing into the Parent Portal. Their account and child links are preserved and can be re-enabled later."
            details={[
              { label: "Parent", value: parent.fullName },
              { label: "Phone", value: parent.phone || "—" },
              { label: "Linked Children", value: `${parent.linkedChildren.length}` },
            ]}
            confirmLabel="Disable Login"
            variant="destructive"
            onConfirm={handleConfirmDisable}
          />
        </>
      )}
      {canManageRestrictions && parent.linkedChildren.length > 0 && (
        <RestrictStudentDialog
          open={isRestrictAllOpen}
          onClose={() => setIsRestrictAllOpen(false)}
          terms={terms}
          contextLabel={`Restricting all ${parent.linkedChildren.length} linked ${
            parent.linkedChildren.length === 1 ? "child" : "children"
          } of ${parent.fullName}`}
          students={parent.linkedChildren.map((c) => ({
            id: c.studentId,
            fullName: c.fullName,
            admissionNumber: c.admissionNumber,
            className: c.className,
          }))}
        />
      )}
      <ConfirmDialog
        open={unlinkCandidate !== null}
        onOpenChange={(open) => {
          if (!open) setUnlinkCandidate(null);
        }}
        title="Unlink Student?"
        description={
          unlinkCandidate
            ? `Are you sure you want to unlink ${unlinkCandidate.fullName} from ${parent.fullName}? The student record itself will not be deleted.`
            : ""
        }
        confirmLabel="Yes, Unlink"
        variant="destructive"
        onConfirm={handleConfirmUnlink}
      />
    </div>
  );
}
