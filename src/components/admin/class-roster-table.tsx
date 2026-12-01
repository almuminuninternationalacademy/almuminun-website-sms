"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { updateStudentNameAction, deleteStudentAction } from "@/lib/admin/actions";
import { Check, Loader2, Pencil, Search, Trash2, Users, X } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";

export interface ClassRosterStudent {
    id: string;
    admission_number: string;
    full_name: string;
    enrollment_year: number;
    enrolled_subject_count: number;
}

interface ClassRosterTableProps {
    className: string;
    students: ClassRosterStudent[];
}

export function ClassRosterTable({ className, students }: ClassRosterTableProps) {
    const router = useRouter();
    const [search, setSearch] = React.useState("");
    const [editingId, setEditingId] = React.useState<string | null>(null);
    const [editingName, setEditingName] = React.useState("");
    const [busyId, setBusyId] = React.useState<string | null>(null);
    const [deleteCandidate, setDeleteCandidate] = React.useState<ClassRosterStudent | null>(null);
    const [feedback, setFeedback] = React.useState<{ type: "success" | "error"; text: string } | null>(null);

    const filtered = React.useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return students;
        return students.filter(
            (s) =>
                s.full_name.toLowerCase().includes(q) ||
                s.admission_number.toLowerCase().includes(q)
        );
    }, [students, search]);

    const startEdit = (student: ClassRosterStudent) => {
        setFeedback(null);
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
            setFeedback({ type: "error", text: "Student name must be at least 2 characters." });
            return;
        }

        setBusyId(studentId);
        setFeedback(null);
        try {
            const res = await updateStudentNameAction({ studentId, fullName: trimmed });
            if (res.error) {
                setFeedback({ type: "error", text: res.error });
                toast.error(res.error);
            } else {
                const msg = `Updated student name to "${trimmed}".`;
                setFeedback({ type: "success", text: msg });
                toast.success(msg);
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
        setFeedback(null);
        const res = await deleteStudentAction({ studentId: deleteCandidate.id });
        if (res.error) {
            return { error: res.error };
        }
        const msg = `Deleted ${deleteCandidate.full_name} (${deleteCandidate.admission_number}).`;
        setFeedback({ type: "success", text: msg });
        toast.success(msg);
        setDeleteCandidate(null);
        router.refresh();
    };

    return (
        <div className="space-y-4">
            {feedback && (
                <div
                    className={`p-3 rounded-lg border text-xs font-medium ${feedback.type === "success"
                        ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                        : "bg-red-500/10 border-red-500/20 text-red-600 dark:text-red-400"
                        }`}
                >
                    {feedback.text}
                </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative w-full sm:w-80">
                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                        placeholder="Search by student name or admission no..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="pl-9 h-9 text-xs"
                    />
                </div>
                <span className="text-xs text-muted-foreground">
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
                                <th className="py-2.5 px-3 font-semibold text-muted-foreground text-center w-24">Year</th>
                                <th className="py-2.5 px-3 font-semibold text-muted-foreground text-center w-32">Active Subjects</th>
                                <th className="py-2.5 px-3 font-semibold text-muted-foreground text-right w-36">Actions</th>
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
                                                student.full_name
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
                                                        onClick={() => startEdit(student)}
                                                        className="h-7 px-2 text-[11px] text-muted-foreground hover:text-blue-600 cursor-pointer"
                                                        aria-label={`Edit ${student.full_name}`}
                                                    >
                                                        <Pencil className="h-3 w-3 mr-1" />
                                                        Edit
                                                    </Button>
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
        </div>
    );
}
