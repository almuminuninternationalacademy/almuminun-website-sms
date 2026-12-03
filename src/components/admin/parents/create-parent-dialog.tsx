"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { normalizeNigerianPhone } from "@/lib/auth/phone";
import {
  createParentWithLinksAction,
  linkStudentsToParentAction,
  searchStudentsForLinkingAction,
  type StudentSearchOption,
} from "@/lib/parents/links";
import {
  PARENT_RELATIONSHIPS,
  formatRelationshipLabel,
  type ParentRelationship,
} from "@/lib/parents/schema";
import type { ExistingParentSummary } from "@/lib/parents/provision";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import {
  ParentCredentialsCard,
  type ParentCredentialsSlipInfo,
} from "@/components/admin/parents/credentials-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Search,
  UserPlus,
  X,
} from "lucide-react";

export interface SelectedChildLink {
  studentId: string;
  fullName: string;
  admissionNumber: string;
  className: string;
  relationship: ParentRelationship;
  existingParents: Array<{ parentId: string; fullName: string; relationship: string }>;
}

interface CreateParentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialFullName?: string;
  initialPhone?: string;
  initialEmail?: string;
  preselectedStudents?: SelectedChildLink[];
  onCreated?: () => void;
}

export function CreateParentDialog(props: CreateParentDialogProps) {
  if (!props.open) return null;
  return <CreateParentDialogInner {...props} />;
}

