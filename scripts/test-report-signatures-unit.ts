/**
 * Offline unit & contract tests for Report Card Section-Specific Signatures,
 * Composed School Stamp, Effective-Date Versioning & Migration 029.
 *
 * Zero database writes.
 * Run: npx tsx scripts/test-report-signatures-unit.ts
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  buildResolvedReportSignatures,
  DEFAULT_SECTION_LAYOUTS,
  mapAcademicSectionToSignatureSection,
  selectEffectiveSignatory,
  type ReportSignatoryRow,
} from "../src/lib/reports/signatures";
import { computeClassReportCards } from "../src/lib/reports/engine";
import { getMissingReportFields } from "../src/lib/reports/missing-fields";
import { generateReportCardHtml } from "../src/lib/pdf/templates";

let passed = 0;

function test(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    console.error(`  FAIL  ${name}`);
    throw err;
  }
}

console.log("=== Report Card Signatures & Stamp Unit Tests ===");

const FAKE_IMG = new Map<string, string>([
  ["v1/signature_principal.png", "data:image/png;base64,PRINCIPAL_V1"],
  ["v1/signature_headmistress.png", "data:image/png;base64,HEADMISTRESS_V1"],
  ["v1/signature_hod_quran.png", "data:image/png;base64,HOD_V1"],
  ["v2/signature_hod_quran.png", "data:image/png;base64,HOD_V2"],
  ["v1/stamp_school.png", "data:image/png;base64,STAMP_V1"],
]);

const BASE_SIGNATORIES: ReportSignatoryRow[] = [
  {
    id: "sig-p1",
    role_key: "principal",
    label_en: "PRINCIPAL'S SIGNATURE",
    label_ar: "توقيع العميد",
    storage_path: "v1/signature_principal.png",
    effective_from: "2026-01-01",
    effective_to: null,
    is_active: true,
    uploaded_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "sig-hm1",
    role_key: "headmistress",
    label_en: "HEADMISTRESS'S SIGNATURE",
    label_ar: "توقيع المديرة",
    storage_path: "v1/signature_headmistress.png",
    effective_from: "2026-01-01",
    effective_to: null,
    is_active: true,
    uploaded_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "sig-hod1",
    role_key: "hod_quran",
    label_en: "HOD DAARUL-QUR'AN SIGNATURE",
    label_ar: "توقيع رئيس قسم دار القرآن",
    storage_path: "v1/signature_hod_quran.png",
    effective_from: "2026-01-01",
    effective_to: "2026-12-31",
    is_active: true,
    uploaded_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "sig-hod2",
    role_key: "hod_quran",
    label_en: "HOD DAARUL-QUR'AN SIGNATURE",
    label_ar: "توقيع رئيس قسم دار القرآن",
    storage_path: "v2/signature_hod_quran.png",
    effective_from: "2027-01-01",
    effective_to: null,
    is_active: true,
    uploaded_at: "2027-01-01T00:00:00Z",
  },
  {
    id: "sig-stamp1",
    role_key: "school_stamp",
    label_en: "OFFICIAL SCHOOL STAMP",
    label_ar: "الختم الرسمي للمدرسة",
    storage_path: "v1/stamp_school.png",
    effective_from: "2026-01-01",
    effective_to: null,
    is_active: true,
    uploaded_at: "2026-01-01T00:00:00Z",
  },
];

const LAYOUTS = Object.values(DEFAULT_SECTION_LAYOUTS);

function makeSampleHtml(section: "primary" | "jss" | "sss" | "daarul_quran", isPublished: boolean, publishedAt: string | null) {
  const sig = buildResolvedReportSignatures({
    academicSection: section,
    isPublished,
    publishedAt,
    termEndsOn: "2026-12-18",
    signaturesRequirePublished: true,
    stampFillSignAndDate: true,
    layouts: LAYOUTS,
    signatories: BASE_SIGNATORIES,
    imageDataUriByPath: FAKE_IMG,
  });
  const calc = computeClassReportCards(
    {
      classId: "cls-1",
      className: section === "primary" ? "Primary 4" : section === "daarul_quran" ? "Circle 1" : "SSS 1",
      academicSection: section,
      termId: "term-1",
      termName: "first",
      sessionLabel: "2026/2027",
      nextTermBegins: "2027-01-11",
      publishedAt,
      signatures: sig,
    },
    [
      {
        studentId: "stu-1",
        admissionNumber: "ALM/2026/0001",
        fullName: "Test Student",
        formTeacherRemark: "Good work",
        adminComment: "Promoted",
        attendancePresent: 80,
        attendanceTotalDays: 83,
        subjects: [],
      },
    ]
  );
  return { sig, html: generateReportCardHtml({ classInfo: calc, student: calc.students[0] }) };
}

test("Section mapping maps primary->primary_nursery, jss/sss->secondary, daarul_quran->daarul_quran, unknown->null", () => {
  assert.equal(mapAcademicSectionToSignatureSection("primary"), "primary_nursery");
  assert.equal(mapAcademicSectionToSignatureSection("jss"), "secondary");
  assert.equal(mapAcademicSectionToSignatureSection("sss"), "secondary");
  assert.equal(mapAcademicSectionToSignatureSection("daarul_quran"), "daarul_quran");
  assert.equal(mapAcademicSectionToSignatureSection("unknown_section"), null);
  assert.equal(mapAcademicSectionToSignatureSection(null), null);
});

test("Primary shows Headmistress on left, Date in middle, Principal + stamp on right; teacher & placeholder removed", () => {
  const { html } = makeSampleHtml("primary", true, "2026-12-18T12:00:00Z");
  assert.ok(html.includes("HEADMISTRESS&#39;S SIGNATURE"));
  assert.ok(html.includes("توقيع المديرة"));
  assert.ok(html.includes("HEADMISTRESS_V1"));
  assert.ok(html.includes("PRINCIPAL&#39;S SIGNATURE"));
  assert.ok(html.includes("توقيع العميد"));
  assert.ok(html.includes("PRINCIPAL_V1"));
  assert.ok(html.includes("STAMP_V1"));
  assert.ok(html.includes("18/12/2026"));
  assert.equal(html.includes("TEACHER'S SIGNATURE"), false);
  assert.equal(html.includes("Official Stamp</div>"), false);
});

test("Secondary (JSS & SSS) shows empty left column, Date in middle, Principal + stamp on right", () => {
  for (const sec of ["jss", "sss"] as const) {
    const { sig, html } = makeSampleHtml(sec, true, "2026-12-18T12:00:00Z");
    assert.equal(sig.leftSlot, null);
    assert.equal(html.includes("HEADMISTRESS"), false);
    assert.equal(html.includes("HOD DAARUL"), false);
    assert.equal(html.includes("TEACHER'S SIGNATURE"), false);
    assert.ok(html.includes("PRINCIPAL_V1"));
    assert.ok(html.includes("STAMP_V1"));
  }
});

test("Daarul-Qur'an shows HOD on left, Date in middle, Principal + stamp on right", () => {
  const { html } = makeSampleHtml("daarul_quran", true, "2026-12-18T12:00:00Z");
  assert.ok(html.includes("HOD DAARUL-QUR&#39;AN SIGNATURE"));
  assert.ok(html.includes("توقيع رئيس قسم دار القرآن"));
  assert.ok(html.includes("HOD_V1"));
  assert.ok(html.includes("PRINCIPAL_V1"));
  assert.ok(html.includes("STAMP_V1"));
  assert.equal(html.includes("TEACHER'S SIGNATURE"), false);
});

test("Unmappable class gets no signatures and produces a warning", () => {
  const sig = buildResolvedReportSignatures({
    academicSection: "weird_custom_section",
    isPublished: true,
    publishedAt: "2026-12-18T12:00:00Z",
    termEndsOn: "2026-12-18",
    signaturesRequirePublished: true,
    stampFillSignAndDate: true,
    layouts: LAYOUTS,
    signatories: BASE_SIGNATORIES,
    imageDataUriByPath: FAKE_IMG,
  });
  assert.equal(sig.sectionKey, null);
  assert.equal(sig.leftSlot, null);
  assert.equal(sig.rightSlot, null);
  assert.equal(sig.showStamp, false);
  assert.ok(sig.warnings.length > 0);

  const missing = getMissingReportFields({
    academicSection: "primary",
    nextTermBegins: "2027-01-11",
    students: [],
    signatures: sig,
  });
  assert.ok(missing.some((m) => m.key === "report_signatures"));
});

test("Unpublished results show empty signature lines and no stamp when signatures_require_published is true", () => {
  const { sig, html } = makeSampleHtml("primary", false, null);
  assert.equal(sig.showImages, false);
  assert.equal(sig.leftSlot?.imageDataUri, null);
  assert.equal(sig.rightSlot?.imageDataUri, null);
  assert.equal(sig.stampDataUri, null);
  assert.equal(html.includes("HEADMISTRESS_V1"), false);
  assert.equal(html.includes("PRINCIPAL_V1"), false);
  assert.equal(html.includes("STAMP_V1"), false);
});

test("Replacing HOD signature does NOT change a previously published term's reprint", () => {
  const oldTermHod = selectEffectiveSignatory(BASE_SIGNATORIES, "hod_quran", "2026-12-18");
  const newTermHod = selectEffectiveSignatory(BASE_SIGNATORIES, "hod_quran", "2027-04-02");
  assert.equal(oldTermHod?.storage_path, "v1/signature_hod_quran.png");
  assert.equal(newTermHod?.storage_path, "v2/signature_hod_quran.png");
});

test("Missing required asset leaves slot blank with warning and NEVER falls back to another role", () => {
  const missingHodMap = new Map(FAKE_IMG);
  missingHodMap.delete("v1/signature_hod_quran.png");
  const sig = buildResolvedReportSignatures({
    academicSection: "daarul_quran",
    isPublished: true,
    publishedAt: "2026-12-18T12:00:00Z",
    termEndsOn: "2026-12-18",
    signaturesRequirePublished: true,
    stampFillSignAndDate: true,
    layouts: LAYOUTS,
    signatories: BASE_SIGNATORIES,
    imageDataUriByPath: missingHodMap,
  });
  assert.equal(sig.leftSlot?.imageDataUri, null);
  assert.equal(sig.rightSlot?.imageDataUri, "data:image/png;base64,PRINCIPAL_V1");
  assert.ok(sig.warnings.some((w) => w.includes("HOD DAARUL-QUR'AN SIGNATURE")));
});

test("Migration 029 is additive, private bucket, no-delete, Director/Admin Officer RLS only", () => {
  const sql = fs.readFileSync(
    path.join(process.cwd(), "supabase", "migrations", "029_report_signatures_and_stamp.sql"),
    "utf8"
  );
  const noComments = sql.replace(/--.*$/gm, "");
  assert.ok(sql.includes("-- DESTRUCTIVE: NO"));
  assert.equal(/\b(DROP|TRUNCATE|DELETE\s+FROM)\b/i.test(noComments), false);
  assert.ok(sql.includes("'report-signatures', 'report-signatures', false"));
  assert.ok(sql.includes("REVOKE DELETE ON public.report_signatories"));
  assert.ok(sql.includes("trg_prevent_report_signatories_delete"));
  assert.ok(sql.includes("public.can_manage_result_restrictions()"));
  assert.ok(sql.includes("public.is_director()"));
  assert.ok(sql.includes("stamp_fill_sign_and_date"));
  assert.ok(sql.includes("signatures_require_published"));
});

console.log(`\nAll ${passed} report signature & stamp unit tests passed.`);
