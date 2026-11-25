"use client";

import * as React from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { classSchema, type ClassInput } from "@/lib/admin/schema";
import { createClassAction } from "@/lib/admin/actions";
import type { Profile } from "@/lib/auth/session";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { School, Plus, Users, Loader2, ArrowRight } from "lucide-react";

interface ClassItem {
  id: string;
  name: string;
  academic_section: "primary" | "jss" | "sss" | "daarul_quran";
  session_id: string;
  student_count: number;
  form_master_name?: string | null;
}

interface ClassManagerProps {
  profile: Profile;
  classes: ClassItem[];
  currentSessionId: string | null;
  currentSessionLabel: string | null;
}

export function ClassManager({
  profile,
  classes,
  currentSessionId,
  currentSessionLabel,
}: ClassManagerProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);

  const allowedSections: Array<"primary" | "jss" | "sss" | "daarul_quran"> = React.useMemo(() => {
    if (profile.section_scope === "primary") return ["primary"];
    if (profile.section_scope === "secondary") return ["jss", "sss"];
    if (profile.section_scope === "daarul_quran") return ["daarul_quran"];
    return ["primary", "jss", "sss", "daarul_quran"];
  }, [profile.section_scope]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ClassInput>({
    resolver: zodResolver(classSchema),
    defaultValues: {
      name: "",
      academicSection: allowedSections[0],
      sessionId: currentSessionId ?? "",
    },
  });

  const onSubmit = async (data: ClassInput) => {
    if (!currentSessionId) {
      setErrorMsg("Please activate an academic session first before creating classes.");
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await createClassAction(data);
      if (res.error) {
        setErrorMsg(res.error);
      } else {
        setSuccessMsg(`Class "${data.name}" successfully created!`);
        reset({ name: "", academicSection: allowedSections[0], sessionId: currentSessionId });
        router.refresh();
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to create class");
    } finally {
      setIsSubmitting(false);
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

      {/* Grid: Create Form + Classes List */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Create Class Form */}
        <Card className="border-border/70">
          <CardHeader>
            <CardTitle className="text-sm font-bold flex items-center gap-2">
              <Plus className="h-4 w-4 text-indigo-600" />
              <span>Add New Class</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Class level or arm for session:{" "}
              <span className="font-semibold text-foreground">
                {currentSessionLabel || "None active"}
              </span>
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!currentSessionId ? (
              <div className="p-4 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-400 text-xs">
                An active session must be set up in Sessions & Terms before classes can be registered.
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <input type="hidden" value={currentSessionId} {...register("sessionId")} />

                <div className="space-y-1.5">
                  <Label htmlFor="class-name" className="text-xs font-semibold">
                    Class Name
                  </Label>
                  <Input
                    id="class-name"
                    placeholder="e.g. Primary 1, JSS 1A, SSS 2 Science"
                    className="h-9 text-xs"
                    disabled={isSubmitting}
                    {...register("name")}
                  />
                  {errors.name && (
                    <p className="text-xs text-red-500 font-medium">{errors.name.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="class-sec" className="text-xs font-semibold">
                    Academic Section
                  </Label>
                  <select
                    id="class-sec"
                    className="w-full h-9 rounded-lg border border-input bg-background px-3 text-xs"
                    disabled={isSubmitting}
                    {...register("academicSection")}
                  >
                    {allowedSections.includes("primary") && (
                      <option value="primary">Primary / Nursery</option>
                    )}
                    {allowedSections.includes("jss") && (
                      <option value="jss">Junior Secondary (JSS)</option>
                    )}
                    {allowedSections.includes("sss") && (
                      <option value="sss">Senior Secondary (SSS)</option>
                    )}
                    {allowedSections.includes("daarul_quran") && (
                      <option value="daarul_quran">Daarul-Qur&apos;an</option>
                    )}
                  </select>
                </div>

                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full h-9 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      Creating Class...
                    </>
                  ) : (
                    "Create Class"
                  )}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        {/* Classes Table / Roster */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold tracking-tight">Classes Roster</h3>
            <span className="text-xs text-muted-foreground">{classes.length} registered</span>
          </div>

          {classes.length === 0 ? (
            <div className="p-8 text-center rounded-xl border border-dashed border-border bg-card/50">
              <School className="h-8 w-8 text-muted-foreground/40 mx-auto mb-2" />
              <p className="text-xs text-muted-foreground">
                No classes have been added for the active session. Use the form on the left to add classes.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {classes.map((cls) => (
                <Link
                  key={cls.id}
                  href={`/portal/admin/classes/${cls.id}`}
                  className="block group focus:outline-none"
                >
                  <Card className="border-border/70 group-hover:border-indigo-500/60 group-hover:shadow-sm transition-all cursor-pointer h-full">
                    <CardHeader className="py-3 px-4 pb-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-sm text-foreground group-hover:text-indigo-600 transition-colors">
                          {cls.name}
                        </span>
                        <Badge
                          variant="outline"
                          className="text-[10px] uppercase font-semibold text-indigo-600 border-indigo-200"
                        >
                          {cls.academic_section === "daarul_quran" ? "Daarul-Qur'an" : cls.academic_section}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="py-2 px-4 pt-1 text-xs space-y-1.5">
                      <div className="flex items-center justify-between text-muted-foreground">
                        <span className="flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5" />
                          <span>Enrolled Students</span>
                        </span>
                        <span className="font-bold text-foreground">{cls.student_count}</span>
                      </div>

                      <div className="pt-1 border-t border-border/40 text-[11px] text-muted-foreground flex items-center justify-between">
                        <span>Form Master:</span>
                        <span className="font-medium text-foreground">
                          {cls.form_master_name || "Unassigned"}
                        </span>
                      </div>

                      <div className="pt-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 flex items-center justify-end gap-1 opacity-80 group-hover:opacity-100">
                        <span>View Students</span>
                        <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
