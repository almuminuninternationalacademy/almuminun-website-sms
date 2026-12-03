"use client";

import * as React from "react";
import Link from "next/link";
import { PARENT_NO_EMAIL_LABEL } from "@/lib/parents/schema";
import { CreateParentDialog } from "@/components/admin/parents/create-parent-dialog";
import { BulkParentImportDialog } from "@/components/admin/parents/bulk-parent-import-dialog";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  ChevronRight,
  FileSpreadsheet,
  Search,
  UserPlus,
  Users,
} from "lucide-react";

export interface ParentDirectoryItem {
  id: string;
  fullName: string;
  phone: string | null;
  displayEmail: string | null;
  isStaff?: boolean;
  jobTitle?: string | null;
  status: "awaiting_first_login" | "active" | "disabled";
  lastSignInAt: string | null;
  createdAt: string;
  children: Array<{
    studentId: string;
    fullName: string;
    admissionNumber: string;
    className: string;
    relationship: string;
  }>;
}

function formatDate(iso: string | null): string {
  if (!iso) return "Never";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-NG", { year: "numeric", month: "short", day: "numeric" });
}

export function ParentsManager({ parents }: { parents: ParentDirectoryItem[] }) {
  const [search, setSearch] = React.useState("");
  const [onlyUnlinked, setOnlyUnlinked] = React.useState(false);
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [isBulkOpen, setIsBulkOpen] = React.useState(false);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return parents.filter((p) => {
      if (onlyUnlinked && p.children.length > 0) return false;
      if (!q) return true;
      const matchesParent =
        p.fullName.toLowerCase().includes(q) ||
        (p.phone ?? "").toLowerCase().includes(q) ||
        (p.displayEmail ?? "").toLowerCase().includes(q);
      const matchesChild = p.children.some(
        (c) =>
          c.fullName.toLowerCase().includes(q) ||
          c.admissionNumber.toLowerCase().includes(q)
      );
      return matchesParent || matchesChild;
    });
  }, [parents, search, onlyUnlinked]);

  const unlinkedCount = React.useMemo(
    () => parents.filter((p) => p.children.length === 0).length,
    [parents]
  );

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-card border border-border/70 p-4 rounded-xl shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search parent name, phone, email, child name or admission no..."
              className="pl-9 h-9 text-xs"
            />
          </div>

          <button
            type="button"
            onClick={() => setOnlyUnlinked((v) => !v)}
            className={`h-9 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer shrink-0 ${onlyUnlinked
              ? "bg-amber-500/15 border-amber-500/40 text-amber-800 dark:text-amber-300"
              : "bg-background border-border text-muted-foreground hover:text-foreground"
              }`}
          >
            No linked children ({unlinkedCount})
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsBulkOpen(true)}
            className="h-9 text-xs font-semibold gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#0284C7]" />
            <span>Bulk Import CSV</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => setIsCreateOpen(true)}
            className="h-9 text-xs font-semibold gap-1.5 bg-[#1E3A8A] hover:bg-[#1E3A8A]/90 text-white cursor-pointer"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Create Parent</span>
          </Button>
        </div>
      </div>

      {/* Table */}
      <Card className="border-border/70 shadow-xs overflow-hidden">
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Users className="h-8 w-8 text-muted-foreground/50 mx-auto" />
              <p className="text-sm font-semibold text-foreground">No parent accounts found</p>
              <p className="text-xs text-muted-foreground">
                {parents.length === 0
                  ? "Create your first parent account or import parents via CSV."
                  : "Try adjusting your search or filter criteria."}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-muted/50 text-[11px] uppercase tracking-wider text-muted-foreground border-b border-border/70">
                  <tr>
                    <th className="px-4 py-3 text-left font-bold">Parent Name</th>
                    <th className="px-4 py-3 text-left font-bold">Phone</th>
                    <th className="px-4 py-3 text-left font-bold">Email</th>
                    <th className="px-4 py-3 text-left font-bold">Linked Children</th>
                    <th className="px-4 py-3 text-left font-bold">Status</th>
                    <th className="px-4 py-3 text-left font-bold">Last Sign-In</th>
                    <th className="px-4 py-3 text-right font-bold">Manage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {filtered.map((p) => (
                    <tr key={p.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 font-semibold text-foreground">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <Link
                            href={`/portal/admin/parents/${p.id}`}
                            className="hover:text-blue-600 hover:underline"
                          >
                            {p.fullName}
                          </Link>
                          {p.isStaff && (
                            <Badge
                              variant="outline"
                              className="text-[10px] font-semibold bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/30"
                            >
                              Staff{p.jobTitle ? ` • ${p.jobTitle}` : ""}
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-foreground">
                        {p.phone ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {p.displayEmail ?? (
                          <span className="italic">{PARENT_NO_EMAIL_LABEL}</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {p.children.length === 0 ? (
                          <Badge
                            variant="outline"
                            className="text-[10px] bg-amber-500/10 text-amber-800 border-amber-500/30"
                          >
                            0 linked
                          </Badge>
                        ) : (
                          <div className="space-y-0.5">
                            <span className="font-semibold text-foreground">
                              {p.children.length}{" "}
                              {p.children.length === 1 ? "child" : "children"}
                            </span>
                            <p className="text-[11px] text-muted-foreground truncate max-w-xs">
                              {p.children.map((c) => c.fullName).join(", ")}
                            </p>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {p.status === "disabled" ? (
                          <Badge className="bg-red-500/15 text-red-700 dark:text-red-300 text-[10px]">
                            Disabled
                          </Badge>
                        ) : p.status === "awaiting_first_login" ? (
                          <Badge className="bg-amber-500/15 text-amber-800 dark:text-amber-300 text-[10px]">
                            Awaiting first login
                          </Badge>
                        ) : (
                          <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px]">
                            Active
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {formatDate(p.lastSignInAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/portal/admin/parents/${p.id}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                        >
                          <span>View</span>
                          <ChevronRight className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <CreateParentDialog open={isCreateOpen} onOpenChange={setIsCreateOpen} />
      <BulkParentImportDialog open={isBulkOpen} onOpenChange={setIsBulkOpen} />
    </div>
  );
}