function CreateParentDialogInner({
  onOpenChange,
  initialFullName = "",
  initialPhone = "",
  initialEmail = "",
  preselectedStudents = [],
  onCreated,
}: CreateParentDialogProps) {
  const router = useRouter();
  const [fullName, setFullName] = React.useState(initialFullName);
  const [phone, setPhone] = React.useState(initialPhone);
  const [email, setEmail] = React.useState(initialEmail);
  const [selectedChildren, setSelectedChildren] = React.useState<SelectedChildLink[]>(
    preselectedStudents
  );

  // Student search state (debounced)
  const [studentQuery, setStudentQuery] = React.useState("");
  const [searchResults, setSearchResults] = React.useState<StudentSearchOption[]>([]);
  const [isSearching, setIsSearching] = React.useState(false);

  // Flow states
  const [formError, setFormError] = React.useState<string | null>(null);
  const [isConfirmOpen, setIsConfirmOpen] = React.useState(false);
  const [duplicateMatch, setDuplicateMatch] = React.useState<{
    matchedBy: "phone" | "email";
    parent: ExistingParentSummary;
  } | null>(null);
  const [isLinkingStaff, setIsLinkingStaff] = React.useState(false);
  const [createdCredentials, setCreatedCredentials] =
    React.useState<ParentCredentialsSlipInfo | null>(null);

  // Debounced student search
  React.useEffect(() => {
    if (createdCredentials) return;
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
  }, [studentQuery, createdCredentials]);

  const normalizedPhone = normalizeNigerianPhone(phone);
  const phoneTouched = phone.trim().length > 0;

  const toggleStudent = (s: StudentSearchOption) => {
    setSelectedChildren((prev) => {
      if (prev.some((c) => c.studentId === s.id)) {
        return prev.filter((c) => c.studentId !== s.id);
      }
      return [
        ...prev,
        {
          studentId: s.id,
          fullName: s.fullName,
          admissionNumber: s.admissionNumber,
          className: s.className,
          relationship: "parent",
          existingParents: s.existingParents,
        },
      ];
    });
  };

  const updateChildRelationship = (studentId: string, rel: ParentRelationship) => {
    setSelectedChildren((prev) =>
      prev.map((c) => (c.studentId === studentId ? { ...c, relationship: rel } : c))
    );
  };

  const handleRequestCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setDuplicateMatch(null);

    if (fullName.trim().length < 2) {
      setFormError("Parent full name must be at least 2 characters.");
      return;
    }
    if (!normalizedPhone) {
      setFormError("Enter a valid Nigerian phone number (e.g. 08031234567 or +2348031234567).");
      return;
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFormError("Enter a valid email address or leave email blank.");
      return;
    }

    setIsConfirmOpen(true);
  };

  const handleConfirmCreate = async () => {
    const res = await createParentWithLinksAction({
      fullName: fullName.trim(),
      phone: phone.trim(),
      email: email.trim() || "",
      links: selectedChildren.map((c) => ({
        studentId: c.studentId,
        relationship: c.relationship,
      })),
    });

    if (!res.success || !res.data) {
      return { error: res.error || "Failed to create parent account." };
    }

    if (res.data.duplicate && res.data.existingParent) {
      setDuplicateMatch({
        matchedBy: res.data.matchedBy ?? "phone",
        parent: res.data.existingParent,
      });
      toast.info(
        res.data.existingParent.isStaff
          ? `Matched staff member ${res.data.existingParent.fullName}. Link them as a parent using their existing staff login.`
          : "This parent already exists — open their profile to link children."
      );
      return;
    }

    if (res.data.temporaryPassword && res.data.phone) {
      setCreatedCredentials({
        parentName: res.data.fullName ?? fullName.trim(),
        phone: res.data.phone,
        displayEmail: res.data.displayEmail ?? null,
        temporaryPassword: res.data.temporaryPassword,
        children: (res.data.linkedChildren ?? []).map((c) => ({
          fullName: c.fullName,
          admissionNumber: c.admissionNumber,
          className: c.className,
        })),
      });
      toast.success(`Parent account created for ${res.data.fullName ?? fullName.trim()}.`);
      onCreated?.();
      router.refresh();
    }
  };

  const handleLinkMatchedStaff = async () => {
    if (!duplicateMatch) return;
    if (selectedChildren.length === 0) {
      router.push(`/portal/admin/parents/${duplicateMatch.parent.id}`);
      onOpenChange(false);
      return;
    }
    setIsLinkingStaff(true);
    const res = await linkStudentsToParentAction(
      duplicateMatch.parent.id,
      selectedChildren.map((c) => ({
        studentId: c.studentId,
        relationship: c.relationship,
      }))
    );
    setIsLinkingStaff(false);
    if (!res.success) {
      setFormError(res.error || "Failed to link children to staff account.");
      toast.error(res.error || "Failed to link children.");
      return;
    }
    toast.success(
      `Linked ${selectedChildren.length} ${
        selectedChildren.length === 1 ? "child" : "children"
      } to staff member ${duplicateMatch.parent.fullName}. They can sign in with their existing staff password.`
    );
    onCreated?.();
    router.refresh();
    onOpenChange(false);
  };

  const childrenSummaryText =
    selectedChildren.length > 0
      ? selectedChildren.map((c) => `${c.fullName} (${c.className})`).join(", ")
      : "No children selected yet";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-card border border-border text-card-foreground rounded-2xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl space-y-5 my-8 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-[#1E3A8A]" />
            <h3 className="font-bold text-base text-foreground">
              {createdCredentials ? "Parent Account Created" : "Create Parent Account"}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="text-muted-foreground hover:text-foreground p-1 rounded-md cursor-pointer"
            aria-label="Close dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {createdCredentials ? (
          <ParentCredentialsCard
            info={createdCredentials}
            onClose={() => onOpenChange(false)}
            closeLabel="Close"
          />
        ) : (
          <form onSubmit={handleRequestCreate} className="space-y-5">
            {formError && (
              <div className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            {duplicateMatch && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-50/70 dark:bg-amber-950/20 p-4 space-y-2.5 text-xs">
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    {duplicateMatch.parent.isStaff ? (
                      <>
                        <p className="font-bold text-amber-900 dark:text-amber-200">
                          This {duplicateMatch.matchedBy} belongs to staff member{" "}
                          {duplicateMatch.parent.fullName} (
                          {duplicateMatch.parent.jobTitle || duplicateMatch.parent.role}). Link them
                          as a parent instead?
                        </p>
                        <p className="text-amber-900/80 dark:text-amber-200/80">
                          No new account or temporary password is needed — they will use their
                          existing staff password and gain the <strong>My Children</strong>{" "}
                          workspace.
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="font-bold text-amber-900 dark:text-amber-200">
                          This parent already exists (matched by {duplicateMatch.matchedBy})
                        </p>
                        <p className="text-amber-900/80 dark:text-amber-200/80">
                          <strong>{duplicateMatch.parent.fullName}</strong> •{" "}
                          <span className="font-mono">
                            {duplicateMatch.parent.phone || "No phone"}
                          </span>
                          {duplicateMatch.parent.displayEmail
                            ? ` • ${duplicateMatch.parent.displayEmail}`
                            : " • No email (phone login)"}
                        </p>
                      </>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {duplicateMatch.parent.isStaff && selectedChildren.length > 0 && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={isLinkingStaff}
                      onClick={() => void handleLinkMatchedStaff()}
                      className="h-8 text-xs font-semibold bg-[#1E3A8A] hover:bg-[#1E3A8A]/90 text-white gap-1.5 cursor-pointer"
                    >
                      {isLinkingStaff && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      <span>
                        Link as Parent ({selectedChildren.length}{" "}
                        {selectedChildren.length === 1 ? "child" : "children"})
                      </span>
                    </Button>
                  )}
                  <Link
                    href={`/portal/admin/parents/${duplicateMatch.parent.id}`}
                    onClick={() => onOpenChange(false)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-semibold text-foreground hover:bg-accent transition-colors"
                  >
                    <span>
                      {duplicateMatch.parent.isStaff
                        ? "Open Staff-Parent Profile"
                        : "Open Existing Parent"}
                    </span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            )}

            {/* Step 1: Parent Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2 space-y-1.5">
                <Label htmlFor="cp-fullname" className="text-xs font-semibold">
                  Parent Full Name *
                </Label>
                <Input
                  id="cp-fullname"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Aisha Bello"
                  className="h-9 text-xs"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cp-phone" className="text-xs font-semibold">
                  Nigerian Phone Number *
                </Label>
                <Input
                  id="cp-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. 08031234567 or +2348031234567"
                  className="h-9 text-xs font-mono"
                  required
                />
                {phoneTouched && (
                  <p
                    className={`text-[11px] flex items-center gap-1 ${
                      normalizedPhone
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-red-600 dark:text-red-400"
                    }`}
                  >
                    {normalizedPhone ? (
                      <>
                        <CheckCircle2 className="h-3 w-3" />
                        <span>Valid format ({normalizedPhone})</span>
                      </>
                    ) : (
                      <span>Invalid Nigerian mobile format</span>
                    )}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cp-email" className="text-xs font-semibold">
                  Email Address <span className="text-muted-foreground font-normal">(Optional)</span>
                </Label>
                <Input
                  id="cp-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Leave blank for phone-only login"
                  className="h-9 text-xs"
                />
              </div>
            </div>

            {/* Step 2: Link Children */}
            <div className="space-y-2.5 border-t border-border pt-4">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold">
                  Link Existing Children ({selectedChildren.length} selected)
                </Label>
                <span className="text-[11px] text-muted-foreground">
                  Search by student name or admission number
                </span>
              </div>

              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  value={studentQuery}
                  onChange={(e) => setStudentQuery(e.target.value)}
                  placeholder="Search students (e.g. Fatima or ALM/2026/...)"
                  className="pl-9 h-9 text-xs"
                />
                {isSearching && (
                  <Loader2 className="absolute right-3 top-2.5 h-4 w-4 animate-spin text-muted-foreground" />
                )}
              </div>

              {/* Selected children with per-child relationship selector */}
              {selectedChildren.length > 0 && (
                <div className="space-y-2 rounded-lg border border-blue-500/30 bg-blue-500/5 p-3">
                  {selectedChildren.map((child) => (
                    <div
                      key={child.studentId}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-card border border-border/70 rounded-lg p-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-foreground">{child.fullName}</span>
                          <span className="font-mono text-[10px] text-muted-foreground">
                            {child.admissionNumber}
                          </span>
                          <Badge variant="outline" className="text-[10px]">
                            {child.className}
                          </Badge>
                        </div>
                        {child.existingParents.length > 0 && (
                          <p className="text-[10.5px] text-amber-700 dark:text-amber-300 mt-0.5">
                            Already linked:{" "}
                            {child.existingParents
                              .map(
                                (p) =>
                                  `${formatRelationshipLabel(p.relationship)} (${p.fullName})`
                              )
                              .join(", ")}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          value={child.relationship}
                          onChange={(e) =>
                            updateChildRelationship(
                              child.studentId,
                              e.target.value as ParentRelationship
                            )
                          }
                          aria-label={`Relationship to ${child.fullName}`}
                          className="h-7 rounded-md border border-input bg-background px-2 text-[11px] font-semibold"
                        >
                          {PARENT_RELATIONSHIPS.map((rel) => (
                            <option key={rel} value={rel}>
                              {formatRelationshipLabel(rel)}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedChildren((prev) =>
                              prev.filter((c) => c.studentId !== child.studentId)
                            )
                          }
                          className="p-1 text-muted-foreground hover:text-red-600 cursor-pointer"
                          aria-label={`Remove ${child.fullName}`}
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Search results picker */}
              <div className="max-h-44 overflow-y-auto rounded-lg border border-border/70 divide-y divide-border/50 bg-background">
                {searchResults.length === 0 ? (
                  <div className="p-4 text-center text-xs text-muted-foreground">
                    {isSearching ? "Searching students..." : "No matching students found in your scope."}
                  </div>
                ) : (
                  searchResults.map((s) => {
                    const isSelected = selectedChildren.some((c) => c.studentId === s.id);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => toggleStudent(s)}
                        className={`w-full text-left px-3 py-2 flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                          isSelected
                            ? "bg-blue-500/10 text-blue-900 dark:text-blue-200"
                            : "hover:bg-accent/50"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold">{s.fullName}</span>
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
                                    `${formatRelationshipLabel(p.relationship)} already linked (${p.fullName})`
                                )
                                .join(" • ")}
                            </span>
                          )}
                        </div>
                        <Badge
                          variant={isSelected ? "default" : "outline"}
                          className={`text-[10px] shrink-0 ${
                            isSelected ? "bg-[#1E3A8A] text-white" : ""
                          }`}
                        >
                          {isSelected ? "Selected" : "+ Add"}
                        </Badge>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onOpenChange(false)}
                className="h-9 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                className="h-9 text-xs font-semibold bg-[#1E3A8A] hover:bg-[#1E3A8A]/90 text-white cursor-pointer"
              >
                Create Parent Account
              </Button>
            </div>
          </form>
        )}

        <ConfirmDialog
          open={isConfirmOpen}
          onOpenChange={setIsConfirmOpen}
          title={`Create parent login for ${fullName.trim() || "this parent"}?`}
          description={`Create a parent login for ${fullName.trim()} (${normalizedPhone ?? phone.trim()})? ${
            selectedChildren.length > 0
              ? `They will be linked to ${selectedChildren.length} ${
                  selectedChildren.length === 1 ? "child" : "children"
                }: ${childrenSummaryText}.`
              : "No children are selected yet; you can link children afterward."
          }`}
          details={[
            { label: "Parent Name", value: fullName.trim() },
            { label: "Phone", value: normalizedPhone ?? phone.trim() },
            {
              label: "Email",
              value: email.trim() ? email.trim().toLowerCase() : "No email (phone login)",
            },
            {
              label: "Linked Children",
              value:
                selectedChildren.length > 0
                  ? `${selectedChildren.length} (${childrenSummaryText})`
                  : "0 (link later)",
            },
          ]}
          confirmLabel="Create Parent Account"
          onConfirm={handleConfirmCreate}
        />
      </div>
    </div>
  );
}
