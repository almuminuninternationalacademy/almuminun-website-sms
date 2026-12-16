import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { SubjectCatalogManager } from "@/components/admin/subject-catalog-manager";

export const metadata: Metadata = {
  title: "Subject Catalog & Section Offerings | Al-Muminun School",
  description: "Manage global catalog subjects and per-section subject offerings.",
};

export default async function AdminSubjectsPage() {
  const { profile } = await requireRole(["admin"]);
  const supabase = await createClient();

  // Query master catalog subjects (graceful fallback if migration 023 name_ar is not yet applied)
  let rawSubjects: Array<{
    id: string;
    name: string;
    abbreviation: string;
    name_ar: string | null;
  }> = [];

  const subjectsRes = await supabase
    .from("subjects")
    .select("id, name, abbreviation, name_ar")
    .order("name", { ascending: true });

  if (subjectsRes.error && subjectsRes.error.message.includes("name_ar")) {
    const fallback = await supabase
      .from("subjects")
      .select("id, name, abbreviation")
      .order("name", { ascending: true });
    rawSubjects = (fallback.data ?? []).map((s) => ({ ...s, name_ar: null }));
  } else {
    rawSubjects = subjectsRes.data ?? [];
  }

  const nameArBySubjectId = new Map<string, string | null>(
    rawSubjects.map((s) => [s.id, s.name_ar ?? null])
  );

  // Query section-specific offerings
  const { data: rawOfferings } = await supabase
    .from("section_subjects")
    .select(`
      id,
      code,
      is_active,
      academic_section,
      subject_id,
      subjects (
        name,
        abbreviation
      )
    `)
    .order("code", { ascending: true });

  // Type assertions to ensure clean props
  type RawOfferingType = NonNullable<typeof rawOfferings>[number];
  const offerings = (rawOfferings ?? []).map((o: RawOfferingType) => ({
    id: o.id,
    code: o.code,
    is_active: o.is_active,
    academic_section: o.academic_section,
    subject_id: o.subject_id,
    subjects: {
      name: (o.subjects as { name: string; abbreviation: string })?.name ?? "Unknown",
      abbreviation: (o.subjects as { name: string; abbreviation: string })?.abbreviation ?? "",
      name_ar: nameArBySubjectId.get(o.subject_id) ?? null,
    },
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Subject Catalog & Offerings</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Two-layer subject management: global master catalog pool and section-specific live offerings.
        </p>
      </div>

      <SubjectCatalogManager
        profile={profile}
        subjects={rawSubjects ?? []}
        offerings={offerings}
      />
    </div>
  );
}
