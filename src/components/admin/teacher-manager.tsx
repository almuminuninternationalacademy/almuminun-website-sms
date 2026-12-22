"use client";

import * as React from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  teacherProvisionSchema,
  promoteTeacherToAdminSchema,
  formMasterAssignmentSchema,
  type TeacherProvisionInput,
  type PromoteTeacherToAdminInput,
  type FormMasterAssignmentInput,
} from "@/lib/admin/schema";
import {
  provisionTeacherAction,
  promoteTeacherToAdminAction,
  assignFormMasterAction,
  removeFormMasterAction,
  removeSubjectTeacherAction,
} from "@/lib/admin/actions";
import {
  assignSubjectsToTeacherAction,
  type SubjectBlockedItem,
  type SubjectConflictItem,
} from "@/lib/admin/batch-assignments";
import { canAdminAccessAcademicSection } from "@/lib/parents/schema";
import type { Database } from "@/lib/supabase/database.types";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Users,
  UserPlus,
  School,
  BookOpen,
  Trash2,
  Loader2,
  ChevronDown,
  ChevronRight,
  Lock,
  Search,
  AlertTriangle,
} from "lucide-react";

type AdminSectionScope = Database["public"]["Enums"]["admin_section_scope"];

interface TeacherProfile {
  id: string;
  full_name: string;
  role: "admin" | "teacher" | "parent";
  job_title?: string | null;
  section_scope?: string | null;
}

interface ClassItem {
  id: string;
  name: string;
  academic_section: "primary" | "jss" | "sss" | "daarul_quran";
}

interface SectionSubjectItem {
  id: string;
  code: string;
  academic_section: "primary" | "jss" | "sss" | "daarul_quran";
  subject_name: string;
}

interface FormMasterItem {
  id: string;
  teacher_id: string;
  class_id: string;
  term_id: string;
  teacher_name: string;
  class_name: string;
}

interface SubjectTeacherItem {
  id: string;
  teacher_id: string;
  section_subject_id: string;
  class_id: string;
  term_id: string;
  teacher_name: string;
  class_name: string;
  subject_code: string;
  subject_name: string;
  is_submitted?: boolean;
}

interface TeacherManagerProps {
  teachers: TeacherProfile[];
  classes: ClassItem[];
  sectionSubjects: SectionSubjectItem[];
  formMasters: FormMasterItem[];
  subjectTeachers: SubjectTeacherItem[];
  publishedClassIds?: string[];
  adminScope?: AdminSectionScope | null;
  currentTermId: string | null;
  currentTermLabel: string | null;
}

