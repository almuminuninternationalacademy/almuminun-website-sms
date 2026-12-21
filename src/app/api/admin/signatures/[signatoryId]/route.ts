import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getSignatureServiceClient } from "@/lib/reports/signatures.server";
import { REPORT_SIGNATURES_BUCKET } from "@/lib/reports/signatures";

export const runtime = "nodejs";

function isAuthorizedSignatureManager(
  profile: { role: string; job_title?: string | null } | null
): boolean {
  if (!profile || profile.role !== "admin") return false;
  const title = (profile.job_title ?? "").trim().toLowerCase();
  return title === "director" || title === "administration officer";
}

interface RouteParams {
  params: Promise<{ signatoryId: string }>;
}

/**
 * Admin-only authenticated preview route for private `report-signatures` PNGs.
 * Streams raw PNG bytes to Director / Administration Officer ONLY — never
 * exposes storage URLs or signed URLs to the browser.
 */
export async function GET(_request: NextRequest, { params }: RouteParams) {
  const { signatoryId } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, job_title")
    .eq("id", user.id)
    .single();

  if (!isAuthorizedSignatureManager(profile)) {
    return NextResponse.json(
      { error: "Forbidden: Only Director and Administration Officer can view signature assets." },
      { status: 403 }
    );
  }

  const admin = getSignatureServiceClient();
  if (!admin) {
    return NextResponse.json({ error: "Storage service unavailable" }, { status: 503 });
  }

  const { data: row, error: rowErr } = await admin
    .from("report_signatories")
    .select("storage_path")
    .eq("id", signatoryId)
    .single();

  if (rowErr || !row) {
    return NextResponse.json({ error: "Signatory not found" }, { status: 404 });
  }

  const { data: blob, error: dlErr } = await admin.storage
    .from(REPORT_SIGNATURES_BUCKET)
    .download(row.storage_path);

  if (dlErr || !blob) {
    return NextResponse.json({ error: "Signature asset file not uploaded yet" }, { status: 404 });
  }

  const buffer = Buffer.from(await blob.arrayBuffer());
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
