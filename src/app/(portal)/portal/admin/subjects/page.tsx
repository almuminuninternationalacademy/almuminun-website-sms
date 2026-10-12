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

  // Query master catalog subjects
  const { data: rawSubjects } = await supabase
    .from("subjects")
    .select("id, name, abbreviation")
    .order("name", { ascending: true });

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
