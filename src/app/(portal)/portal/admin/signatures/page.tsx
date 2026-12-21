import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getTodayNigeriaDate } from "@/lib/academic/school-days";
import {
  DEFAULT_SECTION_LAYOUTS,
  type ReportSignatoryRow,
  type ReportSignatureLayoutRow,
  type SignatoryRoleKey,
  type SignatureSectionKey,
  type SignatureSlotRoleKey,
} from "@/lib/reports/signatures";
import { ReportSignaturesManager } from "@/components/admin/report-signatures-manager";

export const metadata: Metadata = {
  title: "Report Signatures | Admin Portal",
  description:
    "Manage versioned report card signatures, official school stamp, and section-to-signatory layouts.",
};

export default async function AdminReportSignaturesPage() {
  const { profile } = await requireRole(["admin"]);
  const titleLower = (profile.job_title ?? "").trim().toLowerCase();
  const isDirector = titleLower === "director";
  const isAuthorized = isDirector || titleLower === "administration officer";

  if (!isAuthorized) {
    notFound();
  }

  const supabase = await createClient();
  const todayIso = getTodayNigeriaDate();

  const [signatoriesRes, layoutsRes, settingsRes] = await Promise.all([
    supabase
      .from("report_signatories")
      .select(
        "id, role_key, label_en, label_ar, storage_path, effective_from, effective_to, is_active, uploaded_at"
      )
      .order("effective_from", { ascending: false })
      .order("uploaded_at", { ascending: false }),
    supabase
      .from("report_signature_layout")
      .select("section_key, left_role_key, right_role_key, show_stamp"),
    supabase
      .from("school_settings")
      .select("stamp_fill_sign_and_date, signatures_require_published")
      .eq("id", "default")
      .maybeSingle(),
  ]);

  const migrationPending = Boolean(
    signatoriesRes.error || layoutsRes.error
  );

  const signatories: ReportSignatoryRow[] = (signatoriesRes.data ?? []).map((s) => ({
    id: s.id,
    role_key: s.role_key as SignatoryRoleKey,
    label_en: s.label_en,
    label_ar: s.label_ar,
    storage_path: s.storage_path,
    effective_from: s.effective_from,
    effective_to: s.effective_to,
    is_active: s.is_active,
    uploaded_at: s.uploaded_at,
  }));

  const layouts: ReportSignatureLayoutRow[] =
    layoutsRes.data && layoutsRes.data.length > 0
      ? layoutsRes.data.map((l) => ({
          section_key: l.section_key as SignatureSectionKey,
          left_role_key: (l.left_role_key as SignatureSlotRoleKey | null) ?? null,
          right_role_key: l.right_role_key as SignatureSlotRoleKey,
          show_stamp: l.show_stamp,
        }))
      : Object.values(DEFAULT_SECTION_LAYOUTS);

  const settings = {
    stampFillSignAndDate:
      settingsRes.data?.stamp_fill_sign_and_date ?? true,
    signaturesRequirePublished:
      settingsRes.data?.signatures_require_published ?? true,
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Report Signatures</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Manage private signature PNGs, the official school stamp, and section-specific report card layouts.
        </p>
      </div>

      <ReportSignaturesManager
        signatories={signatories}
        layouts={layouts}
        settings={settings}
        isDirector={isDirector}
        todayIso={todayIso}
        migrationPending={migrationPending}
      />
    </div>
  );
}
