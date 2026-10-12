import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { SessionManager } from "@/components/admin/session-manager";

export const metadata: Metadata = {
  title: "Academic Sessions & Terms | Al-Muminun School",
  description: "Configure operational academic sessions and active terms.",
};

export default async function AdminSessionsPage() {
  await requireRole(["admin"]);
  const supabase = await createClient();

  // Query sessions with related terms
  const { data: rawSessions } = await supabase
    .from("sessions")
    .select(`
      id,
      label,
      is_current,
      terms (
        id,
        name,
        is_current
      )
    `)
    .order("created_at", { ascending: false });

  // Map to structured format
  const sessions = (rawSessions ?? []).map((s) => ({
    id: s.id,
    label: s.label,
    is_current: s.is_current,
    terms: (s.terms as Array<{ id: string; name: "first" | "second" | "third"; is_current: boolean }>).sort((a, b) => {
      const order = { first: 1, second: 2, third: 3 };
      return order[a.name] - order[b.name];
    }),
  }));

  const currentSession = sessions.find((s) => s.is_current) ?? null;
  const currentTerm = currentSession?.terms.find((t) => t.is_current) ?? null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Academic Sessions & Terms</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Define sessions, cycle through school terms, and control system-wide operational timing.
        </p>
      </div>

      <SessionManager
        sessions={sessions}
        currentSession={currentSession}
        currentTermName={currentTerm?.name ?? null}
      />
    </div>
  );
}
