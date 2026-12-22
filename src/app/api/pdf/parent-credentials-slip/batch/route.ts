import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { generateBatchParentSlipsA5Html } from "@/lib/pdf/templates";
import { renderHtmlToPdf } from "@/lib/pdf/render";

export const runtime = "nodejs";
export const maxDuration = 60;

const batchSlipSchema = z.object({
  slips: z
    .array(
      z.object({
        parentName: z.string().min(1),
        phone: z.string().min(1),
        displayEmail: z.string().optional().nullable(),
        temporaryPassword: z.string().min(1),
        children: z
          .array(
            z.object({
              fullName: z.string().min(1),
              admissionNumber: z.string().min(1),
              className: z.string().min(1),
              program: z.string().optional().nullable(),
            })
          )
          .min(1),
      })
    )
    .min(1)
    .max(250),
  portalUrl: z.string().min(1).optional(),
  format: z.enum(["pdf", "html"]).default("pdf"),
});

/**
 * Admin-only batch renderer producing A4 portrait sheets with 2 crisp A5
 * landscape Parent Portal Login Slips per page separated by a dashed cut line.
 */
export async function POST(request: NextRequest) {
  await requireRole(["admin"]);

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = batchSlipSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid batch slip payload" },
      { status: 400 }
    );
  }

  const portalUrl =
    parsed.data.portalUrl ?? `${request.nextUrl.origin}/login/parent`;

  const html = generateBatchParentSlipsA5Html(parsed.data.slips, {
    portalUrl,
  });

  if (parsed.data.format === "html") {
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
        top: "0mm",
        bottom: "0mm",
        left: "0mm",
        right: "0mm",
      },
    });

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="AlMuminun_Parent_Slips_A5_Batch_${parsed.data.slips.length}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err: unknown) {
    console.error("Batch A5 parent slips PDF render failed:", err);
    return NextResponse.json(
      {
        error: "Failed to render batch A5 parent slips PDF",
        details: err instanceof Error ? err.message : String(err),
      },
      { status: 500 }
    );
  }
}
