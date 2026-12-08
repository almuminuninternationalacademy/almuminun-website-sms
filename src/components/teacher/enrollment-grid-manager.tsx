"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ListChecks, Info, Loader2, Check } from "lucide-react";
import { toggleStudentEnrollmentAction } from "@/lib/teacher/actions";

export interface GridSubject {
    id: string; // section_subject_id
    code: string;
    name: string;
    teacherName?: string;
}

export interface StudentEnrollmentRow {
    student_id: string;
    admission_number: string;
    full_name: string;
    enrolled_subject_ids: string[]; // array of section_subject_ids that are active
}

interface EnrollmentGridManagerProps {
    classId: string;
    className: string;
    academicSection: string;
    termId: string;
    termName: string;
    sessionLabel: string;
    subjects: GridSubject[];
    students: StudentEnrollmentRow[];
}

export function EnrollmentGridManager({
    classId,
    className,
    academicSection,
    termId,
    termName,
    sessionLabel,
    subjects,
    students,
}: EnrollmentGridManagerProps) {
    const router = useRouter();

    // Local state map: student_id -> Set of enrolled section_subject_ids
    const [enrollmentMap, setEnrollmentMap] = React.useState<Record<string, Set<string>>>(() => {
        const map: Record<string, Set<string>> = {};
        students.forEach((s) => {
            map[s.student_id] = new Set(s.enrolled_subject_ids);
        });
        return map;
    });

    const [togglingKey, setTogglingKey] = React.useState<string | null>(null);

    const handleToggle = async (studentId: string, sectionSubjectId: string) => {
        const key = `${studentId}-${sectionSubjectId}`;
        setTogglingKey(key);

        const currentSet = enrollmentMap[studentId] || new Set();
        const currentlyActive = currentSet.has(sectionSubjectId);
        const nextActive = !currentlyActive;

        // Optimistic state update
        setEnrollmentMap((prev) => {
            const updated = new Set(prev[studentId] || []);
            if (nextActive) updated.add(sectionSubjectId);
            else updated.delete(sectionSubjectId);
            return { ...prev, [studentId]: updated };
        });

        const res = await toggleStudentEnrollmentAction({
            studentId,
            sectionSubjectId,
            classId,
            termId,
            isActive: nextActive,
        });

        setTogglingKey(null);
        if (!res.success) {
            // Revert on failure
            setEnrollmentMap((prev) => {
                const reverted = new Set(prev[studentId] || []);
                if (currentlyActive) reverted.add(sectionSubjectId);
                else reverted.delete(sectionSubjectId);
                return { ...prev, [studentId]: reverted };
            });
            toast.error(res.error ?? "Failed to update enrollment.", { duration: 8000 });
        } else {
            const studentName =
                students.find((s) => s.student_id === studentId)?.full_name ?? "Student";
            const subjectCode =
                subjects.find((sub) => sub.id === sectionSubjectId)?.code ?? "subject";
            toast.success(
                nextActive
                    ? `Re-enrolled ${studentName} in ${subjectCode}.`
                    : `Dropped ${subjectCode} for ${studentName}.`
            );
            router.refresh();
        }
    };

    return (
        <div className="space-y-6">
            <Card className="border-border/70 shadow-xs">
                <CardHeader className="pb-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                            <div className="flex items-center gap-2">
                                <CardTitle className="text-lg font-bold flex items-center gap-1.5">
                                    <ListChecks className="h-5 w-5 text-blue-600" />
                                    <span>{className} — Subject Enrollment Matrix</span>
                                </CardTitle>
                                <Badge variant="outline" className="text-[10px] font-bold uppercase tracking-wider text-blue-600 border-blue-500/20 bg-blue-500/5">
                                    {academicSection}
                                </Badge>
                            </div>
                            <CardDescription className="text-xs mt-1">
                                {sessionLabel} • {termName.toUpperCase()} TERM • Manage subject offerings per student
                            </CardDescription>
                        </div>
                    </div>
                </CardHeader>

                <CardContent className="pt-0 space-y-4">
                    {/* Business rule info note */}
                    <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/20 text-xs text-blue-900 dark:text-blue-200 flex items-start gap-2.5">
                        <Info className="h-4 w-4 shrink-0 mt-0.5 text-blue-600" />
                        <div>
                            <p className="font-semibold">Teacher-Assigned Subject Enrollment Rule</p>
                            <p className="text-[11px] text-blue-800/80 dark:text-blue-300/80 mt-0.5">
                                Students are automatically enrolled only in subjects with an assigned Subject Teacher for this class. Uncheck a subject only to drop it for an individual student (e.g., Arabic/French elective exemption). Each student&apos;s obtainable total score is dynamically computed from <code>(enrolled_count × 100)</code> and ranking is computed by percentage.
                            </p>
                        </div>
                    </div>

                    {students.length === 0 || subjects.length === 0 ? (
                        <div className="p-8 text-center text-xs text-muted-foreground">
                            {students.length === 0
                                ? "No students are currently admitted to this class."
                                : "No subjects have been assigned a Subject Teacher for this class in the active term yet."}
                        </div>
                    ) : (
                        <div className="overflow-x-auto rounded-lg border border-border/70">
                            <table className="w-full text-xs text-left border-collapse">
                                <thead>
                                    <tr className="border-b border-border/70 bg-muted/30">
                                        <th className="py-2.5 px-3 font-semibold text-muted-foreground w-10 text-center sticky left-0 bg-muted/90 z-10">
                                            #
                                        </th>
                                        <th className="py-2.5 px-3 font-semibold text-muted-foreground w-44 sticky left-10 bg-muted/90 z-10">
                                            Student
                                        </th>
                                        <th className="py-2.5 px-2 font-semibold text-muted-foreground text-center w-16">
                                            Enrolled
                                        </th>
                                        {subjects.map((sub) => (
                                            <th
                                                key={sub.id}
                                                className="py-2.5 px-2 font-semibold text-muted-foreground text-center min-w-[70px]"
                                                title={
                                                    sub.teacherName
                                                        ? `${sub.name} — Teacher: ${sub.teacherName}`
                                                        : sub.name
                                                }
                                            >
                                                <div className="text-[11px] font-mono font-bold text-foreground">
                                                    {sub.code.split("-")[1] || sub.code}
                                                </div>
                                                <div className="text-[9px] text-muted-foreground font-normal truncate max-w-[65px]">
                                                    {sub.name}
                                                </div>
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/50">
                                    {students.map((student, idx) => {
                                        const studentSet = enrollmentMap[student.student_id] || new Set();
                                        const enrolledCount = studentSet.size;

                                        return (
                                            <tr key={student.student_id} className="hover:bg-muted/20 transition-colors">
                                                <td className="py-2 px-3 text-center text-muted-foreground font-medium sticky left-0 bg-card z-10">
                                                    {idx + 1}
                                                </td>
                                                <td className="py-2 px-3 sticky left-10 bg-card z-10">
                                                    <div className="font-semibold text-foreground line-clamp-1">{student.full_name}</div>
                                                    <div className="text-[10px] font-mono text-muted-foreground">{student.admission_number}</div>
                                                </td>
                                                <td className="py-2 px-2 text-center">
                                                    <Badge
                                                        variant="outline"
                                                        className={`text-[10px] font-bold ${enrolledCount === subjects.length
                                                            ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                                                            : "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30"
                                                            }`}
                                                    >
                                                        {enrolledCount}/{subjects.length}
                                                    </Badge>
                                                </td>
                                                {subjects.map((sub) => {
                                                    const isEnrolled = studentSet.has(sub.id);
                                                    const isToggling = togglingKey === `${student.student_id}-${sub.id}`;

                                                    return (
                                                        <td key={sub.id} className="py-2 px-2 text-center">
                                                            <button
                                                                type="button"
                                                                disabled={isToggling}
                                                                onClick={() => handleToggle(student.student_id, sub.id)}
                                                                className={`w-6 h-6 rounded-md flex items-center justify-center mx-auto transition-all cursor-pointer ${isEnrolled
                                                                    ? "bg-blue-600 text-white shadow-xs hover:bg-blue-700"
                                                                    : "bg-muted hover:bg-muted/80 text-muted-foreground/30 border border-border"
                                                                    }`}
                                                            >
                                                                {isToggling ? (
                                                                    <Loader2 className="h-3 w-3 animate-spin" />
                                                                ) : isEnrolled ? (
                                                                    <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                                                                ) : null}
                                                            </button>
                                                        </td>
                                                    );
                                                })}
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
