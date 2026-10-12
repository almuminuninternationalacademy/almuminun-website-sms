import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

function getServiceSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient<Database>(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

/**
 * Retrieve cached PDF buffer from Supabase Storage if it exists.
 */
export async function getCachedPdf(bucket: "report-cards" | "admission-vouchers", filePath: string): Promise<Buffer | null> {
  const supabase = getServiceSupabase();
  if (!supabase) return null;

  try {
    const { data, error } = await supabase.storage.from(bucket).download(filePath);
    if (error || !data) {
      return null;
    }
    const arrayBuffer = await data.arrayBuffer();
    return Buffer.from(arrayBuffer);
  } catch {
    return null;
  }
}

/**
 * Upload and cache generated PDF buffer to Supabase Storage.
 */
export async function storeCachedPdf(
  bucket: "report-cards" | "admission-vouchers",
  filePath: string,
  buffer: Buffer
): Promise<boolean> {
  const supabase = getServiceSupabase();
  if (!supabase) return false;

  try {
    const { error } = await supabase.storage.from(bucket).upload(filePath, buffer, {
      contentType: "application/pdf",
      upsert: true,
    });
    return !error;
  } catch {
    return false;
  }
}

/**
 * Invalidate a cached PDF so future downloads re-render fresh data.
 */
export async function invalidatePdfCache(
  bucket: "report-cards" | "admission-vouchers",
  filePath: string
): Promise<boolean> {
  const supabase = getServiceSupabase();
  if (!supabase) return false;

  try {
    const { error } = await supabase.storage.from(bucket).remove([filePath]);
    return !error;
  } catch {
    return false;
  }
}
