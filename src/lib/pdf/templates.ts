import fs from "fs";
import path from "path";
import {
  type StudentReportCalculation,
  formatPublishedDate,
  toArabicNumerals,
} from "@/lib/reports/engine";
import {
  formatHifzRecordDisplay,
  formatRubAsWholeHizb,
} from "@/lib/daarul-quran/hifz";
import {
  DEFAULT_SCHOOL_IDENTITY,
  type CanonicalSchoolIdentity,
} from "@/lib/settings/school-identity";
import {
  STAMP_MANIFEST,
  type ResolvedReportSignatures,
} from "@/lib/reports/signatures";

export function escapePdfHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function getLogoBase64(): string {
  try {
    const candidates = [
      path.join(process.cwd(), "public", "brand-logo.png"),
      path.join(process.cwd(), "public", "logo.png"),
    ];
    for (const p of candidates) {
      if (fs.existsSync(/*turbopackIgnore: true*/ p)) {
        const buffer = fs.readFileSync(/*turbopackIgnore: true*/ p);
        return `data:image/png;base64,${buffer.toString("base64")}`;
      }
    }
  } catch {
    // Fallback empty data uri if read fails
  }
  return "";
}

export function getCrestLogoBase64(): string {
  try {
    const crestPath = path.join(process.cwd(), "public", "crest-logo.png");
    if (fs.existsSync(/*turbopackIgnore: true*/ crestPath)) {
      const buffer = fs.readFileSync(/*turbopackIgnore: true*/ crestPath);
      return `data:image/png;base64,${buffer.toString("base64")}`;
    }
  } catch {
    // Fallback to primary brand logo if crest file is unavailable
  }
  return getLogoBase64();
}

export interface ReportCardTemplateProps {
  classInfo: {
    classId: string;
    className: string;
    academicSection: "primary" | "jss" | "sss" | "daarul_quran";
    termId: string;
    termName: string;
    sessionLabel: string;
    totalStudentsInClass: number;
    nextTermBegins: string | null;
    publishedAt?: string | null;
    signatures?: ResolvedReportSignatures;
  };
  student: StudentReportCalculation;
  schoolIdentity?: CanonicalSchoolIdentity;
  /** Parent-facing PDFs always hide Position and Attendance. Default: "staff". */
  audience?: "staff" | "parent";
  /** Optional explicit overrides for staff printing (ignored when audience === "parent"). */
  showPosition?: boolean;
  showAttendance?: boolean;
}

/**
 * Generate standalone, vector-sharp printable HTML for Al-Mu'minun Student Report Cards.
 */
