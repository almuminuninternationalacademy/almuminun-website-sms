import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { ClassManager } from "@/components/admin/class-manager";

export const metadata: Metadata = {
  title: "Class Management | Al-Muminun School",
  description: "Register and manage school classes across Primary, JSS, and SSS sections.",
};

export default async function AdminClassesPage() {
  const { profile } = await requireRole(["admin"]);
  const supabase = await createClient();

  // Find active session
  const { data: currentSession } = await supabase
    .from("sessions")
    .select("id, label")
    .eq("is_current", true)
    .single();

  // Query classes for current session
  let classesData: Array<{
    id: string;
    name: string;
    academic_section: "primary" | "jss" | "sss" | "daarul_quran";
    session_id: string;
    student_count: number;
    form_master_name?: string | null;
  }> = [];

  if (currentSession) {
    const { data: rawClasses } = await supabase
      .from("classes")
      .select(`
        id,
        name,
        academic_section,
        session_id,
        students (
          id
        ),
        class_teachers (
          profiles (
            full_name
          )
        )
      `)
      .eq("session_id", currentSession.id)
      .order("name", { ascending: true });

    type RawClassType = NonNullable<typeof rawClasses>[number];
    classesData = (rawClasses ?? []).map((c: RawClassType) => ({
      id: c.id,
      name: c.name,
      academic_section: c.academic_section,
      session_id: c.session_id,
      student_count: (c.students as Array<{ id: string }>)?.length ?? 0,
      form_master_name:
        (c.class_teachers as Array<{ profiles: { full_name: string } | null }>)?.[0]?.profiles?.full_name ??
        null,
    }));
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Classes & Academic Sections</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Organize grade levels and classroom arms under the active academic session.
        </p>
      </div>

      <ClassManager
        profile={profile}
        classes={classesData}
        currentSessionId={currentSession?.id ?? null}
        currentSessionLabel={currentSession?.label ?? null}
      />
    </div>
  );
}
