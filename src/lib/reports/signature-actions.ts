"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getSignatureServiceClient } from "@/lib/reports/signatures.server";
import {
  REPORT_SIGNATURES_BUCKET,
  replaceSignatorySchema,
  updateSignatureLayoutSchema,
  updateSignatureSettingsSchema,
  type UpdateSignatureLayoutInput,
  type UpdateSignatureSettingsInput,
} from "@/lib/reports/signatures";

export interface SignatureActionResult {
  success?: boolean;
  error?: string;
}

function isDirectorTitle(jobTitle: string | null | undefined): boolean {
  return (jobTitle ?? "").trim().toLowerCase() === "director";
}

function isSignatureManagerTitle(jobTitle: string | null | undefined): boolean {
  const t = (jobTitle ?? "").trim().toLowerCase();
  return t === "director" || t === "administration officer";
}

function subtractOneDayIso(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

/**
 * Upload a new versioned PNG for a signatory role (`principal`, `headmistress`,
 * `hod_quran`, `school_stamp`). Never deletes prior objects or rows — closes
 * `effective_to` on the previous active row and inserts a new row.
 */
export async function uploadReplaceSignatoryAction(
  formData: FormData
): Promise<SignatureActionResult> {
  const { user, profile } = await requireRole(["admin"]);
  if (!isSignatureManagerTitle(profile.job_title)) {
    return {
      error: "Unauthorized: Only Director or Administration Officer can manage report signatures.",
    };
  }

  const parsed = replaceSignatorySchema.safeParse({
    roleKey: formData.get("roleKey"),
    labelEn: formData.get("labelEn"),
    labelAr: formData.get("labelAr"),
    effectiveFrom: formData.get("effectiveFrom"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid signatory details." };
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Please choose a PNG image file to upload." };
  }

  if (file.size > 2 * 1024 * 1024) {
    return { error: "PNG file must be 2 MB or smaller." };
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const isPngMagic =
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47;
  if (!isPngMagic) {
    return { error: "Only transparent PNG files are supported." };
  }

  const { roleKey, labelEn, labelAr, effectiveFrom } = parsed.data;
  const admin = getSignatureServiceClient();
  if (!admin) {
    return { error: "Storage service is not configured on this server." };
  }

  const versionStamp = Date.now();
  const storagePath = `v${versionStamp}/${roleKey}.png`;

  const { error: uploadErr } = await admin.storage
    .from(REPORT_SIGNATURES_BUCKET)
    .upload(storagePath, bytes, {
      contentType: "image/png",
      upsert: false,
    });

  if (uploadErr) {
    return { error: `Upload failed: ${uploadErr.message}` };
  }

  const supabase = await createClient();

  // Close effective_to on any currently open active row for this role (no delete!)
  const { data: openRows } = await supabase
    .from("report_signatories")
    .select("id, effective_from")
    .eq("role_key", roleKey)
    .eq("is_active", true)
    .is("effective_to", null);

  const dayBefore = subtractOneDayIso(effectiveFrom);
  for (const prev of openRows ?? []) {
    const closeDate = dayBefore >= prev.effective_from ? dayBefore : prev.effective_from;
    await supabase
      .from("report_signatories")
      .update({ effective_to: closeDate })
      .eq("id", prev.id);
  }

  const { error: insertErr } = await supabase.from("report_signatories").insert({
    role_key: roleKey,
    label_en: labelEn,
    label_ar: labelAr,
    storage_path: storagePath,
    effective_from: effectiveFrom,
    effective_to: null,
    is_active: true,
    uploaded_by: user.id,
  });

  if (insertErr) {
    return { error: insertErr.message || "Failed to record new signatory version." };
  }

  revalidatePath("/portal/admin/signatures");
  revalidatePath("/portal/admin/reports", "layout");
  return { success: true };
}

/**
 * Update section-to-signatory mapping (Director ONLY).
 */
export async function updateSignatureLayoutAction(
  input: UpdateSignatureLayoutInput
): Promise<SignatureActionResult> {
  const { user, profile } = await requireRole(["admin"]);
  if (!isDirectorTitle(profile.job_title)) {
    return {
      error: "Unauthorized: Only the Director can edit section-to-signatory mappings.",
    };
  }

  const parsed = updateSignatureLayoutSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid section layout." };
  }

  const { sectionKey, leftRoleKey, rightRoleKey, showStamp } = parsed.data;
  const supabase = await createClient();

  const { error } = await supabase
    .from("report_signature_layout")
    .update({
      left_role_key: leftRoleKey,
      right_role_key: rightRoleKey,
      show_stamp: showStamp,
      updated_by: user.id,
      updated_at: new Date().toISOString(),
    })
    .eq("section_key", sectionKey);

  if (error) {
    return { error: error.message || "Failed to update section layout." };
  }

  revalidatePath("/portal/admin/signatures");
  revalidatePath("/portal/admin/reports", "layout");
  return { success: true };
}

/**
 * Update global signature & stamp rendering settings (Director or Admin Officer).
 */
export async function updateSignatureSettingsAction(
  input: UpdateSignatureSettingsInput
): Promise<SignatureActionResult> {
  const { user, profile } = await requireRole(["admin"]);
  if (!isSignatureManagerTitle(profile.job_title)) {
    return {
      error: "Unauthorized: Only Director or Administration Officer can update signature settings.",
    };
  }

  const parsed = updateSignatureSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid settings." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("school_settings")
    .update({
      stamp_fill_sign_and_date: parsed.data.stampFillSignAndDate,
      signatures_require_published: parsed.data.signaturesRequirePublished,
      updated_by: user.id,
      updated_at: new Date().toISOString(),
    })
    .eq("id", "default");

  if (error) {
    return { error: error.message || "Failed to update signature settings." };
  }

  revalidatePath("/portal/admin/signatures");
  revalidatePath("/portal/admin/reports", "layout");
  return { success: true };
}
