import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import {
  buildResolvedReportSignatures,
  DEFAULT_SECTION_LAYOUTS,
  REPORT_SIGNATURES_BUCKET,
  selectEffectiveSignatory,
  resolveSignatureReferenceDate,
  type ReportSignatoryRow,
  type ReportSignatureLayoutRow,
  type ResolvedReportSignatures,
  type SignatoryRoleKey,
  type SignatureSectionKey,
  type SignatureSlotRoleKey,
} from "./signatures";

/**
 * Trusted server-only client for reading private `report-signatures` metadata
 * and downloading PNG bytes to embed as data URIs at render time.
 * NEVER expose storage URLs, signed URLs, or this client to the browser.
 */
export function getSignatureServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createSupabaseAdminClient<Database>(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

/**
 * Downloads a private PNG from `report-signatures` and returns a base64 data URI.
 * Returns null if the bucket or object does not exist.
 */
export async function downloadSignatureAsDataUri(
  storagePath: string
): Promise<string | null> {
  const admin = getSignatureServiceClient();
  if (!admin) return null;
  try {
    const { data, error } = await admin.storage
      .from(REPORT_SIGNATURES_BUCKET)
      .download(storagePath);
    if (error || !data) return null;
    const arrayBuffer = await data.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString("base64");
    return `data:image/png;base64,${base64}`;
  } catch {
    return null;
  }
}

/**
 * Resolves the section-specific signatures, stamp, labels, and settings for a
 * class report card batch entirely on the server.
 *
 * Gracefully degrades if Migration 029 has not yet been applied.
 */
export async function resolveReportSignaturesForClass(params: {
  academicSection: string | null | undefined;
  isPublished: boolean;
  publishedAt: string | null;
  termEndsOn: string | null;
}): Promise<ResolvedReportSignatures> {
  const admin = getSignatureServiceClient();

  let stampFillSignAndDate = true;
  let signaturesRequirePublished = true;
  let layouts: ReportSignatureLayoutRow[] = Object.values(DEFAULT_SECTION_LAYOUTS);
  let signatories: ReportSignatoryRow[] = [];

  if (admin) {
    const [settingsRes, layoutsRes, signatoriesRes] = await Promise.all([
      admin
        .from("school_settings")
        .select("stamp_fill_sign_and_date, signatures_require_published")
        .eq("id", "default")
        .maybeSingle(),
      admin
        .from("report_signature_layout")
        .select("section_key, left_role_key, right_role_key, show_stamp"),
      admin
        .from("report_signatories")
        .select(
          "id, role_key, label_en, label_ar, storage_path, effective_from, effective_to, is_active, uploaded_at"
        )
        .eq("is_active", true),
    ]);

    if (!settingsRes.error && settingsRes.data) {
      if (typeof settingsRes.data.stamp_fill_sign_and_date === "boolean") {
        stampFillSignAndDate = settingsRes.data.stamp_fill_sign_and_date;
      }
      if (typeof settingsRes.data.signatures_require_published === "boolean") {
        signaturesRequirePublished = settingsRes.data.signatures_require_published;
      }
    }

    if (!layoutsRes.error && layoutsRes.data && layoutsRes.data.length > 0) {
      layouts = layoutsRes.data.map((l) => ({
        section_key: l.section_key as SignatureSectionKey,
        left_role_key: (l.left_role_key as SignatureSlotRoleKey | null) ?? null,
        right_role_key: l.right_role_key as SignatureSlotRoleKey,
        show_stamp: l.show_stamp,
      }));
    }

    if (!signatoriesRes.error && signatoriesRes.data) {
      signatories = signatoriesRes.data.map((s) => ({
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
    }
  }

  // Only download PNGs needed for the effective signatories of this section/term
  const refDate = resolveSignatureReferenceDate({
    publishedAt: params.isPublished ? params.publishedAt : null,
    termEndsOn: params.termEndsOn,
  });

  const pathsToLoad = new Set<string>();
  const rolesToCheck: SignatoryRoleKey[] = [
    "principal",
    "headmistress",
    "hod_quran",
    "school_stamp",
  ];
  for (const role of rolesToCheck) {
    const row = selectEffectiveSignatory(signatories, role, refDate);
    if (row?.storage_path) {
      pathsToLoad.add(row.storage_path);
    }
  }

  const imageDataUriByPath = new Map<string, string>();
  if (pathsToLoad.size > 0) {
    const entries = await Promise.all(
      Array.from(pathsToLoad).map(async (p) => [p, await downloadSignatureAsDataUri(p)] as const)
    );
    for (const [p, uri] of entries) {
      if (uri) imageDataUriByPath.set(p, uri);
    }
  }

  return buildResolvedReportSignatures({
    academicSection: params.academicSection,
    isPublished: params.isPublished,
    publishedAt: params.publishedAt,
    termEndsOn: params.termEndsOn,
    signaturesRequirePublished,
    stampFillSignAndDate,
    layouts,
    signatories,
    imageDataUriByPath,
  });
}
