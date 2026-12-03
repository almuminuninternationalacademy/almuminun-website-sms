"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  linkStudentsToParentAction,
  searchParentsForLinkingAction,
  type ParentSearchOption,
} from "@/lib/parents/links";
import {
  PARENT_RELATIONSHIPS,
  formatRelationshipLabel,
  type ParentRelationship,
} from "@/lib/parents/schema";
import { CreateParentDialog } from "@/components/admin/parents/create-parent-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Link2, Loader2, Search, UserPlus, X } from "lucide-react";

export interface StudentForParentLink {
  id: string;
  fullName: string;
  admissionNumber: string;
  className: string;
  existingParents: Array<{
    parentId: string;
    fullName: string;
    relationship: string;
  }>;
}

interface LinkParentToStudentDialogProps {
  student: StudentForParentLink | null;
  onClose: () => void;
}

export function LinkParentToStudentDialog({
  student,
  onClose,
}: LinkParentToStudentDialogProps) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [parents, setParents] = React.useState<ParentSearchOption[]>([]);
  const [isSearching, setIsSearching] = React.useState(false);
  const [relationship, setRelationship] = React.useState<ParentRelationship>("parent");
  const [linkingParentId, setLinkingParentId] = React.useState<string | null>(null);
  const [isCreateNewOpen, setIsCreateNewOpen] = React.useState(false);

  React.useEffect(() => {
    if (!student || isCreateNewOpen) return;
    let active = true;
    const timer = setTimeout(async () => {
      setIsSearching(true);
      const res = await searchParentsForLinkingAction(query);
      if (active) {
        setIsSearching(false);
        if (res.success && res.data) {
          setParents(res.data);
        }
      }
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [student, query, isCreateNewOpen]);

  if (!student) return null;

  const existingParentIds = new Set(student.existingParents.map((p) => p.parentId));

  const handleLinkExisting = async (parent: ParentSearchOption) => {
    setLinkingParentId(parent.id);
    const res = await linkStudentsToParentAction(parent.id, [
      { studentId: student.id, relationship },
    ]);
    setLinkingParentId(null);

    if (!res.success) {
      toast.error(res.error || "Failed to link parent.");
      return;
    }

    toast.success(
      `Linked ${parent.fullName} (${formatRelationshipLabel(relationship)}) to ${student.fullName}.`
    );
    router.refresh();
    onClose();
  };

  if (isCreateNewOpen) {
    return (
      <CreateParentDialog
        open={true}
        onOpenChange={(open) => {
          if (!open) {
            setIsCreateNewOpen(false);
            onClose();
          }
        }}
        preselectedStudents={[
          {
            studentId: student.id,
            fullName: student.fullName,
            admissionNumber: student.admissionNumber,
            className: student.className,
            relationship,
            existingParents: student.existingParents,
          },
        ]}
        onCreated={() => router.refresh()}
      />
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="bg-card border border-border text-card-foreground rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <Link2 className="h-5 w-5 text-[#1E3A8A]" />
            <div>
              <h3 className="font-bold text-sm text-foreground">
                Link Parent to {student.fullName}
              </h3>
              <p className="text-[11px] text-muted-foreground font-mono">
                {student.admissionNumber} • {student.className}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground p-1 rounded-md cursor-pointer"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {student.existingParents.length > 0 && (
          <div className="rounded-lg bg-muted/40 border border-border/60 p-2.5 text-xs">
            <span className="text-[10px] uppercase font-bold text-muted-foreground block mb-1">
              Already Linked
            </span>
            <div className="flex flex-wrap gap-1.5">
              {student.existingParents.map((p) => (
                <Badge key={p.parentId} variant="secondary" className="text-[11px]">
                  {p.fullName} ({formatRelationshipLabel(p.relationship)})
                </Badge>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search existing parent by name or phone..."
              className="pl-9 h-9 text-xs"
            />
            {isSearching && (
              <Loader2 className="absolute right-3 top-2.5 h-4 w-4 animate-spin text-muted-foreground" />
            )}
          </div>
          <select
            value={relationship}
            onChange={(e) => setRelationship(e.target.value as ParentRelationship)}
            aria-label="Relationship"
            className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs font-semibold"
          >
            {PARENT_RELATIONSHIPS.map((rel) => (
              <option key={rel} value={rel}>
                As {formatRelationshipLabel(rel)}
              </option>
            ))}
          </select>
        </div>

        <div className="max-h-52 overflow-y-auto rounded-lg border border-border/70 divide-y divide-border/50">
          {parents.length === 0 ? (
            <div className="p-4 text-center text-xs text-muted-foreground">
              {isSearching ? "Searching parents..." : "No matching existing parents found."}
            </div>
          ) : (
            parents.map((p) => {
              const alreadyLinked = existingParentIds.has(p.id);
              const isLinking = linkingParentId === p.id;
              return (
                <div
                  key={p.id}
                  className="px-3 py-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground truncate">{p.fullName}</p>
                    <p className="text-[11px] text-muted-foreground font-mono">
                      {p.phone ?? "No phone"} • {p.linkedCount} linked
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant={alreadyLinked ? "secondary" : "outline"}
                    disabled={alreadyLinked || isLinking}
                    onClick={() => void handleLinkExisting(p)}
                    className="h-7 text-[11px] font-semibold shrink-0 cursor-pointer"
                  >
                    {isLinking ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : alreadyLinked ? (
                      "Linked"
                    ) : (
                      "Link"
                    )}
                  </Button>
                </div>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-border">
          <Button
            type="button"
            size="sm"
            onClick={() => setIsCreateNewOpen(true)}
            className="h-8 text-xs font-semibold gap-1.5 bg-[#1E3A8A] hover:bg-[#1E3A8A]/90 text-white cursor-pointer"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Create New Parent</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            className="h-8 text-xs font-semibold cursor-pointer"
          >
            Cancel
          </Button>
        </div>
      </div>
    </div>
  );
}
