import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { SessionManager } from "@/components/admin/session-manager";
import { getTodayNigeriaDate } from "@/lib/academic/school-days";

export const metadata: Metadata = {
  title: "Academic Sessions & Terms | Al-Muminun School",
  description: "Configure operational academic sessions, active terms, and term start/end dates.",
};

export default async function AdminSessionsPage() {
  await requireRole(["admin"]);
  const supabase = await createClient();
  const todayNigeria = getTodayNigeriaDate();

  // Query sessions with related terms including start/end & school-wide resumption dates
  // (gracefully falls back if migration 027 has not yet been applied)
  let rawSessionsRes = await supabase
    .from("sessions")
    .select(`
      id,
      label,
      is_current,
      created_at,
      terms (
        id,
        name,
        is_current,
        starts_on,
        ends_on,
        next_term_begins
      )
    `)
    .order("created_at", { ascending: false });

  if (rawSessionsRes.error && rawSessionsRes.error.message.includes("next_term_begins")) {
    const fb = await supabase
      .from("sessions")
      .select(`
        id,
        label,
        is_current,
        created_at,
        terms (
          id,
          name,
          is_current,
          starts_on,
          ends_on
        )
      `)
      .order("created_at", { ascending: false });
    rawSessionsRes = fb as unknown as typeof rawSessionsRes;
  }

  const rawSessions = rawSessionsRes.data;

  type RawTerm = {
    id: string;
    name: "first" | "second" | "third";
    is_current: boolean;
    starts_on: string | null;
    ends_on: string | null;
    next_term_begins?: string | null;
  };

  // Map to structured format; fall back to session creation date if starts_on was not yet backfilled
  const sessions = (rawSessions ?? []).map((s) => {
    const fallbackStartDate = s.created_at
      ? getTodayNigeriaDate(new Date(s.created_at))
      : todayNigeria;

    return {
      id: s.id,
      label: s.label,
      is_current: s.is_current,
      terms: (s.terms as RawTerm[])
        .map((t) => ({
          id: t.id,
          name: t.name,
          is_current: t.is_current,
          starts_on: t.starts_on ?? fallbackStartDate,
          ends_on: t.ends_on ?? null,
          next_term_begins: t.next_term_begins ?? null,
        }))
        .sort((a, b) => {
          const order = { first: 1, second: 2, third: 3 };
          return order[a.name] - order[b.name];
        }),
    };
  });

  const currentSession = sessions.find((s) => s.is_current) ?? null;
  const currentTerm = currentSession?.terms.find((t) => t.is_current) ?? null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Academic Sessions & Terms</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Define sessions, cycle through school terms, and manage term start/end dates (Mon–Sat school calendar).
        </p>
      </div>

      <SessionManager
        sessions={sessions}
        currentSession={currentSession}
        currentTerm={currentTerm}
        todayDate={todayNigeria}
      />
    </div>
  );
}
