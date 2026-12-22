"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { updateStudentNameAction, deleteStudentAction } from "@/lib/admin/actions";
import { formatRelationshipLabel } from "@/lib/parents/schema";
import { Check, CheckCircle2, GraduationCap, Link2, Loader2, Pencil, Search, ShieldBan, Trash2, UserCog, Users, X } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import {
    LinkParentToStudentDialog,
    type StudentForParentLink,
} from "@/components/admin/parents/link-parent-dialog";
import {
    LiftRestrictionDialog,
    RestrictStudentDialog,
    type ActiveRestrictionSummary,
    type RestrictionTermOption,
} from "@/components/admin/restrictions/student-restriction-dialogs";
import {
    BulkGraduateDialog,
    StudentStatusDialog,
} from "@/components/admin/students/student-status-dialogs";
import {
    STUDENT_STATUS_META,
    isFinalGraduatingClass,
    type StudentStatus,
} from "@/lib/students/status";

export interface ClassRosterStudent {
    id: string;
    admission_number: string;
    full_name: string;
    enrollment_year: number;
    enrolled_subject_count: number;
    linked_parents?: Array<{
        parentId: string;
        fullName: string;
        relationship: string;
    }>;
    active_restriction?: ActiveRestrictionSummary | null;
    status?: StudentStatus;
    status_reason?: string | null;
}

interface ClassRosterTableProps {
    className: string;
    students: ClassRosterStudent[];
    allowDevStudentDelete?: boolean;
    canManageRestrictions?: boolean;
    canManageStatus?: boolean;
    terms?: RestrictionTermOption[];
}

