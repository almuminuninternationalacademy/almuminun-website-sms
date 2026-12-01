"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import {
  teacherProvisionSchema,
  formMasterAssignmentSchema,
  subjectTeacherAssignmentSchema,
  type TeacherProvisionInput,
  type FormMasterAssignmentInput,
  type SubjectTeacherAssignmentInput,
} from "@/lib/admin/schema";
import {
  provisionTeacherAction,
  assignFormMasterAction,
  assignSubjectTeacherAction,
  removeFormMasterAction,
  removeSubjectTeacherAction,
} from "@/lib/admin/actions";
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
} from "lucide-react";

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
}

interface TeacherManagerProps {
  teachers: TeacherProfile[];
  classes: ClassItem[];
  sectionSubjects: SectionSubjectItem[];
  formMasters: FormMasterItem[];
  subjectTeachers: SubjectTeacherItem[];
  currentTermId: string | null;
  currentTermLabel: string | null;
}

export function TeacherManager({
  teachers,
  classes,
  sectionSubjects,
  formMasters,
  subjectTeachers,
  currentTermId,
  currentTermLabel,
}: TeacherManagerProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isAssigningFM, setIsAssigningFM] = React.useState(false);
  const [isAssigningST, setIsAssigningST] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);

  const [selectedRole, setSelectedRole] = React.useState<"teacher" | "admin">("teacher");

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

  // Form 3: Assign Subject Teacher
  const {
    register: regST,
    handleSubmit: handleSTSubmit,
    reset: resetST,
  } = useForm<SubjectTeacherAssignmentInput>({
    resolver: zodResolver(subjectTeacherAssignmentSchema),
    defaultValues: {
      teacherId: "",
      classId: "",
      sectionSubjectId: "",
      termId: currentTermId ?? "",
    },
  });

  const onProvisionTeacher = async (data: TeacherProvisionInput) => {
    setIsSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await provisionTeacherAction(data);
      if (res.error) {
        setErrorMsg(res.error);
      } else {
        const roleLabel = data.role === "admin" ? "Administrator" : "Teacher";
        setSuccessMsg(`${roleLabel} account for "${data.fullName}" provisioned successfully!`);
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
      setErrorMsg(err instanceof Error ? err.message : "Failed to provision staff account");
    } finally {
      setIsSubmitting(false);
    }
  };

  const onAssignFM = async (data: FormMasterAssignmentInput) => {
    setIsAssigningFM(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await assignFormMasterAction(data);
      if (res.error) {
        setErrorMsg(res.error);
      } else {
        setSuccessMsg("Form Master successfully assigned!");
        resetFM({ teacherId: "", classId: "", termId: currentTermId ?? "" });
        router.refresh();
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to assign Form Master");
    } finally {
      setIsAssigningFM(false);
    }
  };

  const onAssignST = async (data: SubjectTeacherAssignmentInput) => {
    setIsAssigningST(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await assignSubjectTeacherAction(data);
      if (res.error) {
        setErrorMsg(res.error);
      } else {
        setSuccessMsg("Subject Teacher assigned to class successfully!");
        resetST({ teacherId: "", classId: "", sectionSubjectId: "", termId: currentTermId ?? "" });
        router.refresh();
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to assign Subject Teacher");
    } finally {
      setIsAssigningST(false);
    }
  };

  const onRemoveFM = async (id: string) => {
    try {
      const res = await removeFormMasterAction(id);
      if (res.error) setErrorMsg(res.error);
      else {
        setSuccessMsg("Form Master assignment removed.");
        router.refresh();
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to remove assignment");
    }
  };

  const onRemoveST = async (id: string) => {
    try {
      const res = await removeSubjectTeacherAction(id);
      if (res.error) setErrorMsg(res.error);
      else {
        setSuccessMsg("Subject Teacher assignment removed.");
        router.refresh();
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to remove assignment");
    }
  };

  return (
    <div className="space-y-6">
      {/* Messages */}
      {errorMsg && (
        <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-xs font-medium">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-medium">
          {successMsg}
        </div>
      )}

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
                    ? "Provision Administrator"
                    : "Provision New Teacher"}
                </span>
              </CardTitle>
              <CardDescription className="text-xs">
                {selectedRole === "admin"
                  ? "Create portal administrative credentials with management access."
                  : "Create institutional login credentials for teaching staff."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleTeacherSubmit(onProvisionTeacher)} className="space-y-3">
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
                      onClick={() => {
                        setSelectedRole("admin");
                        setTeacherValue("role", "admin");
                      }}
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

                <div className="space-y-1">
                  <Label htmlFor="t-name" className="text-[11px] font-semibold">
                    Full Name
                  </Label>
                  <Input
                    id="t-name"
                    placeholder={selectedRole === "admin" ? "e.g. Mal. Ibrahim Danfulani" : "e.g. Ustadh Ahmad Abdullahi"}
                    className="h-8 text-xs"
                    disabled={isSubmitting}
                    {...regTeacher("fullName")}
                  />
                  {teacherErrors.fullName && (
                    <p className="text-[10px] text-red-500">{teacherErrors.fullName.message}</p>
                  )}
                </div>

                {selectedRole === "admin" && (
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label htmlFor="t-job-title" className="text-[11px] font-semibold">
                        Job Title
                      </Label>
                      <Input
                        id="t-job-title"
                        placeholder="e.g. Vice Principal, Exam Officer"
                        className="h-8 text-xs"
                        disabled={isSubmitting}
                        {...regTeacher("jobTitle")}
                      />
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="t-scope" className="text-[11px] font-semibold">
                        Admin Scope
                      </Label>
                      <select
                        id="t-scope"
                        className="w-full h-8 px-2 text-xs rounded-md border border-input bg-background text-foreground"
                        disabled={isSubmitting}
                        {...regTeacher("sectionScope")}
                      >
                        <option value="all">School-Wide (All Sections)</option>
                        <option value="primary">Primary Section</option>
                        <option value="secondary">Secondary Section</option>
                        <option value="daarul_quran">Daarul-Qur&apos;an Section</option>
                      </select>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label htmlFor="t-email" className="text-[11px] font-semibold">
                      Email
                    </Label>
                    <Input
                      id="t-email"
                      type="email"
                      placeholder={selectedRole === "admin" ? "admin@almuminun.edu" : "teacher@almuminun.edu"}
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
                      Password (min 6)
                    </Label>
                    <PasswordInput
                      id="t-pass"
                      placeholder="••••••••"
                      className="h-8 text-xs"
                      disabled={isSubmitting}
                      {...regTeacher("password")}
                    />
                    {teacherErrors.password && (
                      <p className="text-[10px] text-red-500">{teacherErrors.password.message}</p>
                    )}
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={isSubmitting}
                  size="sm"
                  className={`w-full h-8 text-xs font-semibold text-white cursor-pointer ${
                    selectedRole === "admin"
                      ? "bg-indigo-600 hover:bg-indigo-700"
                      : "bg-blue-600 hover:bg-blue-700"
                  }`}
                >
                  {isSubmitting ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : selectedRole === "admin" ? (
                    "Provision Administrator Account"
                  ) : (
                    "Provision Teacher Account"
                  )}
                </Button>
              </form>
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

              {/* Subject Teacher Assignment */}
              <form onSubmit={handleSTSubmit(onAssignST)} className="space-y-3 p-3 rounded-lg bg-teal-500/5 border border-teal-500/20">
                <div className="text-[11px] font-bold uppercase tracking-wider text-teal-800 dark:text-teal-300 flex items-center gap-1.5">
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>Assign Subject Teacher</span>
                </div>

                <input type="hidden" value={currentTermId ?? ""} {...regST("termId")} />

                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-[10px] font-semibold">Teacher</Label>
                      <select
                        className="w-full h-8 rounded-lg border border-input bg-background px-2 text-xs"
                        {...regST("teacherId")}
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
                        {...regST("classId")}
                      >
                        <option value="">-- Class --</option>
                        {classes.map((c) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-[10px] font-semibold">Section Subject</Label>
                    <select
                      className="w-full h-8 rounded-lg border border-input bg-background px-2 text-xs"
                      {...regST("sectionSubjectId")}
                    >
                      <option value="">-- Section Subject --</option>
                      {sectionSubjects.map((ss) => (
                        <option key={ss.id} value={ss.id}>
                          {ss.code} • {ss.subject_name} ({ss.academic_section.toUpperCase()})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={isAssigningST || !currentTermId}
                  size="sm"
                  className="w-full h-7 text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white cursor-pointer"
                >
                  {isAssigningST ? (
                    <>
                      <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />
                      Assigning Subject Teacher...
                    </>
                  ) : (
                    "Assign Subject Teacher"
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
                        <span>Form Master: {fm.teacher_name}</span>
                      </p>
                    </div>

                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onRemoveFM(fm.id)}
                      className="h-7 text-red-600 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5 mr-1" />
                      Remove
                    </Button>
                  </div>
                ))
              )}
            </TabsContent>

            {/* Subject Teachers Roster */}
            <TabsContent value="subject_teachers" className="space-y-2 pt-2">
              {subjectTeachers.length === 0 ? (
                <div className="p-8 text-center text-xs text-muted-foreground border border-dashed rounded-lg">
                  No Subject Teachers assigned for the current term yet.
                </div>
              ) : (
                subjectTeachers.map((st) => (
                  <div
                    key={st.id}
                    className="p-3 rounded-lg border border-border/80 bg-background flex items-center justify-between text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-[10px] font-mono font-bold text-teal-600 border-teal-200">
                          {st.subject_code}
                        </Badge>
                        <span className="font-bold text-foreground">{st.subject_name}</span>
                      </div>
                      <p className="text-muted-foreground">
                        Class: <span className="font-medium text-foreground">{st.class_name}</span> • Teacher: <span className="font-medium text-foreground">{st.teacher_name}</span>
                      </p>
                    </div>

                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onRemoveST(st.id)}
                      className="h-7 text-red-600 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5 mr-1" />
                      Remove
                    </Button>
                  </div>
                ))
              )}
            </TabsContent>

            {/* Staff Roster */}
            <TabsContent value="all_teachers" className="space-y-2 pt-2">
              {teachers.map((t) => (
                <div
                  key={t.id}
                  className="p-3 rounded-lg border border-border/80 bg-background flex items-center justify-between text-xs"
                >
                  <div className="space-y-0.5">
                    <span className="font-semibold text-foreground">{t.full_name}</span>
                    <p className="text-[11px] text-muted-foreground">
                      {t.job_title || (t.role === "admin" ? "Administrator" : "Subject Teacher")}
                      {t.section_scope && ` • Scope: ${t.section_scope}`}
                    </p>
                  </div>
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
                </div>
              ))}
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}