export function TeacherManager({
  teachers,
  classes,
  sectionSubjects,
  formMasters,
  subjectTeachers,
  publishedClassIds = [],
  adminScope = null,
  currentTermId,
  currentTermLabel,
}: TeacherManagerProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isAssigningFM, setIsAssigningFM] = React.useState(false);
  const [isAssigningST, setIsAssigningST] = React.useState(false);
  const [removingFmId, setRemovingFmId] = React.useState<string | null>(null);
  const [removingStId, setRemovingStId] = React.useState<string | null>(null);
  const [fmRemoveCandidate, setFmRemoveCandidate] = React.useState<FormMasterItem | null>(null);
  const [stRemoveCandidate, setStRemoveCandidate] = React.useState<SubjectTeacherItem | null>(null);
  const [stSearchQuery, setStSearchQuery] = React.useState("");
  const [expandedTeacherIds, setExpandedTeacherIds] = React.useState<Set<string>>(() => new Set());

  const groupedSubjectTeachers = React.useMemo(() => {
    const map = new Map<
      string,
      {
        teacherId: string;
        teacherName: string;
        assignments: SubjectTeacherItem[];
      }
    >();

    for (const st of subjectTeachers) {
      const existing = map.get(st.teacher_id);
      if (existing) {
        existing.assignments.push(st);
      } else {
        map.set(st.teacher_id, {
          teacherId: st.teacher_id,
          teacherName: st.teacher_name,
          assignments: [st],
        });
      }
    }

    const q = stSearchQuery.trim().toLowerCase();
    const groups = Array.from(map.values())
      .map((g) => {
        const sorted = [...g.assignments].sort(
          (a, b) =>
            a.class_name.localeCompare(b.class_name) ||
            a.subject_code.localeCompare(b.subject_code)
        );
        if (!q) {
          return { ...g, assignments: sorted };
        }
        if (g.teacherName.toLowerCase().includes(q)) {
          return { ...g, assignments: sorted };
        }
        const filtered = sorted.filter(
          (st) =>
            st.subject_name.toLowerCase().includes(q) ||
            st.subject_code.toLowerCase().includes(q) ||
            st.class_name.toLowerCase().includes(q)
        );
        return { ...g, assignments: filtered };
      })
      .filter((g) => g.assignments.length > 0)
      .sort((a, b) => a.teacherName.localeCompare(b.teacherName));

    return groups.map((g) => {
      const distinctClasses = Array.from(new Set(g.assignments.map((a) => a.class_name)));
      return { ...g, distinctClasses };
    });
  }, [subjectTeachers, stSearchQuery]);

  const toggleTeacherExpanded = React.useCallback((teacherId: string) => {
    setExpandedTeacherIds((prev) => {
      const next = new Set(prev);
      if (next.has(teacherId)) {
        next.delete(teacherId);
      } else {
        next.add(teacherId);
      }
      return next;
    });
  }, []);

  const allGroupsExpanded =
    groupedSubjectTeachers.length > 0 &&
    groupedSubjectTeachers.every((g) => expandedTeacherIds.has(g.teacherId));

  const toggleExpandAllTeachers = React.useCallback(() => {
    setExpandedTeacherIds((prev) => {
      const allOpen =
        groupedSubjectTeachers.length > 0 &&
        groupedSubjectTeachers.every((g) => prev.has(g.teacherId));
      if (allOpen) return new Set();
      return new Set(groupedSubjectTeachers.map((g) => g.teacherId));
    });
  }, [groupedSubjectTeachers]);

  const [selectedRole, setSelectedRole] = React.useState<"teacher" | "admin">("teacher");
  const [isPromotingAdmin, setIsPromotingAdmin] = React.useState(false);

  const promotableTeachers = React.useMemo(
    () =>
      teachers
        .filter((t) => t.role === "teacher")
        .sort((a, b) => a.full_name.localeCompare(b.full_name)),
    [teachers]
  );

  // Form 1b: Promote Existing Teacher to Administrator
  const {
    register: regPromoteAdmin,
    handleSubmit: handlePromoteAdminSubmit,
    reset: resetPromoteAdmin,
    formState: { errors: promoteAdminErrors },
  } = useForm<PromoteTeacherToAdminInput>({
    resolver: zodResolver(promoteTeacherToAdminSchema),
    defaultValues: {
      teacherId: "",
      jobTitle: "",
      sectionScope: "all",
    },
  });

  const onPromoteTeacherToAdmin = async (data: PromoteTeacherToAdminInput) => {
    setIsPromotingAdmin(true);
    try {
      const res = await promoteTeacherToAdminAction(data);
      if (res.error) {
        toast.error(res.error, { duration: 8000 });
      } else {
        const teacherName =
          promotableTeachers.find((t) => t.id === data.teacherId)?.full_name ?? "Teacher";
        const scopeLabel =
          data.sectionScope === "all"
            ? "School-Wide"
            : data.sectionScope === "daarul_quran"
            ? "Daarul-Qur'an Section"
            : data.sectionScope === "primary"
            ? "Primary Section"
            : "Secondary Section";
        toast.success(
          `Appointed ${teacherName} as Administrator (${data.jobTitle.trim()} • ${scopeLabel}).`
        );
        resetPromoteAdmin({ teacherId: "", jobTitle: "", sectionScope: "all" });
        router.refresh();
      }
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Failed to appoint administrator",
        { duration: 8000 }
      );
    } finally {
      setIsPromotingAdmin(false);
    }
  };

  // Form 1: Provision Staff / Teacher
  const {
    register: regTeacher,
    handleSubmit: handleTeacherSubmit,
    reset: resetTeacher,
    setValue: setTeacherValue,
    formState: { errors: teacherErrors },
  } = useForm<TeacherProvisionInput>({
    resolver: zodResolver(teacherProvisionSchema),
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
      phone: "",
      role: "teacher",
      jobTitle: "",
      sectionScope: "all",
    },
  });

  // Form 2: Assign Form Master
  const {
    register: regFM,
    handleSubmit: handleFMSubmit,
    reset: resetFM,
  } = useForm<FormMasterAssignmentInput>({
    resolver: zodResolver(formMasterAssignmentSchema),
    defaultValues: {
      teacherId: "",
      classId: "",
      termId: currentTermId ?? "",
    },
  });

  // Form 3: Multi-Subject Teacher Assignment state
  const [stTeacherId, setStTeacherId] = React.useState("");
  const [stClassId, setStClassId] = React.useState("");
  const [selectedSubjectIds, setSelectedSubjectIds] = React.useState<Set<string>>(
    () => new Set()
  );
  const [subjectSearch, setSubjectSearch] = React.useState("");
  const [stFieldError, setStFieldError] = React.useState<string | null>(null);
  const [pendingConflictCheck, setPendingConflictCheck] = React.useState<{
    teacherId: string;
    teacherName: string;
    classId: string;
    className: string;
    unassignedIds: string[];
    conflicts: SubjectConflictItem[];
    blocked: SubjectBlockedItem[];
  } | null>(null);

  const publishedClassSet = React.useMemo(
    () => new Set(publishedClassIds),
    [publishedClassIds]
  );

  const scopedClasses = React.useMemo(
    () =>
      classes.filter((c) =>
        canAdminAccessAcademicSection(adminScope, c.academic_section)
      ),
    [classes, adminScope]
  );

  const selectedStClass = React.useMemo(
    () => scopedClasses.find((c) => c.id === stClassId) ?? null,
    [scopedClasses, stClassId]
  );

  const isSelectedClassPublished = Boolean(
    selectedStClass && publishedClassSet.has(selectedStClass.id)
  );

  // Lookup existing assignment by section_subject_id for the chosen class
  const assignmentBySubjectForClass = React.useMemo(() => {
    const map = new Map<string, SubjectTeacherItem>();
    if (!stClassId) return map;
    for (const st of subjectTeachers) {
      if (st.class_id === stClassId) {
        map.set(st.section_subject_id, st);
      }
    }
    return map;
  }, [subjectTeachers, stClassId]);

  // Only active section_subjects matching the selected class's section
  const classSectionSubjects = React.useMemo(() => {
    if (!selectedStClass) return [];
    return sectionSubjects.filter(
      (ss) => ss.academic_section === selectedStClass.academic_section
    );
  }, [sectionSubjects, selectedStClass]);

  const filteredClassSubjects = React.useMemo(() => {
    const q = subjectSearch.trim().toLowerCase();
    if (!q) return classSectionSubjects;
    return classSectionSubjects.filter(
      (ss) =>
        ss.code.toLowerCase().includes(q) ||
        ss.subject_name.toLowerCase().includes(q)
    );
  }, [classSectionSubjects, subjectSearch]);

  const isSubjectSelectable = React.useCallback(
    (subjectId: string) => {
      if (!selectedStClass || isSelectedClassPublished) return false;
      const existing = assignmentBySubjectForClass.get(subjectId);
      if (!existing) return true;
      if (stTeacherId && existing.teacher_id === stTeacherId) return false;
      if (existing.is_submitted) return false;
      return true;
    },
    [selectedStClass, isSelectedClassPublished, assignmentBySubjectForClass, stTeacherId]
  );

  const toggleSubjectSelection = (subjectId: string) => {
    if (!isSubjectSelectable(subjectId)) return;
    setStFieldError(null);
    setSelectedSubjectIds((prev) => {
      const next = new Set(prev);
      if (next.has(subjectId)) next.delete(subjectId);
      else next.add(subjectId);
      return next;
    });
  };

  const handleSelectAllUnassigned = () => {
    if (!selectedStClass || isSelectedClassPublished) return;
    setStFieldError(null);
    const next = new Set<string>();
    for (const ss of classSectionSubjects) {
      if (!assignmentBySubjectForClass.has(ss.id)) {
        next.add(ss.id);
      }
    }
    setSelectedSubjectIds(next);
  };

  const handleSelectAllSelectable = () => {
    if (!selectedStClass || isSelectedClassPublished) return;
    setStFieldError(null);
    const next = new Set<string>();
    for (const ss of classSectionSubjects) {
      if (isSubjectSelectable(ss.id)) {
        next.add(ss.id);
      }
    }
    setSelectedSubjectIds(next);
  };

  const handleClearSubjects = () => {
    setSelectedSubjectIds(new Set());
  };

  const onProvisionTeacher = async (data: TeacherProvisionInput) => {
    setIsSubmitting(true);
    try {
      const res = await provisionTeacherAction(data);
      if (res.error) {
        toast.error(res.error, { duration: 8000 });
      } else {
        const roleLabel = data.role === "admin" ? "Administrator" : "Teacher";
        toast.success(`${roleLabel} account for ${data.fullName} provisioned.`);
        setSelectedRole("teacher");
        resetTeacher({
          fullName: "",
          email: "",
          password: "",
          phone: "",
          role: "teacher",
          jobTitle: "",
          sectionScope: "all",
        });
        router.refresh();
      }
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Failed to provision staff account",
        { duration: 8000 }
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const onAssignFM = async (data: FormMasterAssignmentInput) => {
    setIsAssigningFM(true);
    try {
      const res = await assignFormMasterAction(data);
      if (res.error) {
        toast.error(res.error, { duration: 8000 });
      } else {
        const teacherName =
          teachers.find((t) => t.id === data.teacherId)?.full_name ?? "Teacher";
        const className =
          classes.find((c) => c.id === data.classId)?.name ?? "class";
        toast.success(`${teacherName} assigned as Form Master — ${className}.`);
        resetFM({ teacherId: data.teacherId, classId: "", termId: currentTermId ?? "" });
        router.refresh();
      }
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Failed to assign Form Master",
        { duration: 8000 }
      );
    } finally {
      setIsAssigningFM(false);
    }
  };

  const formatBatchSuccessToast = (params: {
    teacherName: string;
    className: string;
    assignedCount: number;
    reassignedCount: number;
    reassignedFromNames: string[];
  }) => {
    const { teacherName, className, assignedCount, reassignedCount, reassignedFromNames } = params;
    if (reassignedCount > 0) {
      const fromText =
        reassignedFromNames.length > 0
          ? ` from ${reassignedFromNames.join(", ")}`
          : "";
      if (assignedCount > 0) {
        return `Assigned ${assignedCount} · Reassigned ${reassignedCount}${fromText}`;
      }
      return `Reassigned ${reassignedCount} ${reassignedCount === 1 ? "subject" : "subjects"}${fromText} to ${teacherName}`;
    }
    return `Assigned ${assignedCount} ${assignedCount === 1 ? "subject" : "subjects"} to ${teacherName} — ${className}`;
  };

  const handleBatchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStFieldError(null);

    if (!currentTermId) {
      toast.error("No active term is configured.", { duration: 8000 });
      return;
    }
    if (!stTeacherId) {
      setStFieldError("Please select a teacher.");
      return;
    }
    if (!stClassId || !selectedStClass) {
      setStFieldError("Please select a class.");
      return;
    }
    if (isSelectedClassPublished) {
      setStFieldError("Results published — unpublish first to reassign.");
      return;
    }

    const idsToSubmit = Array.from(selectedSubjectIds).filter((id) =>
      isSubjectSelectable(id)
    );
    if (idsToSubmit.length === 0) {
      setStFieldError("Select at least one subject to assign.");
      return;
    }

    const teacherName =
      teachers.find((t) => t.id === stTeacherId)?.full_name ?? "Teacher";
    const className = selectedStClass.name;

    setIsAssigningST(true);
    try {
      // Step 1: Server-side conflict check (never trust potentially stale client state)
      const checkRes = await assignSubjectsToTeacherAction({
        teacherId: stTeacherId,
        classId: stClassId,
        termId: currentTermId,
        sectionSubjectIds: idsToSubmit,
        mode: "check",
      });

      if (!checkRes.success || checkRes.error) {
        toast.error(checkRes.error ?? "Could not verify subject assignments.", {
          duration: 8000,
        });
        return;
      }

      const conflicts = checkRes.conflicts ?? [];
      const blocked = checkRes.blocked ?? [];
      const unassignedIds = checkRes.unassignedIds ?? [];

      // Step 2: Conflicts or blocked rows -> open Conflict Dialog
      if (conflicts.length > 0 || blocked.length > 0) {
        setPendingConflictCheck({
          teacherId: stTeacherId,
          teacherName,
          classId: stClassId,
          className,
          unassignedIds,
          conflicts,
          blocked,
        });
        return;
      }

      // Step 3: Zero conflicts -> assign immediately, no dialog
      if (unassignedIds.length === 0) {
        toast.success(`Selected subjects are already assigned to ${teacherName}.`);
        setSelectedSubjectIds(new Set());
        router.refresh();
        return;
      }

      const assignRes = await assignSubjectsToTeacherAction({
        teacherId: stTeacherId,
        classId: stClassId,
        termId: currentTermId,
        sectionSubjectIds: unassignedIds,
        mode: "unassigned_only",
      });

      if (!assignRes.success || assignRes.error) {
        toast.error(assignRes.error ?? "Failed to assign subjects.", {
          duration: 8000,
        });
        return;
      }

      toast.success(
        formatBatchSuccessToast({
          teacherName,
          className,
          assignedCount: assignRes.assignedCount ?? unassignedIds.length,
          reassignedCount: 0,
          reassignedFromNames: [],
        })
      );
      // Keep teacher & class selected; clear checkboxes & refresh statuses
      setSelectedSubjectIds(new Set());
      router.refresh();
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Failed to assign subjects.",
        { duration: 8000 }
      );
    } finally {
      setIsAssigningST(false);
    }
  };

  const handleConfirmOverwrite = async () => {
    if (!pendingConflictCheck || !currentTermId) return;
    const { teacherId, teacherName, classId, className, unassignedIds, conflicts } =
      pendingConflictCheck;

    // Only send unassigned + draft-conflict IDs (blocked submitted rows are skipped)
    const eligibleIds = [
      ...unassignedIds,
      ...conflicts.map((c) => c.sectionSubjectId),
    ];
    if (eligibleIds.length === 0) {
      return { error: "No eligible draft or unassigned subjects to assign." };
    }

    const res = await assignSubjectsToTeacherAction({
      teacherId,
      classId,
      termId: currentTermId,
      sectionSubjectIds: eligibleIds,
      mode: "overwrite",
    });

    if (!res.success || res.error) {
      return { error: res.error ?? "Failed to overwrite subject assignments." };
    }

    toast.success(
      formatBatchSuccessToast({
        teacherName,
        className,
        assignedCount: res.assignedCount ?? 0,
        reassignedCount: res.reassignedCount ?? 0,
        reassignedFromNames: res.reassignedFromNames ?? [],
      })
    );
    setPendingConflictCheck(null);
    setSelectedSubjectIds(new Set());
    router.refresh();
  };

  const handleConfirmUnassignedOnly = async () => {
    if (!pendingConflictCheck || !currentTermId) return;
    const { teacherId, teacherName, classId, className, unassignedIds } =
      pendingConflictCheck;

    if (unassignedIds.length === 0) {
      return { error: "There are no unassigned subjects in your selection." };
    }

    const res = await assignSubjectsToTeacherAction({
      teacherId,
      classId,
      termId: currentTermId,
      sectionSubjectIds: unassignedIds,
      mode: "unassigned_only",
    });

    if (!res.success || res.error) {
      return { error: res.error ?? "Failed to assign unassigned subjects." };
    }

    toast.success(
      formatBatchSuccessToast({
        teacherName,
        className,
        assignedCount: res.assignedCount ?? 0,
        reassignedCount: 0,
        reassignedFromNames: [],
      })
    );
    setPendingConflictCheck(null);
    setSelectedSubjectIds(new Set());
    router.refresh();
  };

  const handleConfirmRemoveFM = async () => {
    if (!fmRemoveCandidate) return;
    setRemovingFmId(fmRemoveCandidate.id);
    try {
      const res = await removeFormMasterAction(fmRemoveCandidate.id);
      if (res.error) {
        return { error: res.error };
      }
      toast.success(`Removed ${fmRemoveCandidate.teacher_name} as Form Master of ${fmRemoveCandidate.class_name}.`);
      setFmRemoveCandidate(null);
      router.refresh();
    } catch (err: unknown) {
      return {
        error: err instanceof Error ? err.message : "Failed to remove assignment",
      };
    } finally {
      setRemovingFmId(null);
    }
  };

  const handleConfirmRemoveST = async () => {
    if (!stRemoveCandidate) return;
    setRemovingStId(stRemoveCandidate.id);
    try {
      const res = await removeSubjectTeacherAction(stRemoveCandidate.id);
      if (res.error) {
        return { error: res.error };
      }
      toast.success(`Removed ${stRemoveCandidate.teacher_name} from ${stRemoveCandidate.subject_name} — ${stRemoveCandidate.class_name}.`);
      setStRemoveCandidate(null);
      router.refresh();
    } catch (err: unknown) {
      return {
        error: err instanceof Error ? err.message : "Failed to remove assignment",
      };
    } finally {
      setRemovingStId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Grid: Forms + Rosters */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Teacher Creation & Assignment Forms (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          {/* Provision Staff & Teacher Form */}
          <Card className="border-border/70">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-blue-600" />
                <span>
                  {selectedRole === "admin"
                    ? "Appoint Administrator"
                    : "Provision New Teacher"}
                </span>
              </CardTitle>
              <CardDescription className="text-xs">
                {selectedRole === "admin"
                  ? "Select an already-provisioned teacher to promote to Administrator with a job title and section scope."
                  : "Create institutional login credentials for teaching staff."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {/* Account Role Selector */}
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold">Account Role</Label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedRole("teacher");
                      setTeacherValue("role", "teacher");
                    }}
                    className={`py-1.5 px-3 rounded-md border text-xs font-semibold cursor-pointer transition-all flex items-center justify-center gap-1.5 ${
                      selectedRole === "teacher"
                        ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                        : "bg-muted/50 text-muted-foreground border-border hover:text-foreground"
                    }`}
                  >
                    <span>Teacher</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedRole("admin")}
                    className={`py-1.5 px-3 rounded-md border text-xs font-semibold cursor-pointer transition-all flex items-center justify-center gap-1.5 ${
                      selectedRole === "admin"
                        ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                        : "bg-muted/50 text-muted-foreground border-border hover:text-foreground"
                    }`}
                  >
                    <span>Administrator</span>
                  </button>
                </div>
              </div>

              {selectedRole === "admin" ? (
                <form
                  onSubmit={handlePromoteAdminSubmit(onPromoteTeacherToAdmin)}
                  className="space-y-3"
                >
                  <div className="space-y-1">
                    <Label htmlFor="admin-teacher-select" className="text-[11px] font-semibold">
                      Select Provisioned Teacher
                    </Label>
                    <select
                      id="admin-teacher-select"
                      className="w-full h-8 px-2 text-xs rounded-md border border-input bg-background text-foreground"
                      disabled={isPromotingAdmin || promotableTeachers.length === 0}
                      {...regPromoteAdmin("teacherId")}
                    >
                      <option value="">
                        {promotableTeachers.length === 0
                          ? "-- No teachers available (provision a teacher first) --"
                          : "-- Select a Teacher --"}
                      </option>
                      {promotableTeachers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.full_name}
                        </option>
                      ))}
                    </select>
                    {promoteAdminErrors.teacherId && (
                      <p className="text-[10px] text-red-500">
                        {promoteAdminErrors.teacherId.message}
                      </p>
                    )}
                    <p className="text-[10px] text-muted-foreground">
                      Their existing login and teaching assignments will be preserved.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label htmlFor="admin-job-title" className="text-[11px] font-semibold">
                        Job Title
                      </Label>
                      <Input
                        id="admin-job-title"
                        placeholder="e.g. Vice Principal, Head of Daarul-Qur'an"
                        className="h-8 text-xs"
                        disabled={isPromotingAdmin}
                        {...regPromoteAdmin("jobTitle")}
                      />
                      {promoteAdminErrors.jobTitle && (
                        <p className="text-[10px] text-red-500">
                          {promoteAdminErrors.jobTitle.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="admin-scope" className="text-[11px] font-semibold">
                        Admin Scope
                      </Label>
                      <select
                        id="admin-scope"
                        className="w-full h-8 px-2 text-xs rounded-md border border-input bg-background text-foreground"
                        disabled={isPromotingAdmin}
                        {...regPromoteAdmin("sectionScope")}
                      >
                        <option value="all">School-Wide (All Sections)</option>
                        <option value="primary">Primary Section</option>
                        <option value="secondary">Secondary Section</option>
                        <option value="daarul_quran">Daarul-Qur&apos;an Section</option>
                      </select>
                    </div>
                  </div>

                  <Button
                    type="submit"
                    size="sm"
                    disabled={isPromotingAdmin || promotableTeachers.length === 0}
                    className="w-full h-8 text-xs font-semibold text-white cursor-pointer bg-indigo-600 hover:bg-indigo-700"
                  >
                    {isPromotingAdmin ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      "Appoint as Administrator"
                    )}
                  </Button>
                </form>
              ) : (
                <form onSubmit={handleTeacherSubmit(onProvisionTeacher)} className="space-y-3">
                  <div className="space-y-1">
                    <Label htmlFor="t-name" className="text-[11px] font-semibold">
                      Full Name
                    </Label>
                    <Input
                      id="t-name"
                      placeholder="e.g. Ustadh Ahmad Abdullahi"
                      className="h-8 text-xs"
                      disabled={isSubmitting}
                      {...regTeacher("fullName")}
                    />
                    {teacherErrors.fullName && (
                      <p className="text-[10px] text-red-500">{teacherErrors.fullName.message}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label htmlFor="t-email" className="text-[11px] font-semibold">
                        Email
                      </Label>
                      <Input
                        id="t-email"
                        type="email"
                        placeholder="teacher@almuminun.edu"
                        className="h-8 text-xs"
                        disabled={isSubmitting}
                        {...regTeacher("email")}
                      />
                      {teacherErrors.email && (
                        <p className="text-[10px] text-red-500">{teacherErrors.email.message}</p>
                      )}
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="t-pass" className="text-[11px] font-semibold">
                        Password
                      </Label>
                      <PasswordInput
                        id="t-pass"
                        placeholder="Min 8 chars, 1 uppercase, 1 digit"
                        className="h-8 text-xs"
                        disabled={isSubmitting}
                        {...regTeacher("password")}
                      />
                      <p className="text-[10px] text-muted-foreground">
                        At least 8 characters, 1 uppercase letter, and 1 number.
                      </p>
                      {teacherErrors.password && (
                        <p className="text-[10px] text-red-500">{teacherErrors.password.message}</p>
                      )}
                    </div>
                  </div>

                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    size="sm"
                    className="w-full h-8 text-xs font-semibold text-white cursor-pointer bg-blue-600 hover:bg-blue-700"
                  >
                    {isSubmitting ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      "Provision Teacher Account"
                    )}
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>

          {/* Assignment Actions Card */}
          <Card className="border-border/70">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-bold flex items-center justify-between">
                <span>Assign Roles for Term</span>
                <Badge variant="outline" className="text-[10px] uppercase font-bold text-emerald-600">
                  {currentTermLabel || "No active term"}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Form Master Assignment */}
              <form onSubmit={handleFMSubmit(onAssignFM)} className="space-y-3 p-3 rounded-lg bg-emerald-500/5 border border-emerald-500/20">
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                  <School className="h-3.5 w-3.5" />
                  <span>Assign Form Master (Homeroom)</span>
                </div>

                <input type="hidden" value={currentTermId ?? ""} {...regFM("termId")} />

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label className="text-[10px] font-semibold">Teacher</Label>
                    <select
                      className="w-full h-8 rounded-lg border border-input bg-background px-2 text-xs"
                      {...regFM("teacherId")}
                    >
                      <option value="">-- Teacher --</option>
                      {teachers.map((t) => (
                        <option key={t.id} value={t.id}>{t.full_name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-[10px] font-semibold">Class</Label>
                    <select
                      className="w-full h-8 rounded-lg border border-input bg-background px-2 text-xs"
                      {...regFM("classId")}
                    >
                      <option value="">-- Class --</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={isAssigningFM || !currentTermId}
                  size="sm"
                  className="w-full h-7 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                >
                  {isAssigningFM ? (
                    <>
                      <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />
                      Assigning Form Master...
                    </>
                  ) : (
                    "Assign Form Master"
                  )}
                </Button>
              </form>

              {/* Multi-Subject Teacher Assignment */}
              <form
                onSubmit={handleBatchSubmit}
                className="space-y-3 p-3 rounded-lg bg-teal-500/5 border border-teal-500/20"
              >
                <div className="text-[11px] font-bold uppercase tracking-wider text-teal-800 dark:text-teal-300 flex items-center justify-between gap-1.5">
                  <span className="flex items-center gap-1.5">
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>Assign Subject Teacher</span>
                  </span>
                  {selectedStClass && (
                    <Badge variant="outline" className="text-[9.5px] uppercase font-mono">
                      {selectedStClass.academic_section === "daarul_quran"
                        ? "DQ"
                        : selectedStClass.academic_section}
                    </Badge>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label htmlFor="st-teacher" className="text-[10px] font-semibold">
                      Teacher
                    </Label>
                    <select
                      id="st-teacher"
                      value={stTeacherId}
                      onChange={(e) => {
                        const nextTeacherId = e.target.value;
                        setStTeacherId(nextTeacherId);
                        setStFieldError(null);
                        // Drop any subjects already assigned to the newly selected teacher
                        setSelectedSubjectIds((prev) => {
                          const next = new Set<string>();
                          for (const sid of prev) {
                            const ex = assignmentBySubjectForClass.get(sid);
                            if (!ex || ex.teacher_id !== nextTeacherId) {
                              next.add(sid);
                            }
                          }
                          return next;
                        });
                      }}
                      disabled={isAssigningST}
                      className="w-full h-8 rounded-lg border border-input bg-background px-2 text-xs"
                    >
                      <option value="">-- Teacher --</option>
                      {teachers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.full_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="st-class" className="text-[10px] font-semibold">
                      Class
                    </Label>
                    <select
                      id="st-class"
                      value={stClassId}
                      onChange={(e) => {
                        setStClassId(e.target.value);
                        setSelectedSubjectIds(new Set());
                        setSubjectSearch("");
                        setStFieldError(null);
                      }}
                      disabled={isAssigningST}
                      className="w-full h-8 rounded-lg border border-input bg-background px-2 text-xs"
                    >
                      <option value="">-- Class --</option>
                      {scopedClasses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Section Subjects Multi-Select Checklist */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Label className="text-[10px] font-semibold">
                      Subjects{" "}
                      {selectedStClass ? `(${classSectionSubjects.length})` : ""}
                    </Label>
                    {selectedStClass && !isSelectedClassPublished && (
                      <div className="flex items-center gap-1.5 text-[10px]">
                        <button
                          type="button"
                          onClick={handleSelectAllUnassigned}
                          className="font-semibold text-teal-700 dark:text-teal-300 hover:underline cursor-pointer"
                        >
                          Select all unassigned
                        </button>
                        <span className="text-muted-foreground">·</span>
                        <button
                          type="button"
                          onClick={handleSelectAllSelectable}
                          className="font-semibold text-teal-700 dark:text-teal-300 hover:underline cursor-pointer"
                        >
                          Select all
                        </button>
                        <span className="text-muted-foreground">·</span>
                        <button
                          type="button"
                          onClick={handleClearSubjects}
                          className="font-medium text-muted-foreground hover:text-foreground hover:underline cursor-pointer"
                        >
                          Clear
                        </button>
                      </div>
                    )}
                  </div>

                  {!selectedStClass ? (
                    <div className="rounded-lg border border-dashed border-border/80 bg-background/60 p-3 text-center text-[11px] text-muted-foreground">
                      Choose a class to load its section subjects.
                    </div>
                  ) : (
                    <>
                      {isSelectedClassPublished && (
                        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-800 dark:text-amber-300 flex items-start gap-2">
                          <Lock className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                          <span>
                            Results published — unpublish first to reassign.
                          </span>
                        </div>
                      )}

                      <div className="relative">
                        <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
                        <Input
                          value={subjectSearch}
                          onChange={(e) => setSubjectSearch(e.target.value)}
                          placeholder="Search subjects..."
                          disabled={isSelectedClassPublished}
                          className="h-7.5 pl-8 text-xs bg-background"
                        />
                      </div>

                      <div className="max-h-56 overflow-y-auto rounded-lg border border-border/80 bg-background divide-y divide-border/50">
                        {filteredClassSubjects.length === 0 ? (
                          <div className="p-3 text-center text-[11px] text-muted-foreground">
                            No active subjects match this section or filter.
                          </div>
                        ) : (
                          filteredClassSubjects.map((ss) => {
                            const existing = assignmentBySubjectForClass.get(ss.id);
                            const isSameTeacher = Boolean(
                              existing && stTeacherId && existing.teacher_id === stTeacherId
                            );
                            const isSubmittedLocked = Boolean(
                              existing && !isSameTeacher && existing.is_submitted
                            );
                            const selectable = isSubjectSelectable(ss.id);
                            const checked = selectedSubjectIds.has(ss.id);

                            return (
                              <label
                                key={ss.id}
                                className={`flex items-start gap-2.5 px-2.5 py-2 text-xs transition-colors ${
                                  selectable
                                    ? "cursor-pointer hover:bg-muted/40"
                                    : "opacity-60 cursor-not-allowed bg-muted/20"
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  disabled={!selectable || isAssigningST}
                                  onChange={() => toggleSubjectSelection(ss.id)}
                                  className="mt-0.5 h-3.5 w-3.5 rounded border-input accent-teal-600"
                                />
                                <div className="min-w-0 flex-1 space-y-0.5">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-mono text-[10px] font-bold text-teal-700 dark:text-teal-300">
                                      {ss.code}
                                    </span>
                                    <span className="text-muted-foreground">•</span>
                                    <span className="font-medium text-foreground truncate">
                                      {ss.subject_name}
                                    </span>
                                  </div>
                                  <div className="text-[10.5px]">
                                    {isSelectedClassPublished ? (
                                      <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300">
                                        <Lock className="h-3 w-3 shrink-0" />
                                        Results published.
                                      </span>
                                    ) : isSameTeacher ? (
                                      <span className="text-muted-foreground italic">
                                        Already assigned to this teacher
                                      </span>
                                    ) : isSubmittedLocked && existing ? (
                                      <span className="inline-flex items-start gap-1 text-red-700 dark:text-red-300">
                                        <Lock className="h-3 w-3 shrink-0 mt-0.5" />
                                        <span>
                                          Scores submitted by {existing.teacher_name} — cannot
                                          reassign. Ask the Section Head to reopen it first.
                                        </span>
                                      </span>
                                    ) : existing ? (
                                      <span className="text-amber-700 dark:text-amber-300 font-medium">
                                        Assigned to {existing.teacher_name}
                                      </span>
                                    ) : (
                                      <span className="text-emerald-700 dark:text-emerald-400">
                                        Unassigned
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </label>
                            );
                          })
                        )}
                      </div>
                    </>
                  )}
                </div>

                {stFieldError && (
                  <p className="text-[11px] font-medium text-red-600 dark:text-red-400">
                    {stFieldError}
                  </p>
                )}

                <Button
                  type="submit"
                  disabled={
                    isAssigningST ||
                    !currentTermId ||
                    !stClassId ||
                    isSelectedClassPublished ||
                    selectedSubjectIds.size === 0
                  }
                  size="sm"
                  className="w-full h-8 text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white cursor-pointer"
                >
                  {isAssigningST ? (
                    <>
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      Checking &amp; Assigning...
                    </>
                  ) : selectedSubjectIds.size === 0 ? (
                    "Select Subjects to Assign"
                  ) : (
                    `Assign ${selectedSubjectIds.size} ${
                      selectedSubjectIds.size === 1 ? "Subject" : "Subjects"
                    }`
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Active Assignment Rosters (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <Tabs defaultValue="form_masters" className="w-full">
            <TabsList className="w-full grid grid-cols-3 h-9">
              <TabsTrigger value="form_masters" className="text-xs">
                Form Masters ({formMasters.length})
              </TabsTrigger>
              <TabsTrigger value="subject_teachers" className="text-xs">
                Subject Teachers ({subjectTeachers.length})
              </TabsTrigger>
              <TabsTrigger value="all_teachers" className="text-xs">
                Staff Roster ({teachers.length})
              </TabsTrigger>
            </TabsList>

            {/* Form Masters Roster */}
            <TabsContent value="form_masters" className="space-y-2 pt-2">
              {formMasters.length === 0 ? (
                <div className="p-8 text-center text-xs text-muted-foreground border border-dashed rounded-lg">
                  No Form Masters assigned for the current term yet.
                </div>
              ) : (
                formMasters.map((fm) => (
                  <div
                    key={fm.id}
                    className="p-3 rounded-lg border border-border/80 bg-background flex items-center justify-between text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="font-bold text-foreground">{fm.class_name}</p>
                      <p className="text-muted-foreground flex items-center gap-1.5">
                        <Users className="h-3 w-3" />
                        <span>
                          Form Master:{" "}
                          <Link
                            href={`/portal/admin/staff/${fm.teacher_id}`}
                            className="font-semibold text-[#1E3A8A] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] rounded-xs"
                          >
                            {fm.teacher_name}
                          </Link>
                        </span>
                      </p>
                    </div>

                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={removingFmId === fm.id}
                      onClick={() => setFmRemoveCandidate(fm)}
                      className="h-7 text-red-600 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                    >
                      {removingFmId === fm.id ? (
                        <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5 mr-1" />
                      )}
                      Remove
                    </Button>
                  </div>
                ))
              )}
            </TabsContent>

            {/* Subject Teachers Roster (Grouped by Teacher with Collapsible Dropdowns) */}
            <TabsContent value="subject_teachers" className="space-y-3 pt-2">
              {subjectTeachers.length === 0 ? (
                <div className="p-8 text-center text-xs text-muted-foreground border border-dashed rounded-lg">
                  No Subject Teachers assigned for the current term yet.
                </div>
              ) : (
                <>
                  {/* Search & Expand/Collapse Controls */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="relative flex-1">
                      <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <Input
                        value={stSearchQuery}
                        onChange={(e) => setStSearchQuery(e.target.value)}
                        placeholder="Search by teacher, subject, code, or class..."
                        className="h-8 pl-8 text-xs"
                      />
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                      <span className="text-[11px] text-muted-foreground">
                        {groupedSubjectTeachers.length} teacher{groupedSubjectTeachers.length === 1 ? "" : "s"}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={toggleExpandAllTeachers}
                        className="h-8 text-xs cursor-pointer"
                      >
                        {allGroupsExpanded ? "Collapse All" : "Expand All"}
                      </Button>
                    </div>
                  </div>

                  {groupedSubjectTeachers.length === 0 ? (
                    <div className="p-6 text-center text-xs text-muted-foreground border border-dashed rounded-lg">
                      No subject assignments match &ldquo;{stSearchQuery.trim()}&rdquo;.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {groupedSubjectTeachers.map((group) => {
                        const isSearching = stSearchQuery.trim().length > 0;
                        const isExpanded = isSearching || expandedTeacherIds.has(group.teacherId);
                        const classSummary =
                          group.distinctClasses.length <= 3
                            ? group.distinctClasses.join(", ")
                            : `${group.distinctClasses.slice(0, 3).join(", ")} +${group.distinctClasses.length - 3} more`;

                        return (
                          <div
                            key={group.teacherId}
                            className="rounded-lg border border-border/80 bg-background overflow-hidden"
                          >
                            <div
                              role="button"
                              tabIndex={0}
                              aria-expanded={isExpanded}
                              onClick={() => toggleTeacherExpanded(group.teacherId)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  toggleTeacherExpanded(group.teacherId);
                                }
                              }}
                              className="w-full p-3 flex items-center justify-between gap-2 text-xs hover:bg-accent/40 transition-colors cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] focus-visible:ring-inset"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                {isExpanded ? (
                                  <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
                                ) : (
                                  <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                                )}
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-bold text-foreground truncate">
                                      {group.teacherName}
                                    </span>
                                    <Badge
                                      variant="secondary"
                                      className="text-[10px] font-semibold bg-teal-500/10 text-teal-700 dark:text-teal-300 border-teal-500/20"
                                    >
                                      {group.assignments.length} subject{group.assignments.length === 1 ? "" : "s"}
                                    </Badge>
                                  </div>
                                  <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                                    Classes: {classSummary}
                                  </p>
                                </div>
                              </div>

                              <Link
                                href={`/portal/admin/staff/${group.teacherId}`}
                                onClick={(e) => e.stopPropagation()}
                                className="text-[11px] font-semibold text-[#1E3A8A] hover:underline shrink-0 px-2 py-1 rounded-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A]"
                              >
                                Profile
                              </Link>
                            </div>

                            {isExpanded && (
                              <div className="border-t border-border/70 bg-muted/20 divide-y divide-border/60">
                                {group.assignments.map((st) => (
                                  <div
                                    key={st.id}
                                    className="px-3 py-2 pl-9 flex items-center justify-between gap-2 text-xs hover:bg-background/60 transition-colors"
                                  >
                                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                                      <Badge
                                        variant="outline"
                                        className="text-[10px] font-mono font-bold text-teal-600 border-teal-200 bg-background shrink-0"
                                      >
                                        {st.subject_code}
                                      </Badge>
                                      <span className="font-semibold text-foreground">
                                        {st.subject_name}
                                      </span>
                                      <span className="text-muted-foreground">•</span>
                                      <span className="text-muted-foreground">
                                        Class: <span className="font-medium text-foreground">{st.class_name}</span>
                                      </span>
                                    </div>

                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      disabled={removingStId === st.id}
                                      onClick={() => setStRemoveCandidate(st)}
                                      className="h-7 text-red-600 hover:bg-red-50 hover:text-red-700 cursor-pointer shrink-0"
                                    >
                                      {removingStId === st.id ? (
                                        <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
                                      ) : (
                                        <Trash2 className="h-3.5 w-3.5 mr-1" />
                                      )}
                                      Remove
                                    </Button>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </TabsContent>

            {/* Staff Roster */}
            <TabsContent value="all_teachers" className="space-y-2 pt-2">
              {teachers.map((t) => (
                <Link
                  key={t.id}
                  href={`/portal/admin/staff/${t.id}`}
                  className="group p-3 rounded-lg border border-border/80 bg-background hover:border-[#1E3A8A]/40 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] transition-colors flex items-center justify-between text-xs"
                >
                  <div className="space-y-0.5 min-w-0">
                    <span className="font-semibold text-foreground group-hover:text-[#1E3A8A] transition-colors">
                      {t.full_name}
                    </span>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {t.job_title || (t.role === "admin" ? "Administrator" : "Subject Teacher")}
                      {t.section_scope && ` • Scope: ${t.section_scope}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge
                      variant={t.role === "admin" ? "default" : "secondary"}
                      className={
                        t.role === "admin"
                          ? "bg-indigo-600/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/30 capitalize text-[10px]"
                          : "bg-teal-600/10 text-teal-700 dark:text-teal-300 border-teal-500/30 capitalize text-[10px]"
                      }
                    >
                      {t.role}
                    </Badge>
                    <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-[#1E3A8A] group-hover:translate-x-0.5 transition-all" />
                  </div>
                </Link>
              ))}
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* Overwrite Conflict Dialog (shown ONLY when server check finds conflicts or blocked subjects) */}
      <ConfirmDialog
        open={Boolean(pendingConflictCheck)}
        onOpenChange={(open) => {
          if (!open) setPendingConflictCheck(null);
        }}
        title="Some subjects are already assigned"
        description={
          pendingConflictCheck
            ? `Overwrite will move these subjects to ${pendingConflictCheck.teacherName}. The previous teacher will lose access to them.`
            : ""
        }
        confirmLabel="Overwrite"
        disableConfirm={
          !pendingConflictCheck ||
          (pendingConflictCheck.conflicts.length === 0 &&
            pendingConflictCheck.unassignedIds.length === 0)
        }
        onConfirm={handleConfirmOverwrite}
        secondaryAction={
          pendingConflictCheck && pendingConflictCheck.unassignedIds.length > 0
            ? {
                label: `Assign unassigned only (${pendingConflictCheck.unassignedIds.length})`,
                onClick: handleConfirmUnassignedOnly,
              }
            : undefined
        }
      >
        {pendingConflictCheck && (
          <div className="space-y-3 text-xs">
            {pendingConflictCheck.conflicts.length > 0 && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 space-y-2">
                <p className="font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Draft subjects to overwrite ({pendingConflictCheck.conflicts.length})
                  </span>
                </p>
                <ul className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {pendingConflictCheck.conflicts.map((c) => (
                    <li key={c.sectionSubjectId} className="space-y-0.5">
                      <p className="font-medium text-foreground">
                        <span className="font-mono font-bold">{c.subjectCode}</span> •{" "}
                        {c.subjectName} — currently:{" "}
                        <span className="font-semibold">{c.currentTeacherName}</span>
                      </p>
                      {c.draftScoreStudentCount > 0 && (
                        <p className="text-[11px] text-muted-foreground">
                          Existing draft scores ({c.draftScoreStudentCount}{" "}
                          {c.draftScoreStudentCount === 1 ? "student" : "students"}) will be
                          kept.
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {pendingConflictCheck.blocked.length > 0 && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/5 p-3 space-y-2">
                <p className="font-bold text-red-700 dark:text-red-300 flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 shrink-0" />
                  <span>Can&apos;t be reassigned ({pendingConflictCheck.blocked.length})</span>
                </p>
                <ul className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
                  {pendingConflictCheck.blocked.map((b) => (
                    <li key={b.sectionSubjectId} className="space-y-0.5">
                      <p className="font-medium text-foreground">
                        <span className="font-mono font-bold">{b.subjectCode}</span> •{" "}
                        {b.subjectName}
                      </p>
                      <p className="text-[11px] text-red-700/90 dark:text-red-300/90">
                        {b.message}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        open={fmRemoveCandidate !== null}
        onOpenChange={(open) => {
          if (!open) setFmRemoveCandidate(null);
        }}
        title="Remove Form Master?"
        description={
          fmRemoveCandidate
            ? `Are you sure you want to remove ${fmRemoveCandidate.teacher_name} as Form Master of ${fmRemoveCandidate.class_name}?`
            : ""
        }
        details={
          fmRemoveCandidate
            ? [
                { label: "Class", value: fmRemoveCandidate.class_name },
                { label: "Form Master", value: fmRemoveCandidate.teacher_name },
              ]
            : undefined
        }
        confirmLabel="Yes, Remove"
        variant="destructive"
        onConfirm={handleConfirmRemoveFM}
      />

      <ConfirmDialog
        open={stRemoveCandidate !== null}
        onOpenChange={(open) => {
          if (!open) setStRemoveCandidate(null);
        }}
        title="Remove Subject Teacher?"
        description={
          stRemoveCandidate
            ? `Are you sure you want to remove ${stRemoveCandidate.teacher_name} from ${stRemoveCandidate.subject_name} (${stRemoveCandidate.class_name})?`
            : ""
        }
        details={
          stRemoveCandidate
            ? [
                { label: "Teacher", value: stRemoveCandidate.teacher_name },
                { label: "Subject", value: `${stRemoveCandidate.subject_name} (${stRemoveCandidate.subject_code})` },
                { label: "Class", value: stRemoveCandidate.class_name },
              ]
            : undefined
        }
        confirmLabel="Yes, Remove"
        variant="destructive"
        onConfirm={handleConfirmRemoveST}
      />
    </div>
  );
}