export function ClassRosterTable({
    className,
    students,
    allowDevStudentDelete = false,
    canManageRestrictions = false,
    canManageStatus = false,
    terms = [],
}: ClassRosterTableProps) {
    const router = useRouter();
    const [search, setSearch] = React.useState("");
    const [statusFilter, setStatusFilter] = React.useState<StudentStatus | "all">("active");
    const [editingId, setEditingId] = React.useState<string | null>(null);
    const [editingName, setEditingName] = React.useState("");
    const [busyId, setBusyId] = React.useState<string | null>(null);
    const [deleteCandidate, setDeleteCandidate] = React.useState<ClassRosterStudent | null>(null);
    const [linkStudent, setLinkStudent] = React.useState<StudentForParentLink | null>(null);
    const [restrictCandidate, setRestrictCandidate] = React.useState<ClassRosterStudent | null>(null);
    const [liftCandidate, setLiftCandidate] = React.useState<ClassRosterStudent | null>(null);
    const [statusCandidate, setStatusCandidate] = React.useState<ClassRosterStudent | null>(null);
    const [isBulkGraduateOpen, setIsBulkGraduateOpen] = React.useState(false);

    const activeStudentsInClass = React.useMemo(
        () => students.filter((s) => (s.status ?? "active") === "active"),
        [students]
    );
    const showBulkGraduate =
        canManageStatus && isFinalGraduatingClass(className) && activeStudentsInClass.length > 0;

    const filtered = React.useMemo(() => {
        const q = search.trim().toLowerCase();
        return students.filter((s) => {
            const st = s.status ?? "active";
            if (statusFilter !== "all" && st !== statusFilter) return false;
            if (!q) return true;
            return (
                s.full_name.toLowerCase().includes(q) ||
                s.admission_number.toLowerCase().includes(q)
            );
        });
    }, [students, search, statusFilter]);

    const startEdit = (student: ClassRosterStudent) => {
        setEditingId(student.id);
        setEditingName(student.full_name);
    };

    const cancelEdit = () => {
        setEditingId(null);
        setEditingName("");
    };

    const saveEdit = async (studentId: string) => {
        const trimmed = editingName.trim();
        if (trimmed.length < 2) {
            toast.error("Student name must be at least 2 characters.", { duration: 8000 });
            return;
        }

        setBusyId(studentId);
        try {
            const res = await updateStudentNameAction({ studentId, fullName: trimmed });
            if (res.error) {
                toast.error(res.error, { duration: 8000 });
            } else {
                toast.success(`Updated student name to "${trimmed}".`);
                setEditingId(null);
                setEditingName("");
                router.refresh();
            }
        } finally {
            setBusyId(null);
        }
    };

    const handleConfirmDelete = async () => {
        if (!deleteCandidate) return;
        const res = await deleteStudentAction({ studentId: deleteCandidate.id });
        if (res.error) {
            return { error: res.error };
        }
        toast.success(`Deleted ${deleteCandidate.full_name} (${deleteCandidate.admission_number}).`);
        setDeleteCandidate(null);
        router.refresh();
    };

    return (
        <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                    <div className="relative w-full sm:w-72">
                        <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Search by student name or admission no..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="pl-9 h-9 text-xs"
                        />
                    </div>
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value as StudentStatus | "all")}
                        aria-label="Filter by student status"
                        className="h-9 rounded-md border border-input bg-background px-2.5 text-xs font-medium"
                    >
                        <option value="active">Active Only</option>
                        <option value="withdrawn">Withdrawn</option>
                        <option value="transferred">Transferred</option>
                        <option value="graduated">Graduated</option>
                        <option value="all">All Statuses</option>
                    </select>
                    {showBulkGraduate && (
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setIsBulkGraduateOpen(true)}
                            className="h-9 text-xs font-semibold text-indigo-700 border-indigo-300 hover:bg-indigo-50 cursor-pointer gap-1.5"
                        >
                            <GraduationCap className="h-3.5 w-3.5" />
                            <span>Mark as Graduated</span>
                        </Button>
                    )}
                </div>
                <span className="text-xs text-muted-foreground shrink-0">
                    Showing {filtered.length} of {students.length} student{students.length === 1 ? "" : "s"}
                </span>
            </div>

            {students.length === 0 ? (
                <div className="p-10 text-center rounded-xl border border-dashed border-border bg-card/50">
                    <Users className="h-8 w-8 text-muted-foreground/40 mx-auto mb-2" />
                    <p className="text-xs text-muted-foreground">
                        No students are currently enrolled in {className}.
                    </p>
                </div>
            ) : filtered.length === 0 ? (
                <div className="p-8 text-center rounded-xl border border-dashed border-border bg-card/50">
                    <p className="text-xs text-muted-foreground">
                        No students match &ldquo;{search}&rdquo;.
                    </p>
                </div>
            ) : (
                <div className="overflow-x-auto rounded-xl border border-border/70 bg-card shadow-xs">
                    <table className="w-full text-xs text-left border-collapse">
                        <thead>
                            <tr className="border-b border-border/70 bg-muted/40">
                                <th className="py-2.5 px-3 font-semibold text-muted-foreground w-12 text-center">#</th>
                                <th className="py-2.5 px-3 font-semibold text-muted-foreground w-40">Admission No</th>
                                <th className="py-2.5 px-3 font-semibold text-muted-foreground">Student Name</th>
                                <th className="py-2.5 px-3 font-semibold text-muted-foreground">Parents</th>
                                <th className="py-2.5 px-3 font-semibold text-muted-foreground text-center w-24">Year</th>
                                <th className="py-2.5 px-3 font-semibold text-muted-foreground text-center w-32">Active Subjects</th>
                                <th className="py-2.5 px-3 font-semibold text-muted-foreground text-right w-48">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border/50">
                            {filtered.map((student, idx) => {
                                const isEditing = editingId === student.id;
                                const isBusy = busyId === student.id;

                                return (
                                    <tr key={student.id} className="hover:bg-muted/20 transition-colors">
                                        <td className="py-2.5 px-3 text-center text-muted-foreground font-medium">
                                            {idx + 1}
                                        </td>
                                        <td className="py-2.5 px-3 font-mono font-semibold text-blue-700 dark:text-blue-300">
                                            {student.admission_number}
                                        </td>
                                        <td className="py-2.5 px-3 font-semibold text-foreground">
                                            {isEditing ? (
                                                <div className="flex items-center gap-1.5">
                                                    <Input
                                                        value={editingName}
                                                        onChange={(e) => setEditingName(e.target.value)}
                                                        onKeyDown={(e) => {
                                                            if (e.key === "Enter") {
                                                                e.preventDefault();
                                                                void saveEdit(student.id);
                                                            } else if (e.key === "Escape") {
                                                                cancelEdit();
                                                            }
                                                        }}
                                                        disabled={isBusy}
                                                        className="h-7 text-xs max-w-xs"
                                                        aria-label={`Edit name for ${student.full_name}`}
                                                        autoFocus
                                                    />
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="ghost"
                                                        disabled={isBusy}
                                                        onClick={() => void saveEdit(student.id)}
                                                        className="h-7 w-7 p-0 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                                                        aria-label="Save student name"
                                                    >
                                                        {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="ghost"
                                                        disabled={isBusy}
                                                        onClick={cancelEdit}
                                                        className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground cursor-pointer"
                                                        aria-label="Cancel editing student name"
                                                    >
                                                        <X className="h-3.5 w-3.5" />
                                                    </Button>
                                                </div>
                                            ) : (
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <Link
                                                        href={`/portal/students/${student.id}`}
                                                        className="hover:text-blue-600 hover:underline transition-colors"
                                                    >
                                                        {student.full_name}
                                                    </Link>
                                                    {(student.status ?? "active") !== "active" && (
                                                        <Badge
                                                            variant="outline"
                                                            className={`text-[10px] font-bold ${STUDENT_STATUS_META[student.status ?? "active"].badgeClass}`}
                                                            title={student.status_reason ?? undefined}
                                                        >
                                                            {STUDENT_STATUS_META[student.status ?? "active"].label}
                                                        </Badge>
                                                    )}
                                                    {student.active_restriction && (
                                                        <Badge
                                                            variant="outline"
                                                            className="text-[10px] font-bold bg-red-500/10 text-red-700 dark:text-red-300 border-red-500/30"
                                                            title={student.active_restriction.reason}
                                                        >
                                                            <ShieldBan className="h-2.5 w-2.5 mr-1" />
                                                            Results Restricted
                                                        </Badge>
                                                    )}
                                                </div>
                                            )}
                                        </td>
                                        <td className="py-2.5 px-3">
                                            {(student.linked_parents ?? []).length === 0 ? (
                                                <Badge
                                                    variant="outline"
                                                    className="text-[10px] font-semibold bg-amber-500/10 text-amber-800 border-amber-500/30"
                                                >
                                                    No parent linked
                                                </Badge>
                                            ) : (
                                                <div className="flex flex-wrap gap-1">
                                                    {(student.linked_parents ?? []).map((p) => (
                                                        <Link key={p.parentId} href={`/portal/admin/parents/${p.parentId}`}>
                                                            <Badge
                                                                variant="secondary"
                                                                className="text-[10px] hover:bg-blue-500/15 transition-colors"
                                                            >
                                                                {p.fullName} ({formatRelationshipLabel(p.relationship)})
                                                            </Badge>
                                                        </Link>
                                                    ))}
                                                </div>
                                            )}
                                        </td>
                                        <td className="py-2.5 px-3 text-center text-muted-foreground">
                                            {student.enrollment_year}
                                        </td>
                                        <td className="py-2.5 px-3 text-center">
                                            <Badge variant="secondary" className="text-[10px] font-semibold">
                                                {student.enrolled_subject_count} subjects
                                            </Badge>
                                        </td>
                                        <td className="py-2.5 px-3 text-right">
                                            {!isEditing && (
                                                <div className="inline-flex items-center gap-1">
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="ghost"
                                                        disabled={isBusy}
                                                        onClick={() =>
                                                            setLinkStudent({
                                                                id: student.id,
                                                                fullName: student.full_name,
                                                                admissionNumber: student.admission_number,
                                                                className,
                                                                existingParents: student.linked_parents ?? [],
                                                            })
                                                        }
                                                        className="h-7 px-2 text-[11px] text-[#1E3A8A] hover:bg-blue-50 cursor-pointer"
                                                        aria-label={`Link parent for ${student.full_name}`}
                                                    >
                                                        <Link2 className="h-3 w-3 mr-1" />
                                                        Link parent
                                                    </Button>
                                                    {canManageRestrictions && (
                                                        student.active_restriction ? (
                                                            <Button
                                                                type="button"
                                                                size="sm"
                                                                variant="ghost"
                                                                disabled={isBusy}
                                                                onClick={() => setLiftCandidate(student)}
                                                                className="h-7 px-2 text-[11px] text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                                                                aria-label={`Lift restriction for ${student.full_name}`}
                                                            >
                                                                <CheckCircle2 className="h-3 w-3 mr-1" />
                                                                Lift restriction
                                                            </Button>
                                                        ) : (
                                                            <Button
                                                                type="button"
                                                                size="sm"
                                                                variant="ghost"
                                                                disabled={isBusy}
                                                                onClick={() => setRestrictCandidate(student)}
                                                                className="h-7 px-2 text-[11px] text-red-600 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                                                                aria-label={`Restrict result access for ${student.full_name}`}
                                                            >
                                                                <ShieldBan className="h-3 w-3 mr-1" />
                                                                Restrict
                                                            </Button>
                                                        )
                                                    )}
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="ghost"
                                                        disabled={isBusy}
                                                        onClick={() => setStatusCandidate(student)}
                                                        className="h-7 px-2 text-[11px] text-muted-foreground hover:text-indigo-700 cursor-pointer"
                                                        aria-label={`Manage status for ${student.full_name}`}
                                                    >
                                                        <UserCog className="h-3 w-3 mr-1" />
                                                        Status
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="ghost"
                                                        disabled={isBusy}
                                                        onClick={() => startEdit(student)}
                                                        className="h-7 px-2 text-[11px] text-muted-foreground hover:text-blue-600 cursor-pointer"
                                                        aria-label={`Edit ${student.full_name}`}
                                                    >
                                                        <Pencil className="h-3 w-3 mr-1" />
                                                        Edit
                                                    </Button>
                                                    {allowDevStudentDelete && (
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="ghost"
                                                            disabled={isBusy}
                                                            onClick={() => setDeleteCandidate(student)}
                                                            className="h-7 px-2 text-[11px] text-red-600 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                                                            aria-label={`Delete ${student.full_name}`}
                                                        >
                                                            {isBusy ? (
                                                                <Loader2 className="h-3 w-3 animate-spin" />
                                                            ) : (
                                                                <>
                                                                    <Trash2 className="h-3 w-3 mr-1" />
                                                                    Delete
                                                                </>
                                                            )}
                                                        </Button>
                                                    )}
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}

            {allowDevStudentDelete && (
                <ConfirmDialog
                    open={Boolean(deleteCandidate)}
                    onOpenChange={(open) => {
                        if (!open) setDeleteCandidate(null);
                    }}
                    title={
                        deleteCandidate
                            ? `Permanently delete ${deleteCandidate.full_name}?`
                            : "Permanently delete student?"
                    }
                    description="This permanently deletes the student and all associated enrollments, attendance, scores, and remarks. This action cannot be undone."
                    details={
                        deleteCandidate
                            ? [
                                { label: "Student", value: deleteCandidate.full_name },
                                { label: "Admission No.", value: deleteCandidate.admission_number },
                                { label: "Class", value: className },
                            ]
                            : undefined
                    }
                    confirmLabel="Permanently Delete"
                    variant="destructive"
                    requireTypedText={deleteCandidate?.admission_number}
                    onConfirm={handleConfirmDelete}
                />
            )}

            <LinkParentToStudentDialog
                student={linkStudent}
                onClose={() => setLinkStudent(null)}
            />

            {canManageRestrictions && (
                <>
                    <RestrictStudentDialog
                        open={Boolean(restrictCandidate)}
                        students={
                            restrictCandidate
                                ? [
                                    {
                                        id: restrictCandidate.id,
                                        fullName: restrictCandidate.full_name,
                                        admissionNumber: restrictCandidate.admission_number,
                                        className,
                                    },
                                ]
                                : []
                        }
                        terms={terms}
                        onClose={() => setRestrictCandidate(null)}
                    />
                    <LiftRestrictionDialog
                        restriction={
                            liftCandidate?.active_restriction
                                ? {
                                    id: liftCandidate.active_restriction.id,
                                    studentName: liftCandidate.full_name,
                                    admissionNumber: liftCandidate.admission_number,
                                    termLabel: liftCandidate.active_restriction.termLabel,
                                    reason: liftCandidate.active_restriction.reason,
                                }
                                : null
                        }
                        onClose={() => setLiftCandidate(null)}
                    />
                </>
            )}

            <StudentStatusDialog
                student={
                    statusCandidate
                        ? {
                            id: statusCandidate.id,
                            fullName: statusCandidate.full_name,
                            admissionNumber: statusCandidate.admission_number,
                            className,
                            status: statusCandidate.status ?? "active",
                            statusReason: statusCandidate.status_reason,
                        }
                        : null
                }
                canManageStatus={canManageStatus}
                onClose={() => setStatusCandidate(null)}
            />

            {showBulkGraduate && (
                <BulkGraduateDialog
                    open={isBulkGraduateOpen}
                    className={className}
                    activeStudents={activeStudentsInClass.map((s) => ({
                        id: s.id,
                        fullName: s.full_name,
                        admissionNumber: s.admission_number,
                    }))}
                    onClose={() => setIsBulkGraduateOpen(false)}
                />
            )}
        </div>
    );
}