export function generateReportCardHtml({
  classInfo,
  student,
  schoolIdentity = DEFAULT_SCHOOL_IDENTITY,
  audience = "staff",
  showAttendance = true,
}: ReportCardTemplateProps): string {
  const effectiveShowAttendance = audience === "parent" ? false : showAttendance;
  const logoDataUri = getLogoBase64();
  const crestLogoDataUri = getCrestLogoBase64();
  const isPrimary = classInfo.academicSection === "primary";
  const isDaarulQuran = classInfo.academicSection === "daarul_quran";
  const hifz = student.hifzRecord ?? null;
  const hifzDisplay = isDaarulQuran ? formatHifzRecordDisplay(hifz) : null;
  const hifzDeltaRub =
    hifz?.progressUnit === "hizb" &&
    hifz.hifzStartRub !== null &&
    hifz.hifzEndRub !== null &&
    hifz.hifzEndRub >= hifz.hifzStartRub
      ? hifz.hifzEndRub - hifz.hifzStartRub
      : null;
  const hifzPrevLabel =
    hifz?.progressUnit === "hizb"
      ? formatRubAsWholeHizb(hifz.hifzStartRub)
      : (hifzDisplay?.startLabel ?? "");
  const hifzThisTermLabel =
    hifz?.progressUnit === "hizb"
      ? formatRubAsWholeHizb(hifzDeltaRub)
      : (hifzDisplay?.thisTermLabel ?? "");
  const hifzTotalLabel =
    hifz?.progressUnit === "hizb"
      ? formatRubAsWholeHizb(hifz.hifzEndRub)
      : (hifzDisplay?.endLabel ?? "");
  const hifzTargetNoQ =
    hifz?.progressUnit === "hizb"
      ? formatRubAsWholeHizb(hifz.termTargetRub)
      : (hifzDisplay?.targetLabel ?? "");
  const hifzNextTargetNoQ =
    hifz?.progressUnit === "hizb"
      ? formatRubAsWholeHizb(hifz.nextTermTargetRub)
      : (hifzDisplay?.nextTermTargetLabel ?? "");

  const hifzBlockHtml = isDaarulQuran
    ? `
      <div style="margin-top: 8px; border: 1.5px solid #0f172a; background: #ffffff; font-size: 8.5px; page-break-inside: avoid;">
        <div style="background: #172554; color: #ffffff; padding: 3px 8px; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #0f172a;">
          <span style="font-weight: 800; letter-spacing: 0.4px; text-transform: uppercase;">QUR'AN MEMORIZATION REPORT</span>
          <span dir="rtl" style="font-family: 'Amiri', serif; font-weight: 700; font-size: 10.5px;">تقرير الحفظ</span>
        </div>
        <div style="display: grid; grid-template-columns: repeat(3, 1fr); border-bottom: 1px solid #0f172a; background: #f8fafc;">
          <div style="padding: 4px 6px; border-right: 1px solid #0f172a;">
            <div style="font-size: 7.2px; font-weight: 700; text-transform: uppercase; color: #475569;">Previously Memorized</div>
            <div style="font-weight: 800; color: #172554; min-height: 12px; border-bottom: 1px dotted #94a3b8;">${escapePdfHtml(hifzPrevLabel || "")}</div>
          </div>
          <div style="padding: 4px 6px; border-right: 1px solid #0f172a; background: #eff6ff;">
            <div style="font-size: 7.2px; font-weight: 700; text-transform: uppercase; color: #1e3a8a;">Memorized This Term</div>
            <div style="font-weight: 900; color: #172554; min-height: 12px; border-bottom: 1px dotted #94a3b8;">${escapePdfHtml(hifzThisTermLabel || "")}</div>
          </div>
          <div style="padding: 4px 6px;">
            <div style="font-size: 7.2px; font-weight: 700; text-transform: uppercase; color: #475569;">Total Memorization</div>
            <div style="font-weight: 800; color: #172554; min-height: 12px; border-bottom: 1px dotted #94a3b8;">${escapePdfHtml(hifzTotalLabel || "")}</div>
          </div>
        </div>
        <div style="display: grid; grid-template-columns: 7fr 5fr; border-bottom: 1px solid #0f172a;">
          <div style="padding: 4px 6px; border-right: 1px solid #0f172a;">
            <span style="font-size: 7.2px; font-weight: 700; text-transform: uppercase; color: #475569;">Portion Memorized This Term:</span>
            <span style="font-weight: 700; color: #0f172a; margin-left: 4px;">${hifz?.portionFrom || hifz?.portionTo
      ? `${escapePdfHtml(hifz?.portionFrom ?? "")} &rarr; ${escapePdfHtml(hifz?.portionTo ?? "")}`
      : "____________________________________"
    }</span>
          </div>
          <div style="padding: 4px 6px;">
            <span style="font-size: 7.2px; font-weight: 700; text-transform: uppercase; color: #475569;">Term Target vs Achieved:</span>
            <span style="font-weight: 700; color: #172554; margin-left: 4px;">${hifzTargetNoQ || hifzThisTermLabel
      ? `${escapePdfHtml(hifzTargetNoQ || "—")} / ${escapePdfHtml(hifzThisTermLabel || "—")}`
      : "____________________"
    }</span>
          </div>
        </div>
        <div style="display: grid; grid-template-columns: repeat(4, 1fr); border-bottom: 1px solid #0f172a; background: #f8fafc; text-align: center;">
          <div style="padding: 3px 4px; border-right: 1px solid #0f172a;">
            <div style="font-size: 7px; font-weight: 700; text-transform: uppercase; color: #475569;">Retention</div>
            <div style="font-weight: 800; color: #0f172a;">${escapePdfHtml(hifz?.retention || "________")}</div>
          </div>
          <div style="padding: 3px 4px; border-right: 1px solid #0f172a;">
            <div style="font-size: 7px; font-weight: 700; text-transform: uppercase; color: #475569;">Muroja'ah Consistency</div>
            <div style="font-weight: 800; color: #0f172a;">${escapePdfHtml(hifz?.murojaConsistency || "________")}</div>
          </div>
          <div style="padding: 3px 4px; border-right: 1px solid #0f172a;">
            <div style="font-size: 7px; font-weight: 700; text-transform: uppercase; color: #475569;">Fluency</div>
            <div style="font-weight: 800; color: #0f172a;">${escapePdfHtml(hifz?.fluency || "________")}</div>
          </div>
          <div style="padding: 3px 4px;">
            <div style="font-size: 7px; font-weight: 700; text-transform: uppercase; color: #475569;">Adab</div>
            <div style="font-weight: 800; color: #0f172a;">${escapePdfHtml(hifz?.adab || "________")}</div>
          </div>
        </div>
        <div style="display: grid; grid-template-columns: 8fr 4fr; border-bottom: 1px solid #0f172a;">
          <div style="padding: 4px 6px; border-right: 1px solid #0f172a;">
            <span style="font-size: 7.2px; font-weight: 700; text-transform: uppercase; color: #475569;">Hifz Teacher's Remark:</span>
            <span style="font-style: italic; color: #0f172a; margin-left: 4px;">${hifz?.hifzRemark ? escapePdfHtml(hifz.hifzRemark) : "_________________________________________"
    }</span>
          </div>
          <div style="padding: 4px 6px;">
            <span style="font-size: 7.2px; font-weight: 700; text-transform: uppercase; color: #475569;">Next Term Target:</span>
            <span style="font-weight: 700; color: #172554; margin-left: 4px;">${escapePdfHtml(hifzNextTargetNoQ || "____________")}</span>
          </div>
        </div>
        <div style="padding: 4px 6px; background: #fffbeb;">
          <span style="font-size: 7.2px; font-weight: 700; text-transform: uppercase; color: #475569;">Holiday Revision Portion (Muroja'ah):</span>
          <span style="font-weight: 700; color: #0f172a; margin-left: 4px;">${hifz?.revisionFrom || hifz?.revisionTo
      ? `${escapePdfHtml(hifz?.revisionFrom ?? "")} &rarr; ${escapePdfHtml(hifz?.revisionTo ?? "")}`
      : "____________________________________________________"
    }</span>
        </div>
      </div>`
    : "";

  // Title selection
  let titleArabic = "كشف الدرجات";
  let titleEnglish = "PRIMARY/NURSERY REPORT SHEET";
  if (classInfo.academicSection === "jss") {
    titleEnglish = "JUNIOR SECONDARY SCHOOL REPORT SHEET";
  } else if (classInfo.academicSection === "sss") {
    titleEnglish = "SENIOR SECONDARY SCHOOL REPORT SHEET";
  } else if (classInfo.academicSection === "daarul_quran") {
    titleArabic = "قسم دار القرآن";
    titleEnglish = "DAARUL-QUR'AN";
  }

  const termLabel =
    classInfo.termName === "first"
      ? "FIRST TERM"
      : classInfo.termName === "second"
        ? "SECOND TERM"
        : "THIRD TERM";
  const examTitle = `${termLabel} EXAMINATION ${classInfo.sessionLabel}`;

  const phoneNumbers = isPrimary
    ? "08062613710, 07031625392, 08057762675"
    : "07066650238, 08035553148, 08057762675";
  const schoolEmail = isPrimary
    ? "almuminuminternationalacademy@gmail.com"
    : "almuminuminternational@gmail.com";

  const rowsHtml = student.subjects
    .map((sub, idx) => {
      const isEven = idx % 2 === 0;
      const bg = isEven ? "#ffffff" : "#f8fafc";
      const caText = sub.caTotal !== null ? String(sub.caTotal) : "-";
      const examText = sub.exam !== null ? String(sub.exam) : "-";
      const totalText = sub.obtained !== null ? String(sub.obtained) : "-";
      const remarkText = sub.obtained !== null ? (sub.gradeInfo?.remark || "-") : "-";
      const arTotal = sub.obtained !== null ? toArabicNumerals(sub.obtained) : "-";
      const arExam = sub.exam !== null ? toArabicNumerals(sub.exam) : "-";
      const arCa = sub.caTotal !== null ? toArabicNumerals(sub.caTotal) : "-";

      const isCompact = student.subjects.length >= 16;
      const cellPad = isCompact ? "2px 4px" : "3px 4px";
      const namePad = isCompact ? "2px 5px" : "3px 5px";

      return `
        <tr style="background-color: ${bg};">
          <td style="padding: ${namePad}; font-weight: 700; text-align: left; text-transform: uppercase; border: 1px solid #94a3b8;">${sub.subjectName}</td>
          <td style="padding: ${cellPad}; text-align: center; font-family: monospace; border: 1px solid #94a3b8;">${caText}</td>
          <td style="padding: ${cellPad}; text-align: center; font-family: monospace; border: 1px solid #94a3b8;">${examText}</td>
          <td style="padding: ${cellPad}; text-align: center; font-family: monospace; color: #64748b; border: 1px solid #94a3b8;">100</td>
          <td style="padding: ${cellPad}; text-align: center; font-family: monospace; font-weight: 900; color: #1e3a8a; background-color: #eff6ff; border: 1px solid #94a3b8;">${totalText}</td>
          <td style="padding: ${cellPad}; text-align: center; font-weight: 700; font-size: 8px; border: 1px solid #94a3b8;">${remarkText}</td>
          <td style="padding: ${cellPad}; text-align: center; font-family: 'Amiri', serif; font-weight: 700; color: #1e3a8a; background-color: #eff6ff; border: 1px solid #94a3b8;">${arTotal}</td>
          <td style="padding: ${cellPad}; text-align: center; font-family: 'Amiri', serif; border: 1px solid #94a3b8;">${arExam}</td>
          <td style="padding: ${cellPad}; text-align: center; font-family: 'Amiri', serif; border: 1px solid #94a3b8;">${arCa}</td>
          <td dir="rtl" style="padding: ${namePad}; text-align: right; font-family: 'Amiri', serif; font-weight: 700; border: 1px solid #94a3b8;">${sub.arabicName}</td>
        </tr>
      `;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Official Report Card - ${student.fullName} (${student.admissionNumber})</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800;900&family=Amiri:wght@400;700&display=swap" rel="stylesheet">
  <style>
    @page {
      size: A4 portrait;
      margin: 8mm;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    body {
      font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
      color: #0f172a;
      background: #ffffff;
      font-size: 10px;
      line-height: 1.25;
    }
    .sheet {
      position: relative;
      width: 100%;
      min-height: 275mm;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .watermark {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      width: 320px;
      height: 320px;
      opacity: 0.05;
      pointer-events: none;
      z-index: 0;
    }
    .content {
      position: relative;
      z-index: 10;
      display: flex;
      flex-direction: column;
      height: 100%;
      justify-content: space-between;
    }
    .header {
      border-bottom: 2px solid #0f172a;
      padding-bottom: 6px;
    }
    .header-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .logo {
      width: 68px;
      height: 68px;
      object-fit: contain;
    }
    .header-center {
      text-align: center;
      flex: 1;
    }
    .arabic-title {
      font-family: 'Amiri', serif;
      font-size: 16px;
      font-weight: 700;
      color: #1e3a8a;
      line-height: 1.1;
    }
    .eng-title {
      font-size: 14px;
      font-weight: 900;
      color: #0f172a;
      letter-spacing: -0.2px;
      text-transform: uppercase;
      margin-top: 1px;
    }
    .sub-title {
      font-size: 9.5px;
      font-weight: 700;
      color: #334155;
      text-transform: uppercase;
    }
    .address {
      font-size: 8.5px;
      color: #475569;
      margin-top: 2px;
    }
    .contacts {
      font-size: 8px;
      color: #475569;
    }
    .title-banner {
      margin-top: 6px;
      text-align: center;
      border-top: 1.5px solid #dc2626;
      padding-top: 4px;
    }
    .title-banner h2 {
      font-family: 'Amiri', serif;
      font-size: 17px;
      font-weight: 800;
      color: #dc2626;
      line-height: 1;
    }
    .title-banner h3 {
      font-size: 10.5px;
      font-weight: 900;
      color: #b91c1c;
      letter-spacing: 0.5px;
      text-transform: uppercase;
      margin-top: 1px;
    }
    .meta-box {
      margin-top: 6px;
      border: 1px solid #0f172a;
      background: #f8fafc;
      font-size: 9.5px;
      font-weight: 600;
    }
    .meta-row {
      display: flex;
      border-bottom: 1px solid #cbd5e1;
    }
    .meta-row:last-child {
      border-bottom: none;
    }
    .meta-col {
      padding: 3px 6px;
      border-right: 1px solid #cbd5e1;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .meta-col:last-child {
      border-right: none;
    }
    .meta-label {
      color: #475569;
      font-size: 8.5px;
      font-weight: 700;
      text-transform: uppercase;
      margin-right: 4px;
    }
    .meta-val {
      color: #0f172a;
      font-weight: 800;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 8px 0;
      font-size: 9px;
    }
    th {
      background-color: #0f172a;
      color: #ffffff;
      padding: 4px;
      border: 1px solid #0f172a;
      text-align: center;
      font-weight: 700;
    }
    .total-row td {
      background-color: #e2e8f0;
      font-weight: 900;
      border: 1px solid #64748b;
      padding: 4px;
    }
    .metrics-bar {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 6px;
      border: 1px solid #0f172a;
      padding: 4px 6px;
      background: #f8fafc;
      margin-top: 4px;
      font-size: 8.5px;
    }
    .comments-box {
      margin-top: 6px;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .comment-card {
      border: 1px solid #cbd5e1;
      padding: 4px 6px;
      background: #ffffff;
    }
    .comment-title {
      font-weight: 800;
      color: #1e3a8a;
      font-size: 8px;
      text-transform: uppercase;
      margin-bottom: 1px;
    }
    .comment-text {
      font-style: italic;
      color: #1e293b;
      font-size: 9px;
    }
    .sig-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px;
      margin-top: 10px;
      padding-top: 4px;
      border-top: 1px solid #cbd5e1;
      text-align: center;
    }
    .sig-line {
      border-bottom: 1px solid #0f172a;
      height: 24px;
      margin-bottom: 3px;
    }
    .sig-title {
      font-weight: 800;
      font-size: 8.5px;
      text-transform: uppercase;
    }
    .sig-ar {
      font-family: 'Amiri', serif;
      color: #64748b;
      font-size: 8px;
    }
    .footer-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 8px;
      padding-top: 4px;
      border-top: 1px solid #e2e8f0;
      font-size: 7.5px;
      color: #64748b;
    }
    .stamp-box {
      width: 100px;
      height: 30px;
      border: 1px dashed #94a3b8;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: monospace;
      font-size: 7px;
      color: #94a3b8;
      text-transform: uppercase;
    }
  </style>
</head>
<body>
  <div class="sheet">
    ${logoDataUri ? `<img src="${logoDataUri}" class="watermark" alt="Watermark" />` : ""}
    <div class="content">
      <div class="header">
        <div class="header-top">
          ${logoDataUri ? `<img src="${logoDataUri}" class="logo" alt="Logo" />` : `<div style="width: 68px;"></div>`}
          <div class="header-center">
            <p dir="rtl" class="arabic-title">${escapePdfHtml(schoolIdentity.schoolNameAr)}</p>
            <h1 class="eng-title">${escapePdfHtml(schoolIdentity.schoolNameEn.toUpperCase())}</h1>
            <p class="sub-title">NURSERY, PRIMARY AND SECONDARY SCHOOL</p>
            <p class="address">Angwan Gwari New Site Kwamba, Suleja, Niger State.</p>
            <p class="contacts">Tel: ${phoneNumbers} • Email: ${schoolEmail}</p>
          </div>
          ${crestLogoDataUri ? `<img src="${crestLogoDataUri}" class="logo" alt="Al-Muminun Crest" />` : `<div style="width: 68px;"></div>`}
        </div>

        <div class="title-banner">
          <h2 dir="rtl">${titleArabic}</h2>
          <h3>${titleEnglish}</h3>
        </div>

        <div class="meta-box">
          <div class="meta-row">
            <div class="meta-col" style="flex: 7;">
              <span class="meta-label">EXAMINATION:</span>
              <span class="meta-val" style="color: #1e3a8a;">${examTitle}</span>
            </div>
            <div class="meta-col" style="flex: 5;">
              <span class="meta-label">CLASS:</span>
              <span class="meta-val">${classInfo.className.toUpperCase()}</span>
            </div>
          </div>
          <div class="meta-row">
            <div class="meta-col" style="flex: 6;">
              <div>
                <span class="meta-label">${isPrimary ? "PUPIL'S NAME:" : "STUDENT'S NAME:"}</span>
                <span class="meta-val" style="font-size: 10.5px; color: #1e3a8a;">${student.fullName.toUpperCase()}</span>
              </div>
              <span dir="rtl" style="font-family: 'Amiri', serif; color: #64748b; font-size: 9px;">إسم الطالب/ة</span>
            </div>
            <div class="meta-col" style="flex: 3;">
              <span class="meta-label">NO. IN CLASS:</span>
              <span class="meta-val">${classInfo.totalStudentsInClass}</span>
            </div>
            <div class="meta-col" style="flex: 3; background-color: #eff6ff;">
              <span class="meta-label" style="color: #1e3a8a;">OVERALL GRADE:</span>
              <span class="meta-val" style="color: #1e3a8a; font-size: 10px; text-transform: uppercase;">${
                student.enrolledSubjectCount > 0
                  ? escapePdfHtml(student.grade.remark)
                  : "&nbsp;"
              }</span>
            </div>
          </div>
          <div class="meta-row">
            <div class="meta-col" style="flex: 6;">
              <span class="meta-label">ADMISSION NO:</span>
              <span class="meta-val" style="font-family: monospace;">${student.admissionNumber}</span>
            </div>
            <div class="meta-col" style="flex: 6;">
              <span class="meta-label">ATTENDANCE:</span>
              <span class="meta-val">${
                effectiveShowAttendance
                  ? `${student.attendancePresent} / ${student.attendanceTotalDays || "-"} Days`
                  : "&nbsp;"
              }</span>
            </div>
          </div>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th style="width: 22%; text-align: left;">SUBJECT</th>
            <th style="width: 9%;">C.A TEST<br><span style="font-size: 7px; font-weight: 400; opacity: 0.9;">40 (20+20)</span></th>
            <th style="width: 7%;">EXAM<br><span style="font-size: 7px; font-weight: 400; opacity: 0.9;">60</span></th>
            <th style="width: 7%;">OBT.<br><span style="font-size: 7px; font-weight: 400; opacity: 0.9;">100</span></th>
            <th style="width: 7%; background-color: #1e3a8a;">MARKS</th>
            <th style="width: 12%; background-color: #0f172a;">REMARKS<br><span dir="rtl" style="font-family: 'Amiri', serif; font-size: 8px;">ملاحظات</span></th>
            <th style="width: 7%; background-color: #1e3a8a; font-family: 'Amiri', serif;">المحصلة<br><span style="font-size: 7px; font-family: sans-serif;">۱۰۰</span></th>
            <th style="width: 7%; font-family: 'Amiri', serif;">الإمتحان<br><span style="font-size: 7px; font-family: sans-serif;">٦٠</span></th>
            <th style="width: 9%; font-family: 'Amiri', serif;">التمرين<br><span style="font-size: 7px; font-family: sans-serif;">٤٠ (۲۰+۲۰)</span></th>
            <th dir="rtl" style="width: 13%; text-align: right; font-family: 'Amiri', serif;">المواد الدراسية</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
          <tr class="total-row">
            <td style="text-align: left; padding: 4px 6px;">TOTAL</td>
            <td colspan="2" style="text-align: center; color: #475569; font-size: 8px;">${student.enrolledSubjectCount} SUBJECTS</td>
            <td style="text-align: center; font-family: monospace;">${student.totalObtainable}</td>
            <td style="text-align: center; font-family: monospace; font-size: 11px; color: #1e3a8a; background-color: #dbeafe;">${student.totalObtained}</td>
            <td style="text-align: center; font-size: 9px; color: #1e3a8a;">${student.grade.remark}</td>
            <td style="text-align: center; font-family: 'Amiri', serif; font-size: 11px; color: #1e3a8a; background-color: #dbeafe;">${toArabicNumerals(student.totalObtained)}</td>
            <td style="text-align: center; font-family: 'Amiri', serif;">${toArabicNumerals(student.totalObtainable)}</td>
            <td colspan="2" dir="rtl" style="text-align: right; font-family: 'Amiri', serif; font-size: 11px;">المجموع: ${toArabicNumerals(student.totalObtainable)}</td>
          </tr>
        </tbody>
      </table>

      ${hifzBlockHtml}

      <div>
        <div class="metrics-bar">
          <div>
            <span style="color: #64748b; font-size: 8px; display: block;">TOTAL SUBJECTS:</span>
            <span style="color: #1e3a8a; font-weight: 900; font-size: 10px;">${student.enrolledSubjectCount}</span>
          </div>
          <div>
            <span style="color: #64748b; font-size: 8px; display: block;">TOTAL OBTAINED / OBTAINABLE:</span>
            <span style="color: #1e3a8a; font-weight: 900; font-size: 10px;">${student.totalObtained} / ${student.totalObtainable}</span>
          </div>
          <div>
            <span style="color: #64748b; font-size: 8px; display: block;">PERCENTAGE & GRADE:</span>
            <span style="color: #1e3a8a; font-weight: 900; font-size: 10px;">${student.percentage}% (${student.grade.grade})</span>
          </div>
          <div>
            <span style="color: #64748b; font-size: 8px; display: block;">NEXT TERM BEGINS:</span>
            <span style="color: #1e3a8a; font-weight: 900; font-size: 10px;">${classInfo.nextTermBegins || "&nbsp;"}</span>
          </div>
        </div>

        <div class="comments-box">
          <div class="comment-card">
            <p class="comment-title">CLASS TEACHER'S COMMENT:</p>
            <p class="comment-text" style="min-height: 14px;">${student.formTeacherRemark || ""}</p>
          </div>
          <div class="comment-card">
            <p class="comment-title">${isPrimary ? "HEADMASTER / HEADMISTRESS'S COMMENT:" : "PRINCIPAL'S COMMENT:"}</p>
            <p class="comment-text" style="min-height: 14px;">${student.adminComment || ""}</p>
          </div>
        </div>

        ${(() => {
      const sig = classInfo.signatures;
      const dateText = formatPublishedDate(classInfo.publishedAt);
      const leftSlot = sig?.leftSlot ?? null;
      const rightSlot = sig?.rightSlot ?? null;
      const showStampImg = Boolean(sig?.showStamp && sig?.stampDataUri);

      const leftHtml = leftSlot
        ? `
              <div style="display: flex; flex-direction: column; align-items: center;">
                <div style="width: 80%; height: 14.5mm; border-bottom: 1px solid #0f172a; display: flex; align-items: flex-end; justify-content: center; padding-bottom: 1.5mm;">
                  ${leftSlot.imageDataUri ? `<img src="${leftSlot.imageDataUri}" alt="${escapePdfHtml(leftSlot.labelEn)}" style="max-height: 13.5mm; max-width: 75%; width: auto; height: auto; object-fit: contain; display: block;" />` : ""}
                </div>
                <p class="sig-title" style="margin-top: 3px;">${escapePdfHtml(leftSlot.labelEn)}</p>
                <p class="sig-ar" dir="rtl">${escapePdfHtml(leftSlot.labelAr)}</p>
              </div>`
        : "";

      const stampHtml =
        showStampImg && sig?.stampDataUri
          ? `
                <div style="position: relative; width: ${STAMP_MANIFEST.widthMm}mm; height: ${STAMP_MANIFEST.heightMm}mm; margin: 2.5mm auto 0 auto;">
                  <img src="${sig.stampDataUri}" alt="Official School Stamp" style="width: 100%; height: 100%; object-fit: contain; display: block;" />
                  ${sig.stampFillSignAndDate && sig.principalDataUriForStamp
            ? `<img src="${sig.principalDataUriForStamp}" alt="" style="position: absolute; left: ${STAMP_MANIFEST.principalSignaturePlacement.x * 100}%; top: ${STAMP_MANIFEST.principalSignaturePlacement.y * 100}%; width: ${STAMP_MANIFEST.principalSignaturePlacement.width * 100}%; height: ${STAMP_MANIFEST.principalSignaturePlacement.height * 100}%; object-fit: contain; display: block;" />`
            : ""
          }
                  ${sig.stampFillSignAndDate && dateText
            ? `<span style="position: absolute; left: ${STAMP_MANIFEST.dateLine.xStart * 100}%; width: ${(STAMP_MANIFEST.dateLine.xEnd - STAMP_MANIFEST.dateLine.xStart) * 100}%; top: ${STAMP_MANIFEST.dateLine.y * 100}%; transform: translateY(-95%); text-align: center; font-family: monospace; font-size: 7px; font-weight: 600; color: #2b3a4b; line-height: 1;">${escapePdfHtml(dateText)}</span>`
            : ""
          }
                </div>`
          : "";

      const rightHtml = rightSlot
        ? `
              <div style="display: flex; flex-direction: column; align-items: center;">
                <div style="width: 80%; height: 14.5mm; border-bottom: 1px solid #0f172a; display: flex; align-items: flex-end; justify-content: center; padding-bottom: 1.5mm;">
                  ${rightSlot.imageDataUri ? `<img src="${rightSlot.imageDataUri}" alt="${escapePdfHtml(rightSlot.labelEn)}" style="max-height: 13.5mm; max-width: 75%; width: auto; height: auto; object-fit: contain; display: block;" />` : ""}
                </div>
                <p class="sig-title" style="margin-top: 3px;">${escapePdfHtml(rightSlot.labelEn)}</p>
                <p class="sig-ar" dir="rtl">${escapePdfHtml(rightSlot.labelAr)}</p>
                ${stampHtml}
              </div>`
        : "";

      return `
            <div class="sig-grid" style="align-items: start; margin-top: 8px; padding-top: 5px; border-top: 1px solid #cbd5e1; page-break-inside: avoid; break-inside: avoid;">
              <div>${leftHtml}</div>
              <div style="display: flex; flex-direction: column; align-items: center;">
                <div style="width: 80%; height: 14.5mm; border-bottom: 1px solid #0f172a; display: flex; align-items: flex-end; justify-content: center; padding-bottom: 1.5mm;">
                  <span style="font-family: monospace; font-size: 9px; font-weight: 600; color: #1e293b;">${escapePdfHtml(dateText)}</span>
                </div>
                <p class="sig-title" style="margin-top: 3px;">DATE</p>
                <p class="sig-ar" dir="rtl">التاريخ</p>
              </div>
              <div>${rightHtml}</div>
            </div>
          `;
    })()}

        <div class="footer-bar">
          <div>
            <p>Official Academic Record • ${escapePdfHtml(schoolIdentity.schoolNameEn)}</p>
            <p style="font-size: 7px; color: #94a3b8; font-family: monospace;">System Engineered by Edgetechnical Solutions Limited • Tel: 08102301860</p>
          </div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

export interface AdmissionVoucherData {
  referenceNumber: string;
  studentFullName: string;
  dateOfBirth: string;
  gender: string;
  applyingForSection: string;
  applyingForGrade: string;
  parentFullName: string;
  parentPhone: string;
  parentEmail?: string | null;
  residentialAddress: string;
  previousSchool?: string | null;
  createdAt?: string;
}

/**
 * Generate standalone, vector-sharp printable HTML for Al-Mu'minun Admission Vouchers.
 */
export function generateAdmissionVoucherHtml(
  app: AdmissionVoucherData,
  schoolIdentity: CanonicalSchoolIdentity = DEFAULT_SCHOOL_IDENTITY
): string {
  const logoDataUri = getLogoBase64();
  const dateFormatted = app.createdAt
    ? new Date(app.createdAt).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    })
    : new Date().toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Official Admission Voucher - ${app.referenceNumber}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800;900&family=Amiri:wght@400;700&display=swap" rel="stylesheet">
  <style>
    @page {
      size: A4 portrait;
      margin: 10mm;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    body {
      font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
      color: #0f172a;
      background: #ffffff;
      font-size: 11px;
      line-height: 1.35;
    }
    .voucher-card {
      border: 2px solid #0f172a;
      padding: 16px;
      border-radius: 4px;
    }
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 2px solid #0f172a;
      padding-bottom: 12px;
      gap: 12px;
    }
    .header-left {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .logo {
      width: 64px;
      height: 64px;
      object-fit: contain;
    }
    .school-name {
      font-size: 16px;
      font-weight: 900;
      color: #0f172a;
      text-transform: uppercase;
      line-height: 1.1;
    }
    .arabic-name {
      font-family: 'Amiri', serif;
      font-size: 13px;
      font-weight: 700;
      color: #b45309;
      margin-top: 1px;
    }
    .header-right {
      text-align: right;
    }
    .badge {
      display: inline-block;
      background: #0f172a;
      color: #ffffff;
      font-weight: 900;
      font-size: 11px;
      padding: 3px 8px;
      border-radius: 3px;
      letter-spacing: 0.5px;
      margin-top: 2px;
    }
    .banner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      padding: 12px 14px;
      border-radius: 4px;
      margin-top: 14px;
    }
    .ref-label {
      font-size: 9px;
      font-weight: 800;
      color: #475569;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .ref-number {
      font-size: 24px;
      font-weight: 900;
      font-family: monospace;
      color: #1e3a8a;
    }
    .table-container {
      border: 1px solid #cbd5e1;
      border-radius: 4px;
      overflow: hidden;
      margin-top: 14px;
    }
    .table-header {
      background: #0f172a;
      color: #ffffff;
      padding: 6px 12px;
      font-weight: 800;
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
    }
    .grid-col {
      padding: 10px 14px;
    }
    .grid-col:first-child {
      border-right: 1px solid #e2e8f0;
    }
    .field {
      margin-bottom: 8px;
    }
    .field:last-child {
      margin-bottom: 0;
    }
    .field-label {
      font-size: 8.5px;
      font-weight: 700;
      color: #64748b;
      text-transform: uppercase;
      display: block;
      margin-bottom: 1px;
    }
    .field-val {
      font-weight: 700;
      color: #0f172a;
    }
    .checklist {
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 4px;
      padding: 10px 12px;
      margin-top: 14px;
    }
    .checklist-title {
      font-size: 10px;
      font-weight: 800;
      color: #0f172a;
      text-transform: uppercase;
      margin-bottom: 6px;
    }
    .checklist-items {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px 14px;
      font-size: 9.5px;
      color: #334155;
    }
    .checklist-item {
      display: flex;
      align-items: flex-start;
      gap: 4px;
    }
    .desk-grid {
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      border: 1px solid #cbd5e1;
      border-radius: 4px;
      margin-top: 14px;
      font-size: 9px;
    }
    .desk-col {
      padding: 8px 10px;
      border-right: 1px solid #cbd5e1;
    }
    .desk-col:last-child {
      border-right: none;
      text-align: center;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      align-items: center;
    }
    .desk-line {
      border-bottom: 1px dashed #94a3b8;
      height: 18px;
      margin-top: 8px;
    }
    .stamp-box {
      border: 1px dashed #94a3b8;
      width: 90px;
      height: 26px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: monospace;
      font-size: 7px;
      color: #94a3b8;
      margin-top: 4px;
    }
    .footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 12px;
      padding-top: 6px;
      border-top: 1px solid #e2e8f0;
      font-size: 8px;
      color: #64748b;
    }
  </style>
</head>
<body>
  <div class="voucher-card">
    <div class="header">
      <div class="header-left">
        ${logoDataUri ? `<img src="${logoDataUri}" class="logo" alt="Logo" />` : ""}
        <div>
          <h1 class="school-name">${escapePdfHtml(schoolIdentity.schoolNameEn)}</h1>
          <p dir="rtl" class="arabic-name">${escapePdfHtml(schoolIdentity.schoolNameAr)}</p>
          <p style="font-size: 9px; color: #475569; margin-top: 2px;">
            Angwan Gwari New Site, Kwamba, Suleja, Niger State • Tel: 07066650238, 08102301860
          </p>
          <p style="font-size: 8.5px; color: #64748b; font-family: monospace;">
            Plus Code: 65M8+2R Kwamba • NIPOST: NI 23 A31 CC • Postal Code: 910101
          </p>
        </div>
      </div>
      <div class="header-right">
        <span style="font-size: 9px; font-family: monospace; font-weight: 700; color: #64748b; text-transform: uppercase;">
          Session 2026/2027
        </span><br>
        <span class="badge">OFFICIAL ADMISSION SLIP</span>
      </div>
    </div>

    <div class="banner">
      <div>
        <span class="ref-label">Official Application Reference Number</span>
        <div class="ref-number">${app.referenceNumber}</div>
      </div>
      <div style="text-align: right;">
        <span style="font-size: 8.5px; color: #64748b; display: block;">Registration Date</span>
        <span style="font-weight: 700; color: #0f172a;">${dateFormatted}</span>
        <span style="display: block; margin-top: 2px; font-weight: 800; color: #b45309; text-transform: uppercase; font-size: 9.5px;">
          Pending Screening
        </span>
      </div>
    </div>

    <div class="table-container">
      <div class="table-header">Candidate & Parent Particulars</div>
      <div class="grid-2">
        <div class="grid-col">
          <div class="field">
            <span class="field-label">Candidate Full Name</span>
            <span class="field-val" style="font-size: 13px;">${app.studentFullName}</span>
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;" class="field">
            <div>
              <span class="field-label">Date of Birth</span>
              <span class="field-val">${app.dateOfBirth}</span>
            </div>
            <div>
              <span class="field-label">Gender</span>
              <span class="field-val" style="text-transform: capitalize;">${app.gender === "male" ? "Male (ذكر)" : "Female (أنثى)"}</span>
            </div>
          </div>
          <div class="field">
            <span class="field-label">Class / Grade Applied</span>
            <span class="field-val" style="color: #1e3a8a;">
              ${app.applyingForSection === "daarul_quran" ? "DAARUL-QUR'AN" : app.applyingForSection.toUpperCase()} — ${app.applyingForGrade}
            </span>
          </div>
          ${app.previousSchool ? `
            <div class="field">
              <span class="field-label">Previous School Attended</span>
              <span class="field-val" style="color: #334155;">${app.previousSchool}</span>
            </div>
          ` : ""}
        </div>

        <div class="grid-col">
          <div class="field">
            <span class="field-label">Parent / Guardian Full Name</span>
            <span class="field-val">${app.parentFullName}</span>
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;" class="field">
            <div>
              <span class="field-label">Contact Phone</span>
              <span class="field-val" style="font-family: monospace;">${app.parentPhone}</span>
            </div>
            <div>
              <span class="field-label">Email Address</span>
              <span class="field-val">${app.parentEmail || "N/A"}</span>
            </div>
          </div>
          <div class="field">
            <span class="field-label">Residential Address</span>
            <span class="field-val" style="font-size: 10px; color: #334155;">${app.residentialAddress}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="checklist">
      <div class="checklist-title">School Screening Checklist & Requirements:</div>
      <div class="checklist-items">
        <div class="checklist-item">
          <b>1.</b> <span>Present this official printed voucher slip at the admissions office.</span>
        </div>
        <div class="checklist-item">
          <b>2.</b> <span>Attach two (2) recent colored passport-sized photographs.</span>
        </div>
        <div class="checklist-item">
          <b>3.</b> <span>Bring photocopy of Birth Certificate or Declaration of Age.</span>
        </div>
        <div class="checklist-item">
          <b>4.</b> <span>Candidate undergoes evaluation in English, Maths & Qur'anic recitation.</span>
        </div>
      </div>
    </div>

    <div class="desk-grid">
      <div class="desk-col">
        <span style="font-weight: 800; color: #475569; text-transform: uppercase;">Screening Date</span>
        <div class="desk-line"></div>
      </div>
      <div class="desk-col">
        <span style="font-weight: 800; color: #475569; text-transform: uppercase;">Admissions Officer & Signature</span>
        <div class="desk-line"></div>
      </div>
      <div class="desk-col">
        <span style="font-weight: 800; color: #475569; text-transform: uppercase; font-size: 8px;">Official Stamp Box</span>
        <div class="stamp-box">OFFICIAL STAMP</div>
      </div>
    </div>

    <div class="footer">
      <span>Al-Mu’minun International Academy • Kwamba, Suleja, Niger State</span>
      <span>System Engineered by Edgetechnical Solutions Limited • 08102301860</span>
    </div>
  </div>
</body>
</html>`;
}

export interface ParentPortalSlipData {
  admissionNumber: string;
  studentName: string;
  className: string;
  parentName: string;
  parentEmail: string;
  parentPhone?: string | null;
  temporaryPassword: string;
  portalUrl: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Generate standalone, vector-sharp printable HTML for the Parent Portal
 * Credentials Slip given to parents after student enrolment.
 */
export function generateParentPortalSlipHtml(data: ParentPortalSlipData): string {
  const logoDataUri = getLogoBase64();
  const dateFormatted = new Date().toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const safeStudentName = escapeHtml(data.studentName);
  const safeAdmissionNumber = escapeHtml(data.admissionNumber);
  const safeClassName = escapeHtml(data.className);
  const safeParentName = escapeHtml(data.parentName);
  const safeParentEmail = escapeHtml(data.parentEmail);
  const safeParentPhone = data.parentPhone ? escapeHtml(data.parentPhone) : null;
  const safeTempPassword = escapeHtml(data.temporaryPassword);
  const safePortalUrl = escapeHtml(data.portalUrl);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Parent Portal Login Slip - ${safeAdmissionNumber}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800;900&family=Amiri:wght@400;700&display=swap" rel="stylesheet">
  <style>
    @page {
      size: A4 portrait;
      margin: 10mm;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    body {
      font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
      color: #0f172a;
      background: #ffffff;
      font-size: 11px;
      line-height: 1.45;
    }
    .slip-card {
      border: 2px solid #0f172a;
      padding: 18px;
      border-radius: 6px;
    }
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 2px solid #0f172a;
      padding-bottom: 12px;
      gap: 12px;
    }
    .header-left {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .logo {
      width: 60px;
      height: 60px;
      object-fit: contain;
    }
    .school-name {
      font-size: 15px;
      font-weight: 900;
      color: #0f172a;
      text-transform: uppercase;
      line-height: 1.15;
    }
    .arabic-name {
      font-family: 'Amiri', serif;
      font-size: 13px;
      font-weight: 700;
      color: #b45309;
      margin-top: 2px;
    }
    .school-sub {
      font-size: 9.5px;
      color: #475569;
      font-weight: 600;
      margin-top: 2px;
    }
    .header-right {
      text-align: right;
    }
    .badge {
      display: inline-block;
      background: #0f172a;
      color: #ffffff;
      font-weight: 900;
      font-size: 10px;
      letter-spacing: 0.06em;
      padding: 4px 10px;
      border-radius: 4px;
      text-transform: uppercase;
    }
    .issued-date {
      margin-top: 5px;
      font-size: 9.5px;
      color: #475569;
      font-weight: 600;
    }
    .greeting-box {
      margin-top: 14px;
      padding: 12px 14px;
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
    }
    .greeting-title {
      font-size: 12px;
      font-weight: 800;
      color: #0f172a;
      margin-bottom: 4px;
    }
    .info-grid {
      margin-top: 14px;
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 8px;
    }
    .info-cell {
      border: 1px solid #cbd5e1;
      border-radius: 5px;
      padding: 8px 10px;
    }
    .info-label {
      font-size: 8.5px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #64748b;
    }
    .info-value {
      margin-top: 2px;
      font-size: 12px;
      font-weight: 800;
      color: #0f172a;
    }
    .mono {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }
    .credentials-box {
      margin-top: 14px;
      border: 2px solid #b45309;
      background: #fffbeb;
      border-radius: 6px;
      padding: 14px;
    }
    .credentials-title {
      font-size: 11px;
      font-weight: 900;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #92400e;
      margin-bottom: 10px;
    }
    .cred-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 6px 0;
      border-bottom: 1px dashed #fcd34d;
      gap: 12px;
    }
    .cred-row:last-child {
      border-bottom: none;
      padding-bottom: 0;
    }
    .cred-label {
      font-size: 10px;
      font-weight: 700;
      color: #78350f;
    }
    .cred-val {
      font-size: 12px;
      font-weight: 800;
      color: #0f172a;
      text-align: right;
    }
    .temp-pass-pill {
      display: inline-block;
      background: #ffffff;
      border: 1.5px solid #0f172a;
      padding: 4px 12px;
      border-radius: 4px;
      font-size: 15px;
      font-weight: 900;
      letter-spacing: 0.12em;
      color: #0f172a;
    }
    .rules-box {
      margin-top: 14px;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 12px 14px;
    }
    .rules-title {
      font-size: 10.5px;
      font-weight: 900;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #0f172a;
      margin-bottom: 8px;
    }
    .rules-list {
      padding-left: 16px;
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .sub-rules {
      margin-top: 4px;
      padding-left: 16px;
      list-style-type: disc;
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    .confidential-note {
      margin-top: 12px;
      padding: 8px 10px;
      background: #fef2f2;
      border: 1px solid #fecaca;
      border-radius: 4px;
      font-size: 10px;
      font-weight: 700;
      color: #991b1b;
    }
    .footer {
      margin-top: 14px;
      padding-top: 8px;
      border-top: 1px solid #cbd5e1;
      display: flex;
      justify-content: space-between;
      font-size: 8.5px;
      color: #64748b;
      font-weight: 600;
    }
    @media print {
      body {
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
    }
  </style>
</head>
<body>
  <div class="slip-card">
    <div class="header">
      <div class="header-left">
        ${logoDataUri ? `<img src="${logoDataUri}" alt="Al-Mu'minun Logo" class="logo" />` : ""}
        <div>
          <div class="school-name">${escapePdfHtml(DEFAULT_SCHOOL_IDENTITY.schoolNameEn)}</div>
          <div dir="rtl" class="arabic-name">${escapePdfHtml(DEFAULT_SCHOOL_IDENTITY.schoolNameAr)}</div>
          <div class="school-sub">Kwamba, Suleja, Niger State • Parent Portal Access</div>
        </div>
      </div>
      <div class="header-right">
        <span class="badge">Parent Portal Login Slip</span>
        <div class="issued-date">Issued: ${dateFormatted}</div>
      </div>
    </div>

    <div class="greeting-box">
      <div class="greeting-title">Dear ${safeParentName},</div>
      <p>
        Your child/ward has been officially enrolled at Al-Mu’minun International Academy.
        Please keep this slip safely — it contains your login details to access your child’s
        report cards, attendance, and academic progress on the Parent Portal.
      </p>
    </div>

    <div class="info-grid">
      <div class="info-cell">
        <div class="info-label">Student Full Name</div>
        <div class="info-value">${safeStudentName}</div>
      </div>
      <div class="info-cell">
        <div class="info-label">Admission Number</div>
        <div class="info-value mono">${safeAdmissionNumber}</div>
      </div>
      <div class="info-cell">
        <div class="info-label">Assigned Class</div>
        <div class="info-value">${safeClassName}</div>
      </div>
      <div class="info-cell">
        <div class="info-label">Parent / Guardian</div>
        <div class="info-value">${safeParentName}</div>
      </div>
    </div>

    <div class="credentials-box">
      <div class="credentials-title">Your Parent Portal Sign-In Details</div>
      <div class="cred-row">
        <span class="cred-label">Parent Portal Login Page</span>
        <span class="cred-val mono">${safePortalUrl}</span>
      </div>
      <div class="cred-row">
        <span class="cred-label">Registered Email Address</span>
        <span class="cred-val mono">${safeParentEmail}</span>
      </div>
      ${safeParentPhone
      ? `<div class="cred-row">
        <span class="cred-label">Registered Phone Number (Alternative Login)</span>
        <span class="cred-val mono">${safeParentPhone}</span>
      </div>`
      : ""
    }
      <div class="cred-row">
        <span class="cred-label">Temporary Password (First Login Only)</span>
        <span class="cred-val"><span class="temp-pass-pill mono">${safeTempPassword}</span></span>
      </div>
    </div>

    <div class="rules-box">
      <div class="rules-title">How to Sign In &amp; Create Your Personal Password</div>
      <ol class="rules-list">
        <li>
          Visit <strong>${safePortalUrl}</strong> and sign in using either your
          <strong>Email Address</strong>${safeParentPhone ? " or your <strong>Phone Number</strong>" : ""}
          together with the <strong>Temporary Password</strong> above.
        </li>
        <li>
          On your <strong>first login</strong>, you will be required to replace this temporary password
          with a new personal password before viewing your child’s portal.
        </li>
        <li>
          <strong>Your new password must contain all of the following:</strong>
          <ul class="sub-rules">
            <li>At least <strong>8 characters</strong> in length</li>
            <li>At least <strong>1 uppercase (CAPITAL) letter</strong> (e.g. A–Z)</li>
            <li>At least <strong>1 number (digit)</strong> (e.g. 0–9)</li>
            <li>Must be different from your temporary password</li>
          </ul>
        </li>
        <li>
          If you ever forget your password later, click <strong>“Forgot password?”</strong> on the login
          page and enter your registered email address${safeParentPhone ? " or phone number" : ""}.
        </li>
      </ol>
    </div>

    <div class="confidential-note">
      CONFIDENTIAL: Keep this slip in a safe place and do not share your password with anyone.
    </div>

    <div class="footer">
      <span>Al-Mu’minun International Academy • Kwamba, Suleja, Niger State</span>
      <span>Parent Portal Credentials Slip</span>
    </div>
  </div>
</body>
</html>`;
}

export interface BatchParentSlipA5Child {
  fullName: string;
  admissionNumber: string;
  className: string;
  program?: string | null;
}

export interface BatchParentSlipA5Item {
  parentName: string;
  phone: string;
  displayEmail?: string | null;
  temporaryPassword: string;
  children: BatchParentSlipA5Child[];
}

export interface BatchParentSlipsA5Options {
  portalUrl?: string;
  schoolIdentity?: CanonicalSchoolIdentity;
  issuedDate?: string;
}

/**
 * Generates standalone printable A4 portrait HTML containing EXACTLY 2 equal
 * A5 landscape Parent Portal Login Slips per page (`210mm x 148.5mm` each),
 * separated by a dashed cut line so each A4 sheet splits cleanly into 2 A5 slips.
 */
export function generateBatchParentSlipsA5Html(
  slips: BatchParentSlipA5Item[],
  options: BatchParentSlipsA5Options = {}
): string {
  const logoDataUri = getLogoBase64();
  const schoolName = options.schoolIdentity?.schoolNameEn ?? DEFAULT_SCHOOL_IDENTITY.schoolNameEn;
  const portalUrl = options.portalUrl ?? "https://al-muminun.sch.ng/login/parent";
  const issuedDate =
    options.issuedDate ??
    new Date().toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

  const renderSlip = (slip: BatchParentSlipA5Item): string => {
    const safeParent = escapeHtml(slip.parentName);
    const safePhone = escapeHtml(slip.phone);
    const safeEmail = slip.displayEmail ? escapeHtml(slip.displayEmail) : null;
    const safePass = escapeHtml(slip.temporaryPassword);
    const safeUrl = escapeHtml(portalUrl);
    const safeIssued = escapeHtml(issuedDate);
    const safeSchool = escapeHtml(schoolName);

    const childrenRows = slip.children
      .slice(0, 6)
      .map((ch) => {
        const progLabel = ch.program
          ? ch.program.toUpperCase() === "BOARDING"
            ? "Boarding"
            : ch.program.toUpperCase() === "DAY"
              ? "Day"
              : ch.program
          : "";
        return `<tr>
          <td class="c-name">${escapeHtml(ch.fullName)}</td>
          <td class="c-adm">${escapeHtml(ch.admissionNumber)}</td>
          <td class="c-cls">${escapeHtml(ch.className)}</td>
          <td class="c-prog">${escapeHtml(progLabel || "—")}</td>
        </tr>`;
      })
      .join("");

    const extraCount = Math.max(0, slip.children.length - 6);
    const extraRow =
      extraCount > 0
        ? `<tr><td colspan="4" class="c-extra">+ ${extraCount} more linked child${extraCount > 1 ? "ren" : ""} (visible on your dashboard)</td></tr>`
        : "";

    const isCompact = slip.children.length >= 4;

    return `<div class="a5-slip${isCompact ? " compact" : ""}">
      <div class="slip-inner">
        <div class="hdr">
          ${logoDataUri ? `<img class="hdr-logo" src="${logoDataUri}" alt="Crest" />` : ""}
          <div class="hdr-text">
            <div class="hdr-title">${safeSchool.toUpperCase()}</div>
            <div class="hdr-sub">Parent Portal Login Slip &bull; Confidential &bull; Issued ${safeIssued}</div>
          </div>
          <div class="hdr-badge">PARENT<br/>COPY</div>
        </div>

        <div class="grid-top">
          <div class="meta-box">
            <div class="meta-label">Parent / Guardian</div>
            <div class="meta-value">${safeParent}</div>
            <div class="meta-row">
              <span class="meta-label-inline">Login Phone:</span>
              <span class="mono meta-phone">${safePhone}</span>
            </div>
            ${
              safeEmail
                ? `<div class="meta-row"><span class="meta-label-inline">Email:</span> <span class="meta-email">${safeEmail}</span></div>`
                : `<div class="meta-row"><span class="meta-label-inline">Login:</span> <span class="meta-email">Use phone number above</span></div>`
            }
          </div>

          <div class="pass-box">
            <div class="pass-label">Temporary Password (One-Time)</div>
            <div class="pass-code">${safePass}</div>
            <div class="pass-hint">You will create your own password after login.</div>
          </div>
        </div>

        <div class="children-wrap">
          <div class="section-label">Linked Student${slip.children.length > 1 ? "s" : ""} (${slip.children.length})</div>
          <table class="children-table">
            <thead>
              <tr>
                <th>Student Name</th>
                <th>Admission No</th>
                <th>Class</th>
                <th>Program</th>
              </tr>
            </thead>
            <tbody>
              ${childrenRows}
              ${extraRow}
            </tbody>
          </table>
        </div>

        <div class="steps-box">
          <strong>How to activate your portal:</strong>
          <span>1. Visit <span class="mono">${safeUrl}</span></span>
          <span>2. Sign in with your <strong>phone number</strong> &amp; temporary password above.</span>
          <span>3. Set your own permanent password to view results &amp; updates.</span>
        </div>

        <div class="ftr">
          <span>CONFIDENTIAL: Keep safe and destroy after changing your password.</span>
          <span>Helpdesk: 08102301860</span>
        </div>
      </div>
    </div>`;
  };

  // Chunk into pairs (exactly 2 A5 slips per A4 page)
  const pages: string[] = [];
  for (let i = 0; i < slips.length; i += 2) {
    const first = slips[i];
    const second = slips[i + 1];
    pages.push(`<section class="a4-sheet">
      ${renderSlip(first)}
      <div class="cut-line">
        <span class="cut-tag">&#9986; Cut along this line (A4 &rarr; 2 &times; A5)</span>
      </div>
      ${second ? renderSlip(second) : `<div class="a5-slip a5-empty"></div>`}
    </section>`);
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Al-Mu'minun Parent Portal Login Slips (${slips.length})</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 0;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    html, body {
      width: 210mm;
      background: #ffffff;
      color: #0f172a;
      font-family: 'Plus Jakarta Sans', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .a4-sheet {
      width: 210mm;
      height: 297mm;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      page-break-after: always;
      break-after: page;
      overflow: hidden;
    }
    .a4-sheet:last-child {
      page-break-after: auto;
      break-after: auto;
    }
    .a5-slip {
      width: 210mm;
      height: 147mm;
      padding: 8mm 10mm;
      display: flex;
      align-items: stretch;
      overflow: hidden;
    }
    .a5-empty {
      visibility: hidden;
    }
    .slip-inner {
      width: 100%;
      height: 100%;
      border: 1.5px solid #1e3a8a;
      border-radius: 6px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      background: #ffffff;
    }
    .cut-line {
      height: 3mm;
      display: flex;
      align-items: center;
      justify-content: center;
      position: relative;
      padding: 0 10mm;
    }
    .cut-line::before {
      content: "";
      position: absolute;
      left: 8mm;
      right: 8mm;
      top: 50%;
      border-top: 1px dashed #64748b;
    }
    .cut-tag {
      position: relative;
      background: #ffffff;
      padding: 0 6px;
      font-size: 7.5px;
      color: #64748b;
      letter-spacing: 0.3px;
    }
    .hdr {
      background: #1e3a8a;
      color: #ffffff;
      padding: 7px 12px;
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .hdr-logo {
      width: 34px;
      height: 34px;
      border-radius: 5px;
      background: #ffffff;
      padding: 2px;
      object-fit: contain;
      flex-shrink: 0;
    }
    .hdr-text {
      flex: 1;
      min-width: 0;
    }
    .hdr-title {
      font-size: 13px;
      font-weight: 800;
      letter-spacing: 0.3px;
    }
    .hdr-sub {
      font-size: 8.5px;
      color: #dbeafe;
      margin-top: 1px;
    }
    .hdr-badge {
      font-size: 7.5px;
      font-weight: 800;
      line-height: 1.15;
      text-align: center;
      background: rgba(255, 255, 255, 0.16);
      border: 1px solid rgba(255, 255, 255, 0.35);
      border-radius: 4px;
      padding: 3px 6px;
      letter-spacing: 0.4px;
    }
    .grid-top {
      display: grid;
      grid-template-columns: 1.15fr 1fr;
      gap: 8px;
      padding: 8px 12px 0;
    }
    .meta-box {
      border: 1px solid #cbd5e1;
      border-radius: 5px;
      padding: 7px 9px;
      background: #f8fafc;
    }
    .meta-label {
      font-size: 7.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      color: #475569;
    }
    .meta-value {
      font-size: 11.5px;
      font-weight: 800;
      color: #0f172a;
      margin-top: 1px;
      margin-bottom: 4px;
    }
    .meta-row {
      font-size: 9.5px;
      line-height: 1.35;
    }
    .meta-label-inline {
      color: #475569;
      font-weight: 600;
    }
    .meta-phone {
      font-size: 11px;
      color: #1e3a8a;
    }
    .meta-email {
      font-size: 9px;
      color: #334155;
    }
    .pass-box {
      border: 1.5px solid #1e3a8a;
      border-radius: 5px;
      padding: 7px 9px;
      background: #eff6ff;
      display: flex;
      flex-direction: column;
      justify-content: center;
      text-align: center;
    }
    .pass-label {
      font-size: 7.5px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      color: #1e3a8a;
    }
    .pass-code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 18px;
      font-weight: 800;
      letter-spacing: 1.2px;
      color: #0f172a;
      background: #ffffff;
      border: 1px dashed #1e3a8a;
      border-radius: 4px;
      padding: 4px 6px;
      margin: 4px 0 3px;
    }
    .pass-hint {
      font-size: 7.5px;
      color: #334155;
    }
    .children-wrap {
      padding: 6px 12px 0;
      flex: 1;
      min-height: 0;
    }
    .section-label {
      font-size: 7.5px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      color: #1e3a8a;
      margin-bottom: 3px;
    }
    .children-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 9px;
    }
    .children-table th {
      text-align: left;
      font-size: 7.5px;
      text-transform: uppercase;
      letter-spacing: 0.3px;
      color: #475569;
      border-bottom: 1px solid #cbd5e1;
      padding: 2px 4px;
      background: #f1f5f9;
    }
    .children-table td {
      padding: 3px 4px;
      border-bottom: 1px solid #e2e8f0;
      vertical-align: middle;
    }
    .a5-slip.compact .children-table td {
      padding: 2px 4px;
      font-size: 8.2px;
    }
    .c-name { font-weight: 700; color: #0f172a; }
    .c-adm { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 8.5px; color: #1e3a8a; font-weight: 700; white-space: nowrap; }
    .c-cls { white-space: nowrap; color: #334155; }
    .c-prog { white-space: nowrap; color: #475569; }
    .c-extra { font-size: 8px; color: #64748b; font-style: italic; }
    .steps-box {
      margin: 6px 12px 0;
      padding: 5px 8px;
      background: #fefce8;
      border: 1px solid #fde68a;
      border-radius: 4px;
      font-size: 8.2px;
      color: #713f12;
      display: flex;
      flex-wrap: wrap;
      gap: 3px 10px;
      line-height: 1.3;
    }
    .ftr {
      padding: 5px 12px;
      border-top: 1px solid #e2e8f0;
      background: #f8fafc;
      font-size: 7.5px;
      color: #475569;
      display: flex;
      justify-content: space-between;
      gap: 8px;
    }
    .mono {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-weight: 700;
    }
  </style>
</head>
<body>
  ${pages.join("\n")}
</body>
</html>`;
}

/**
 * Generates a spacious, standalone SINGLE-PAGE A4 portrait Parent Portal Login
 * Slip for ONE parent (no cut line, no second slip on the page), including a
 * bilingual English + Arabic password-safekeeping notice.
 */
export function generateSingleParentSlipA4Html(
  slip: BatchParentSlipA5Item,
  options: BatchParentSlipsA5Options = {}
): string {
  const logoDataUri = getLogoBase64();
  const schoolName = options.schoolIdentity?.schoolNameEn ?? DEFAULT_SCHOOL_IDENTITY.schoolNameEn;
  const schoolNameAr = options.schoolIdentity?.schoolNameAr ?? DEFAULT_SCHOOL_IDENTITY.schoolNameAr;
  const schoolAddress = options.schoolIdentity?.address ?? DEFAULT_SCHOOL_IDENTITY.address;
  const portalUrl = options.portalUrl ?? "https://al-muminun.sch.ng/login/parent";
  const issuedDate =
    options.issuedDate ??
    new Date().toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });

  const safeParent = escapeHtml(slip.parentName);
  const safePhone = escapeHtml(slip.phone);
  const safeEmail = slip.displayEmail ? escapeHtml(slip.displayEmail) : null;
  const safePass = escapeHtml(slip.temporaryPassword);
  const safeUrl = escapeHtml(portalUrl);
  const safeIssued = escapeHtml(issuedDate);
  const safeSchool = escapeHtml(schoolName);
  const safeSchoolAr = escapeHtml(schoolNameAr);
  const safeAddress = escapeHtml(schoolAddress);

  const childrenRows = slip.children
    .map((ch) => {
      const progLabel = ch.program
        ? ch.program.toUpperCase() === "BOARDING"
          ? "Boarding"
          : ch.program.toUpperCase() === "DAY"
            ? "Day"
            : ch.program
        : "—";
      return `<tr>
        <td class="c-name">${escapeHtml(ch.fullName)}</td>
        <td class="c-adm">${escapeHtml(ch.admissionNumber)}</td>
        <td class="c-cls">${escapeHtml(ch.className)}</td>
        <td class="c-prog">${escapeHtml(progLabel)}</td>
      </tr>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Parent Portal Login Slip - ${safeParent}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 12mm;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    html, body {
      width: 100%;
      background: #ffffff;
      color: #0f172a;
      font-family: 'Plus Jakarta Sans', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .page-card {
      width: 100%;
      min-height: 271mm;
      border: 2px solid #1e3a8a;
      border-radius: 10px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      background: #ffffff;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .top-accent {
      height: 5px;
      background: linear-gradient(90deg, #1e3a8a 0%, #0284c7 60%, #d97706 100%);
    }
    .hdr {
      background: #1e3a8a;
      color: #ffffff;
      padding: 20px 24px;
      display: flex;
      align-items: center;
      gap: 16px;
    }
    .hdr-logo {
      width: 60px;
      height: 60px;
      border-radius: 10px;
      background: #ffffff;
      padding: 4px;
      object-fit: contain;
      flex-shrink: 0;
    }
    .hdr-text {
      flex: 1;
      min-width: 0;
    }
    .hdr-title {
      font-size: 19px;
      font-weight: 800;
      letter-spacing: 0.4px;
    }
    .hdr-ar {
      font-family: 'Amiri', 'Traditional Arabic', serif;
      font-size: 15px;
      color: #fde68a;
      margin-top: 2px;
    }
    .hdr-sub {
      font-size: 11px;
      color: #dbeafe;
      margin-top: 4px;
    }
    .hdr-badge {
      font-size: 10px;
      font-weight: 800;
      line-height: 1.3;
      text-align: center;
      background: rgba(255, 255, 255, 0.16);
      border: 1px solid rgba(255, 255, 255, 0.4);
      border-radius: 6px;
      padding: 8px 12px;
      letter-spacing: 0.6px;
      flex-shrink: 0;
    }
    .content {
      padding: 24px;
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 20px;
    }
    .greeting {
      font-size: 13px;
      color: #334155;
      line-height: 1.55;
    }
    .greeting strong {
      color: #0f172a;
    }
    .creds-grid {
      display: grid;
      grid-template-columns: 1.15fr 1fr;
      gap: 16px;
    }
    .meta-box {
      border: 1.5px solid #cbd5e1;
      border-radius: 8px;
      padding: 16px 18px;
      background: #f8fafc;
    }
    .box-label {
      font-size: 10px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      color: #475569;
      margin-bottom: 6px;
    }
    .parent-name {
      font-size: 16px;
      font-weight: 800;
      color: #0f172a;
      margin-bottom: 10px;
    }
    .meta-row {
      font-size: 12.5px;
      line-height: 1.6;
      color: #334155;
    }
    .meta-phone {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 15px;
      font-weight: 800;
      color: #1e3a8a;
    }
    .pass-box {
      border: 2px solid #1e3a8a;
      border-radius: 8px;
      padding: 16px 18px;
      background: #eff6ff;
      display: flex;
      flex-direction: column;
      justify-content: center;
      text-align: center;
    }
    .pass-label {
      font-size: 10px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      color: #1e3a8a;
    }
    .pass-code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 26px;
      font-weight: 800;
      letter-spacing: 2px;
      color: #0f172a;
      background: #ffffff;
      border: 1.5px dashed #1e3a8a;
      border-radius: 6px;
      padding: 10px 12px;
      margin: 10px 0 8px;
    }
    .pass-hint {
      font-size: 10.5px;
      color: #334155;
    }
    .section-title {
      font-size: 11px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      color: #1e3a8a;
      margin-bottom: 8px;
    }
    .children-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12px;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      overflow: hidden;
    }
    .children-table th {
      text-align: left;
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #ffffff;
      background: #1e3a8a;
      padding: 8px 10px;
    }
    .children-table td {
      padding: 9px 10px;
      border-bottom: 1px solid #e2e8f0;
      vertical-align: middle;
    }
    .children-table tr:last-child td {
      border-bottom: none;
    }
    .children-table tr:nth-child(even) td {
      background: #f8fafc;
    }
    .c-name { font-weight: 700; color: #0f172a; }
    .c-adm { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-weight: 700; color: #1e3a8a; white-space: nowrap; }
    .c-cls { color: #334155; white-space: nowrap; }
    .c-prog { color: #475569; white-space: nowrap; }
    .steps-box {
      border: 1px solid #bfdbfe;
      background: #f0f9ff;
      border-radius: 8px;
      padding: 16px 20px;
    }
    .steps-list {
      margin-left: 18px;
      font-size: 12.5px;
      color: #0f172a;
      line-height: 1.7;
    }
    .steps-list .mono {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-weight: 700;
      color: #1e3a8a;
    }
    .warning-box {
      border: 1.5px solid #d97706;
      border-left: 6px solid #d97706;
      background: #fffbeb;
      border-radius: 8px;
      padding: 16px 18px;
      space-y: 8px;
    }
    .warning-title {
      font-size: 12px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      color: #92400e;
      margin-bottom: 6px;
    }
    .warning-en {
      font-size: 12px;
      color: #78350f;
      line-height: 1.55;
      margin-bottom: 10px;
    }
    .warning-ar {
      font-family: 'Amiri', 'Traditional Arabic', serif;
      font-size: 14px;
      color: #78350f;
      line-height: 1.7;
      padding-top: 8px;
      border-top: 1px dashed #fcd34d;
    }
    .ftr {
      padding: 12px 24px;
      border-top: 1px solid #cbd5e1;
      background: #f8fafc;
      font-size: 10px;
      color: #475569;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }
  </style>
</head>
<body>
  <div class="page-card">
    <div>
      <div class="top-accent"></div>
      <div class="hdr">
        ${logoDataUri ? `<img class="hdr-logo" src="${logoDataUri}" alt="Crest" />` : ""}
        <div class="hdr-text">
          <div class="hdr-title">${safeSchool.toUpperCase()}</div>
          <div dir="rtl" lang="ar" class="hdr-ar">${safeSchoolAr}</div>
          <div class="hdr-sub">Official Parent Portal Credentials Slip &bull; Issued ${safeIssued}</div>
        </div>
        <div class="hdr-badge">CONFIDENTIAL<br/>PARENT COPY</div>
      </div>

      <div class="content">
        <p class="greeting">
          Assalamu Alaikum <strong>${safeParent}</strong>,<br/>
          Your official <strong>Al-Mu&apos;minun Parent Portal</strong> account is ready. Use the temporary login credentials below to activate your account, set your own permanent password, and securely view your ward${slip.children.length > 1 ? "s'" : "'s"} academic records, announcements, and school updates.
        </p>

        <div class="creds-grid">
          <div class="meta-box">
            <div class="box-label">Parent / Guardian Details</div>
            <div class="parent-name">${safeParent}</div>
            <div class="meta-row"><strong>Login Phone Number:</strong><br/><span class="meta-phone">${safePhone}</span></div>
            ${
              safeEmail
                ? `<div class="meta-row" style="margin-top: 6px;"><strong>Email:</strong> ${safeEmail}</div>`
                : `<div class="meta-row" style="margin-top: 6px;"><strong>Login Method:</strong> Phone number above</div>`
            }
          </div>

          <div class="pass-box">
            <div class="pass-label">One-Time Temporary Password</div>
            <div class="pass-code">${safePass}</div>
            <div class="pass-hint">You will be asked to create your own password immediately after signing in.</div>
          </div>
        </div>

        <div>
          <div class="section-title">Linked Student${slip.children.length > 1 ? "s" : ""} (${slip.children.length})</div>
          <table class="children-table">
            <thead>
              <tr>
                <th>Student Name</th>
                <th>Admission No</th>
                <th>Class</th>
                <th>Program</th>
              </tr>
            </thead>
            <tbody>
              ${childrenRows}
            </tbody>
          </table>
        </div>

        <div class="steps-box">
          <div class="section-title" style="margin-bottom: 6px;">How to Activate Your Account</div>
          <ol class="steps-list">
            <li>Open your phone or computer browser and visit <span class="mono">${safeUrl}</span></li>
            <li>Enter your <strong>Login Phone Number</strong> (<span class="mono">${safePhone}</span>) and the <strong>Temporary Password</strong> shown above.</li>
            <li>When prompted, create your own strong, private password and save it before opening your dashboard.</li>
          </ol>
        </div>

        <div class="warning-box">
          <div class="warning-title">&#9888; Important &mdash; Keep Your New Password Safe</div>
          <p class="warning-en">
            After signing in and creating your own password, please store it somewhere secure. Losing your password may result in losing access to your ward&apos;s academic records and the Parent Portal until the school office resets it for you.
          </p>
          <p dir="rtl" lang="ar" class="warning-ar">
            <strong>مهم &mdash; احتفظ بكلمة المرور الجديدة في مكان آمن:</strong>
            بعد تسجيل الدخول وإنشاء كلمة المرور الخاصة بك، يرجى حفظها في مكان آمن. قد يؤدي فقدانها إلى فقدان الوصول إلى بيانات ابنك/ابنتك الأكاديمية وبوابة أولياء الأمور حتى تقوم إدارة المدرسة بإعادة تعيينها.
          </p>
        </div>
      </div>
    </div>

    <div class="ftr">
      <span>${safeAddress}</span>
      <span><strong>Helpdesk:</strong> 08102301860 &bull; Keep this slip confidential</span>
    </div>
  </div>
</body>
</html>`;
}
