import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createClient as createDirectClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { generateAdmissionVoucherHtml } from "@/lib/pdf/templates";
import { renderHtmlToPdf } from "@/lib/pdf/render";
import { getCachedPdf, storeCachedPdf } from "@/lib/pdf/storage";

export const runtime = "nodejs";
export const maxDuration = 60;

interface RouteParams {
  params: Promise<{
    applicationId: string;
  }>;
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  const { applicationId } = await params;
  const searchParams = request.nextUrl.searchParams;
  const queryRef = searchParams.get("ref");
  const queryPhone = searchParams.get("phone");

  // Use service client to safely fetch application data
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return NextResponse.json({ error: "Server configuration missing" }, { status: 500 });
  }

  const adminClient = createDirectClient<Database>(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Check if caller is logged-in admin
  const serverSupabase = await createServerClient();
  const {
    data: { user },
  } = await serverSupabase.auth.getUser();

  let isAdmin = false;
  if (user) {
    const { data: profile } = await serverSupabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();
    if (profile?.role === "admin") {
      isAdmin = true;
    }
  }

  // Fetch application record (can search by UUID or reference_number)
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(applicationId);
  let query = adminClient.from("applications").select("*");

  if (isUuid) {
    query = query.eq("id", applicationId);
  } else {
    query = query.eq("reference_number", applicationId);
  }

  const { data: app, error } = await query.single();
  if (error || !app) {
    return NextResponse.json({ error: "Application not found" }, { status: 404 });
  }

  // Authorization check for non-admin callers
  if (!isAdmin) {
    if (queryPhone && app.parent_phone.replace(/\D/g, "") !== queryPhone.replace(/\D/g, "")) {
      return NextResponse.json({ error: "Verification failed: Incorrect phone number" }, { status: 403 });
    }
    if (queryRef && app.reference_number !== queryRef) {
      return NextResponse.json({ error: "Verification failed: Incorrect reference number" }, { status: 403 });
    }
  }

  // Check cached PDF
  const cacheKey = `${app.id}.pdf`;
  const cached = await getCachedPdf("admission-vouchers", cacheKey);
  const safeFilename = `AlMuminun_Admission_Voucher_${app.reference_number.replace(/[\/\\]/g, "_")}.pdf`;

  if (cached) {
    return new NextResponse(new Uint8Array(cached), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${safeFilename}"`,
        "X-PDF-Source": "cache",
      },
    });
  }

  // Generate HTML & render PDF
  try {
    const html = generateAdmissionVoucherHtml({
      referenceNumber: app.reference_number,
      studentFullName: app.student_full_name,
      dateOfBirth: app.date_of_birth,
      gender: app.gender,
      applyingForSection: app.applying_for_section,
      applyingForGrade: app.applying_for_grade,
      parentFullName: app.parent_full_name,
      parentPhone: app.parent_phone,
      parentEmail: app.parent_email,
      residentialAddress: app.residential_address,
      previousSchool: app.previous_school,
      createdAt: app.created_at,
    });

    const pdfBuffer = await renderHtmlToPdf(html, {
      format: "A4",
      margin: {
        top: "10mm",
        bottom: "10mm",
        left: "10mm",
        right: "10mm",
      },
    });

    await storeCachedPdf("admission-vouchers", cacheKey, pdfBuffer);

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${safeFilename}"`,
        "X-PDF-Source": "generated",
      },
    });
  } catch (renderError) {
    console.error("Admission Voucher PDF rendering failed:", renderError);
    return NextResponse.json(
      { error: "Failed to render PDF voucher." },
      { status: 500 }
    );
  }
}
