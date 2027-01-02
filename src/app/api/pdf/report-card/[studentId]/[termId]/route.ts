import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getStudentReportCardData } from "@/lib/reports/actions";
import { generateReportCardHtml } from "@/lib/pdf/templates";
import { renderHtmlToPdf } from "@/lib/pdf/render";
import { getCachedPdf, storeCachedPdf } from "@/lib/pdf/storage";
import { getCanonicalSchoolIdentity } from "@/lib/settings/school-identity.server";

export const runtime = "nodejs";
export const maxDuration = 60;

interface RouteParams {
  params: Promise<{
    studentId: string;
    termId: string;
  }>;
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  const { studentId, termId } = await params;
  const supabase = await createClient();

  // 1. Verify authenticated user
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // 2. Fetch user profile
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, role")
    .eq("id", user.id)
    .single();

  if (!profile) {
    return NextResponse.json({ error: "Profile not found" }, { status: 403 });
  }

  // 3. Fetch student and class record
  const { data: student } = await supabase
    .from("students")
    .select("id, class_id, full_name, admission_number")
    .eq("id", studentId)
    .single();

  if (!student) {
    return NextResponse.json({ error: "Student not found" }, { status: 404 });
  }

  if (!student.class_id) {
    return NextResponse.json({ error: "Student is not assigned to a class" }, { status: 400 });
  }

  // 4. Role Authorization & Result Restriction Checks (enforced BEFORE cache or generation)
  let enforceParentGates = profile.role === "parent";

  if (profile.role === "teacher") {
    // Teachers have unchanged access for classes they form-master or teach in this term.
    // If a teacher is accessing a child outside their assigned classes (e.g. as a staff-parent),
    // enforce the same parent linkage, publish, and restriction gates.
    const [{ data: fmRow }, { data: stRow }] = await Promise.all([
      supabase
        .from("class_teachers")
        .select("id")
        .eq("teacher_id", user.id)
        .eq("class_id", student.class_id)
        .eq("term_id", termId)
        .maybeSingle(),
      supabase
        .from("teacher_subject_assignments")
        .select("id")
        .eq("teacher_id", user.id)
        .eq("class_id", student.class_id)
        .eq("term_id", termId)
        .limit(1)
        .maybeSingle(),
    ]);

    if (!fmRow && !stRow) {
      enforceParentGates = true;
    }
  } else if (profile.role !== "admin" && profile.role !== "parent") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (enforceParentGates) {
    // Check linkage in parent_students
    const { data: link } = await supabase
      .from("parent_students")
      .select("id")
      .eq("parent_id", user.id)
      .eq("student_id", studentId)
      .maybeSingle();

    if (!link) {
      return NextResponse.json(
        { error: "Forbidden: You are not authorized to view this student's records." },
        { status: 403 }
      );
    }

    // Check active result access restriction BEFORE publish or PDF cache
    const { data: activeRestrictions } = await supabase.rpc(
      "get_parent_student_restrictions",
      { p_student_id: studentId }
    );
    const termRestriction = (activeRestrictions ?? []).find(
      (r) => r.term_id === termId
    );
    if (termRestriction) {
      return NextResponse.json(
        {
          error: "Results for this term are currently unavailable.",
          reason: termRestriction.reason,
          restricted: true,
        },
        {
          status: 403,
          headers: { "Cache-Control": "private, no-store" },
        }
      );
    }

    // Check publication gate: must be published
    const { data: statusRow } = await supabase
      .from("class_term_status")
      .select("status")
      .eq("class_id", student.class_id)
      .eq("term_id", termId)
      .maybeSingle();

    if (!statusRow || statusRow.status !== "published") {
      return NextResponse.json(
        { error: "Results for this term have not yet been published by the administration." },
        { status: 403 }
      );
    }
  }

  // 5. Determine audience & visibility flags:
  //    - Parents (and staff-parents outside their taught classes) ALWAYS have Position & Attendance blanked.
  //    - Admins/staff may toggle via ?showPosition=0|1 and ?showAttendance=0|1 (default ON).
  const audience: "staff" | "parent" = enforceParentGates ? "parent" : "staff";
  const showPosition =
    audience === "parent"
      ? false
      : request.nextUrl.searchParams.get("showPosition") !== "0";
  const showAttendance =
    audience === "parent"
      ? false
      : request.nextUrl.searchParams.get("showAttendance") !== "0";

  // Separate cache keys guarantee parents NEVER receive an admin-cached PDF.
  // `_parent_v2.pdf` supersedes any previously cached empty parent PDFs caused
  // by parent RLS filtering `teacher_subject_assignments`.
  const isDefaultStaffFlags =
    audience === "staff" && showPosition && showAttendance;
  const cacheKey =
    audience === "parent"
      ? `${studentId}_${termId}_parent_v2.pdf`
      : isDefaultStaffFlags
        ? `${studentId}_${termId}.pdf`
        : null;

  const safeFilename = `AlMuminun_Report_${student.admission_number.replace(/[\/\\]/g, "_")}.pdf`;

  if (cacheKey) {
    const cached = await getCachedPdf("report-cards", cacheKey);
    if (cached) {
      return new NextResponse(new Uint8Array(cached), {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${safeFilename}"`,
          "Cache-Control": "private, no-store",
          "X-PDF-Source": "cache",
        },
      });
    }
  }

  // 6. Gather calculation data for student
  //    For parents, all authorization gates (linkage, fee restriction, and
  //    published status) have ALREADY been enforced above. Use the trusted
  //    server-only reader so parent RLS on `teacher_subject_assignments` does
  //    not silently produce "0 SUBJECTS" on published parent PDFs.
  const reportData = await getStudentReportCardData(
    studentId,
    student.class_id,
    termId,
    { useServiceRole: audience === "parent" }
  );
  if (!reportData) {
    return NextResponse.json({ error: "Report card data unavailable" }, { status: 404 });
  }

  // 7. Generate HTML & render headless PDF
  try {
    const schoolIdentity = await getCanonicalSchoolIdentity();
    const html = generateReportCardHtml({
      classInfo: reportData.classInfo,
      student: reportData.student,
      schoolIdentity,
      audience,
      showPosition,
      showAttendance,
    });

    const pdfBuffer = await renderHtmlToPdf(html, {
      format: "A4",
      margin: {
        top: "8mm",
        bottom: "8mm",
        left: "8mm",
        right: "8mm",
      },
    });

    // Store in storage cache before returning in serverless runtime
    if (cacheKey) {
      await storeCachedPdf("report-cards", cacheKey, pdfBuffer);
    }

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${safeFilename}"`,
        "Cache-Control": "private, no-store",
        "X-PDF-Source": "generated",
      },
    });
  } catch (renderError) {
    console.error("PDF rendering failed:", renderError);
    return NextResponse.json(
      { error: "Failed to render PDF document. Please try again or contact support." },
      { status: 500 }
    );
  }
}
