import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { generateParentPortalSlipHtml } from "@/lib/pdf/templates";
import { renderHtmlToPdf } from "@/lib/pdf/render";

export const runtime = "nodejs";
export const maxDuration = 60;

const slipPayloadSchema = z.object({
  admissionNumber: z.string().min(1),
  studentName: z.string().min(1),
  className: z.string().min(1),
  parentName: z.string().min(1),
  parentEmail: z.string().email(),
  parentPhone: z.string().optional().nullable(),
  temporaryPassword: z.string().min(1),
  portalUrl: z.string().min(1).optional(),
  format: z.enum(["pdf", "html"]).default("pdf"),
});

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "admin") {
    return NextResponse.json({ error: "Forbidden: Admin access required" }, { status: 403 });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = slipPayloadSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid slip payload" },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const origin = request.nextUrl.origin;
  const portalUrl = data.portalUrl || `${origin}/login/parent`;

  const html = generateParentPortalSlipHtml({
    admissionNumber: data.admissionNumber,
    studentName: data.studentName,
    className: data.className,
    parentName: data.parentName,
    parentEmail: data.parentEmail,
    parentPhone: data.parentPhone,
    temporaryPassword: data.temporaryPassword,
    portalUrl,
  });

  if (data.format === "html") {
    return new NextResponse(html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  }

  try {
    const pdfBuffer = await renderHtmlToPdf(html, {
      format: "A4",
      margin: {
        top: "10mm",
        bottom: "10mm",
        left: "10mm",
        right: "10mm",
      },
    });

    const safeFilename = `AlMuminun_Parent_Portal_Slip_${data.admissionNumber.replace(
      /[\/\\]/g,
      "_"
    )}.pdf`;

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${safeFilename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err: unknown) {
    console.error("Parent portal slip PDF render failed:", err);
    return NextResponse.json(
      {
        error: "Failed to render Parent Portal Slip PDF",
        details: err instanceof Error ? err.message : String(err),
      },
      { status: 500 }
    );
  }
}
