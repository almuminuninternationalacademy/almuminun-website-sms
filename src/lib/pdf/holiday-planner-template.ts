import {
  formatHifzRecordDisplay,
  formatRubAsHizbQuarters,
  type HifzTermRecordView,
} from "@/lib/daarul-quran/hifz";
import {
  computeHolidayWeeks,
  formatShortHumanDate,
} from "@/lib/daarul-quran/planner-calendar";
import {
  DEFAULT_SCHOOL_IDENTITY,
  type CanonicalSchoolIdentity,
} from "@/lib/settings/school-identity";
import {
  escapePdfHtml,
  getCrestLogoBase64,
  getLogoBase64,
} from "@/lib/pdf/templates";

export interface HolidayPlannerStudentInput {
  studentId: string;
  fullName: string;
  admissionNumber: string;
  hifzRecord: HifzTermRecordView | null;
}

export interface HolidayPlannerTemplateProps {
  circleName: string;
  termName: string;
  sessionLabel: string;
  vacationDate: string | null;
  resumptionDate: string | null;
  circleTeacherName: string | null;
  schoolIdentity?: CanonicalSchoolIdentity;
  students: HolidayPlannerStudentInput[];
}

const SALAH_BOXES = [
  { code: "F", title: "Fajr" },
  { code: "D", title: "Dhuhr" },
  { code: "A", title: "Asr" },
  { code: "M", title: "Maghrib" },
  { code: "I", title: "Isha" },
] as const;

function blankLine(width = "100%"): string {
  return `<span style="display: inline-block; width: ${width}; border-bottom: 1px dotted #475569; min-height: 11px;">&nbsp;</span>`;
}

function formatTermTitle(termName: string): string {
  const lower = termName.trim().toLowerCase();
  if (lower === "first") return "First Term";
  if (lower === "second") return "Second Term";
  if (lower === "third") return "Third Term";
  return termName;
}

/**
 * Generates standalone, vector-sharp A4 HTML for the Daarul-Qur'an Holiday
 * Muroja'ah Planner (one A4 page per active student).
 */
export function generateHolidayMurojaahPlannerHtml({
  circleName,
  termName,
  sessionLabel,
  vacationDate,
  resumptionDate,
  circleTeacherName,
  schoolIdentity = DEFAULT_SCHOOL_IDENTITY,
  students,
}: HolidayPlannerTemplateProps): string {
  const logoDataUri = getLogoBase64();
  const crestLogoDataUri = getCrestLogoBase64();
  const { weeks, hasRealDates } = computeHolidayWeeks(vacationDate, resumptionDate);
  const vacationDisplay = formatShortHumanDate(vacationDate);
  const resumptionDisplay = formatShortHumanDate(resumptionDate);
  const termDisplay = formatTermTitle(termName);
  const contactPhone = schoolIdentity.phoneSecondary;
  const contactEmail = schoolIdentity.emailSecondary;

  // Slightly tighten row padding when a holiday spans 5+ weeks so the planner always fits 1 A4 page
  const isLongHoliday = weeks.length >= 5;
  const dailyCellPad = isLongHoliday ? "2px 2px" : "3px 3px";
  const weeklyCellPad = isLongHoliday ? "3px 4px" : "4px 5px";

  const pagesHtml = students
    .map((student, pageIndex) => {
      const isLastPage = pageIndex === students.length - 1;
      const hifz = student.hifzRecord;
      const display = formatHifzRecordDisplay(hifz);
      const totalToDate =
        hifz?.progressUnit === "hizb" && hifz.hifzEndRub !== null
          ? formatRubAsHizbQuarters(hifz.hifzEndRub, true)
          : display.endLabel;
      const revisionText =
        hifz?.revisionFrom || hifz?.revisionTo
          ? `${escapePdfHtml(hifz?.revisionFrom ?? "")} &rarr; ${escapePdfHtml(hifz?.revisionTo ?? "")}`
          : blankLine("180px");
      const homeTargetText = display.nextTermTargetLabel
        ? escapePdfHtml(display.nextTermTargetLabel)
        : blankLine("120px");
      const unitBadge =
        hifz?.progressUnit === "surah" ? "Surah Track" : "Hizb / Quarter Track";

      const dailyRowsHtml = weeks
        .map((week) => {
          const dayCellsHtml = Array.from({ length: 7 }, (_, dIdx) => {
            const cell = week.days[dIdx];
            if (!cell) {
              return `<td style="padding: ${dailyCellPad}; border: 1px solid #94a3b8; background: #f8fafc;"></td>`;
            }
            const boxesHtml = SALAH_BOXES.map(
              (s) =>
                `<span style="display: inline-flex; flex-direction: column; align-items: center; gap: 1px;">
                  <span style="font-size: 6px; font-weight: 700; color: #475569; line-height: 1;">${s.code}</span>
                  <span style="display: inline-block; width: 9px; height: 9px; border: 1px solid #334155; border-radius: 1px; background: #ffffff;"></span>
                </span>`
            ).join("");

            return `
              <td style="padding: ${dailyCellPad}; border: 1px solid #94a3b8; text-align: center; vertical-align: middle;">
                <div style="font-size: 6.8px; font-weight: 800; color: #172554; margin-bottom: 2px;">${escapePdfHtml(cell.dayLabel)}</div>
                <div style="display: flex; justify-content: center; gap: 2px;">${boxesHtml}</div>
              </td>
            `;
          }).join("");

          return `
            <tr>
              <td style="padding: ${dailyCellPad}; border: 1px solid #94a3b8; background: #f1f5f9; font-weight: 800; color: #172554; width: 13%; text-align: left;">
                <div style="font-size: 7.5px;">Week ${week.weekNumber}</div>
                <div style="font-size: 6.8px; font-weight: 600; color: #475569; margin-top: 1px;">
                  ${week.dateRangeLabel ? escapePdfHtml(week.dateRangeLabel) : blankLine("56px")}
                </div>
              </td>
              ${dayCellsHtml}
            </tr>
          `;
        })
        .join("");

      const weeklyLogRowsHtml = weeks
        .map(
          (week) => `
            <tr>
              <td style="padding: ${weeklyCellPad}; border: 1px solid #94a3b8; font-weight: 700; color: #172554; background: #f8fafc; width: 16%;">
                Wk ${week.weekNumber}${week.dateRangeLabel ? ` <span style="font-weight: 500; color: #475569; font-size: 7px;">(${escapePdfHtml(week.dateRangeLabel)})</span>` : ""}
              </td>
              <td style="padding: ${weeklyCellPad}; border: 1px solid #94a3b8; width: 34%;"></td>
              <td style="padding: ${weeklyCellPad}; border: 1px solid #94a3b8; width: 14%;"></td>
              <td style="padding: ${weeklyCellPad}; border: 1px solid #94a3b8; width: 20%;"></td>
              <td style="padding: ${weeklyCellPad}; border: 1px solid #94a3b8; width: 16%;"></td>
            </tr>
          `
        )
        .join("");

      return `
        <div class="planner-page${isLastPage ? "" : " page-break"}">
          ${logoDataUri ? `<img src="${logoDataUri}" class="watermark" alt="Watermark" />` : ""}
          <div class="page-content">
            <!-- LETTERHEAD -->
            <div class="header">
              <div class="header-top">
                ${logoDataUri ? `<img src="${logoDataUri}" class="logo" alt="Logo" />` : `<div style="width: 52px;"></div>`}
                <div class="header-center">
                  <p dir="rtl" class="arabic-title">${escapePdfHtml(schoolIdentity.schoolNameAr)}</p>
                  <h1 class="eng-title">${escapePdfHtml(schoolIdentity.schoolNameEn.toUpperCase())}</h1>
                  <p class="sub-title">DAARUL-QUR'AN SECTION &bull; ${escapePdfHtml(schoolIdentity.address)}</p>
                  <p class="contacts">Tel: ${escapePdfHtml(contactPhone)} &bull; Email: ${escapePdfHtml(contactEmail)}</p>
                </div>
                ${crestLogoDataUri ? `<img src="${crestLogoDataUri}" class="logo" alt="Crest" />` : `<div style="width: 52px;"></div>`}
              </div>

              <div class="title-banner">
                <div>
                  <h2>HOLIDAY MUROJA'AH PLANNER</h2>
                  <p class="subtitle-en">Daily Qur'an Revision Tracker &bull; Two (2) Pages After Every Salah</p>
                </div>
                <div dir="rtl" class="title-ar">
                  <div class="ar-main">خطة ومتابعة المراجعة في العطلة</div>
                  <div class="ar-sub">صفحتان بعد كل صلاة يومياً</div>
                </div>
              </div>
            </div>

            <!-- STUDENT & HIFZ SNAPSHOT -->
            <div class="meta-box">
              <div class="meta-row">
                <div class="meta-cell" style="flex: 5;">
                  <span class="lbl">STUDENT NAME:</span>
                  <span class="val-strong">${escapePdfHtml(student.fullName.toUpperCase())}</span>
                </div>
                <div class="meta-cell" style="flex: 3;">
                  <span class="lbl">ADMISSION NO:</span>
                  <span class="val-mono">${escapePdfHtml(student.admissionNumber)}</span>
                </div>
                <div class="meta-cell" style="flex: 4;">
                  <span class="lbl">CIRCLE:</span>
                  <span class="val-strong">${escapePdfHtml(circleName)}</span>
                </div>
              </div>
              <div class="meta-row">
                <div class="meta-cell" style="flex: 4;">
                  <span class="lbl">TERM &amp; SESSION:</span>
                  <span class="val">${escapePdfHtml(termDisplay)} &bull; ${escapePdfHtml(sessionLabel)}</span>
                </div>
                <div class="meta-cell" style="flex: 4;">
                  <span class="lbl">VACATION DATE:</span>
                  <span class="val">${vacationDisplay ? escapePdfHtml(vacationDisplay) : blankLine("90px")}</span>
                </div>
                <div class="meta-cell" style="flex: 4;">
                  <span class="lbl">RESUMPTION DATE:</span>
                  <span class="val">${resumptionDisplay ? escapePdfHtml(resumptionDisplay) : blankLine("90px")}</span>
                </div>
              </div>
              <div class="meta-row" style="background: #eff6ff;">
                <div class="meta-cell" style="flex: 4;">
                  <span class="lbl">MEMORIZED THIS TERM (${escapePdfHtml(unitBadge)}):</span>
                  <span class="val-strong">${display.thisTermLabel ? escapePdfHtml(display.thisTermLabel) : blankLine("85px")}</span>
                </div>
                <div class="meta-cell" style="flex: 4;">
                  <span class="lbl">TOTAL MEMORIZED TO DATE:</span>
                  <span class="val-strong">${totalToDate ? escapePdfHtml(totalToDate) : blankLine("85px")}</span>
                </div>
                <div class="meta-cell" style="flex: 4;">
                  <span class="lbl">HOME TARGET (NEXT TERM):</span>
                  <span class="val-strong">${homeTargetText}</span>
                </div>
              </div>
              <div class="meta-row" style="background: #fffbeb;">
                <div class="meta-cell" style="flex: 12;">
                  <span class="lbl">ASSIGNED HOLIDAY REVISION PORTION (FROM &rarr; TO):</span>
                  <span class="val-strong">${revisionText}</span>
                </div>
              </div>
            </div>

            <!-- DAILY SALAH CHECKLIST -->
            <div class="section-head">
              <span>1. DAILY REVISION CHECKLIST &mdash; Tick each box after revising 2 pages (F=Fajr, D=Dhuhr, A=Asr, M=Maghrib, I=Isha)</span>
              <span dir="rtl" class="ar-head">المتابعة اليومية (صفحتان بعد كل صلاة)</span>
            </div>
            <table class="grid-table">
              <thead>
                <tr>
                  <th style="width: 13%; text-align: left;">Week / Dates</th>
                  <th>Day 1</th>
                  <th>Day 2</th>
                  <th>Day 3</th>
                  <th>Day 4</th>
                  <th>Day 5</th>
                  <th>Day 6</th>
                  <th>Day 7</th>
                </tr>
              </thead>
              <tbody>
                ${dailyRowsHtml}
              </tbody>
            </table>
            ${!hasRealDates ? `<p class="hint-note">Term vacation / resumption dates were not set; please write each week's calendar dates in the first column.</p>` : ""}

            <!-- WEEKLY LOG TABLE -->
            <div class="section-head" style="margin-top: 6px;">
              <span>2. WEEKLY MUROJA'AH SUMMARY LOG</span>
              <span dir="rtl" class="ar-head">سجل المراجعة الأسبوعي</span>
            </div>
            <table class="grid-table">
              <thead>
                <tr>
                  <th style="width: 16%; text-align: left;">Week</th>
                  <th style="width: 34%; text-align: left;">Portion Revised (From &ndash; To)</th>
                  <th style="width: 14%;">Times Recited</th>
                  <th style="width: 20%; text-align: left;">Recited To</th>
                  <th style="width: 16%;">Parent Initials</th>
                </tr>
              </thead>
              <tbody>
                ${weeklyLogRowsHtml}
              </tbody>
            </table>

            <!-- BILINGUAL PARENT GUIDE & TEACHER INFO -->
            <div class="guide-box">
              <div class="guide-en">
                <strong>Parent / Guardian Guide:</strong>
                Listen to your child's daily recitation, tick the 5 Salah boxes (2 pages after each prayer), sign the weekly log, and protect regular sleep and Qur'an revision routines throughout the holiday.
              </div>
              <div dir="rtl" class="guide-ar">
                <strong>إرشادات لولي الأمر:</strong>
                يرجى الاستماع إلى تلاوة الطالب يومياً، والتأكد من مراجعة صفحتين بعد كل صلاة، والتوقيع أسبوعياً، والمحافظة على النوم المبكر وبرنامج المراجعة خلال العطلة.
              </div>
            </div>

            <!-- SIGNATURES, RESUMPTION TEST & CONTACT -->
            <div class="bottom-grid">
              <div class="comment-card">
                <div class="card-lbl">PARENT / GUARDIAN COMMENT, SIGNATURE &amp; DATE:</div>
                <div class="hand-line"></div>
                <div class="sig-inline">
                  <span>Signature: ______________________</span>
                  <span>Date: _______________</span>
                </div>
              </div>
              <div class="comment-card">
                <div class="card-lbl">CIRCLE TEACHER'S REMARK &amp; RESUMPTION TEST:</div>
                <div class="hand-line"></div>
                <div class="sig-inline">
                  <span>Resumption Test Score/Rating: ___________________</span>
                  <span>Teacher: ${circleTeacherName ? escapePdfHtml(circleTeacherName) : "________________"}</span>
                </div>
              </div>
            </div>

            <!-- CLOSING DU'A & FOOTER -->
            <div class="dua-bar">
              <span dir="rtl" class="dua-ar">اللهم بارك له في القرآن ووفقه لحفظه والعمل به واجعله نوراً له في الدنيا والآخرة</span>
              <span class="dua-en">May Allah bless your child with the Qur'an, grant steadfast retention, and make it a light in both worlds. Ameen.</span>
            </div>
            <div class="footer-meta">
              <span>${escapePdfHtml(schoolIdentity.schoolNameEn)} &bull; Daarul-Qur'an Holiday Muroja'ah Planner</span>
              <span>School Office Contact: ${escapePdfHtml(contactPhone)}</span>
            </div>
          </div>
        </div>
      `;
    })
    .join("\n");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <link href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Inter:wght@400;600;700;800;900&display=swap" rel="stylesheet" />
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
    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
      color: #0f172a;
      background: #ffffff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .planner-page {
      position: relative;
      width: 210mm;
      height: 297mm;
      padding: 7mm 8mm;
      overflow: hidden;
      background: #ffffff;
    }
    .page-break {
      page-break-after: always;
      break-after: page;
    }
    .watermark {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      width: 290px;
      height: 290px;
      opacity: 0.04;
      pointer-events: none;
      z-index: 0;
    }
    .page-content {
      position: relative;
      z-index: 1;
      height: 100%;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .header {
      border-bottom: 2px solid #0f172a;
      padding-bottom: 5px;
    }
    .header-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .logo {
      width: 52px;
      height: 52px;
      object-fit: contain;
    }
    .header-center {
      flex: 1;
      text-align: center;
    }
    .arabic-title {
      font-family: 'Amiri', serif;
      font-size: 16px;
      font-weight: 700;
      color: #1e3a8a;
      line-height: 1.15;
    }
    .eng-title {
      font-size: 13.5px;
      font-weight: 900;
      color: #172554;
      letter-spacing: -0.2px;
      line-height: 1.15;
    }
    .sub-title {
      font-size: 8.5px;
      font-weight: 700;
      color: #334155;
      margin-top: 1px;
    }
    .contacts {
      font-size: 8px;
      color: #475569;
    }
    .title-banner {
      margin-top: 5px;
      padding: 4px 10px;
      background: #172554;
      color: #ffffff;
      border-radius: 3px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .title-banner h2 {
      font-size: 11.5px;
      font-weight: 900;
      letter-spacing: 0.6px;
    }
    .subtitle-en {
      font-size: 7.5px;
      opacity: 0.9;
      margin-top: 1px;
    }
    .title-ar {
      text-align: right;
      font-family: 'Amiri', serif;
    }
    .ar-main {
      font-size: 13.5px;
      font-weight: 700;
      line-height: 1.1;
    }
    .ar-sub {
      font-size: 8.5px;
      opacity: 0.92;
    }
    .meta-box {
      margin-top: 6px;
      border: 1px solid #0f172a;
      font-size: 8.2px;
    }
    .meta-row {
      display: flex;
      border-bottom: 1px solid #334155;
    }
    .meta-row:last-child {
      border-bottom: none;
    }
    .meta-cell {
      padding: 3.5px 6px;
      border-right: 1px solid #334155;
      display: flex;
      align-items: baseline;
      gap: 4px;
      flex-wrap: wrap;
    }
    .meta-cell:last-child {
      border-right: none;
    }
    .lbl {
      font-size: 7px;
      font-weight: 700;
      color: #475569;
      text-transform: uppercase;
    }
    .val {
      font-weight: 700;
      color: #0f172a;
    }
    .val-strong {
      font-weight: 800;
      color: #172554;
    }
    .val-mono {
      font-family: monospace;
      font-weight: 700;
      color: #0f172a;
    }
    .section-head {
      margin-top: 5px;
      background: #e2e8f0;
      border: 1px solid #0f172a;
      border-bottom: none;
      padding: 3px 7px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 7.8px;
      font-weight: 800;
      color: #0f172a;
      text-transform: uppercase;
    }
    .ar-head {
      font-family: 'Amiri', serif;
      font-size: 10px;
      font-weight: 700;
      text-transform: none;
    }
    .grid-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 7.8px;
    }
    .grid-table th {
      background: #1e3a8a;
      color: #ffffff;
      padding: 3px 4px;
      border: 1px solid #0f172a;
      font-size: 7.3px;
      font-weight: 700;
      text-align: center;
    }
    .hint-note {
      font-size: 7px;
      color: #64748b;
      margin-top: 2px;
      font-style: italic;
    }
    .guide-box {
      margin-top: 6px;
      border: 1px solid #cbd5e1;
      background: #f8fafc;
      padding: 4px 7px;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      border-radius: 2px;
    }
    .guide-en {
      font-size: 7.4px;
      line-height: 1.35;
      color: #1e293b;
    }
    .guide-ar {
      font-family: 'Amiri', serif;
      font-size: 9.5px;
      line-height: 1.35;
      color: #1e293b;
      text-align: right;
    }
    .bottom-grid {
      margin-top: 5px;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
    }
    .comment-card {
      border: 1px solid #94a3b8;
      padding: 5px 7px;
      background: #ffffff;
    }
    .card-lbl {
      font-size: 7.2px;
      font-weight: 800;
      color: #172554;
      text-transform: uppercase;
    }
    .hand-line {
      border-bottom: 1px dotted #64748b;
      height: 18px;
      margin-top: 2px;
    }
    .sig-inline {
      margin-top: 6px;
      display: flex;
      justify-content: space-between;
      font-size: 7.3px;
      font-weight: 600;
      color: #334155;
    }
    .dua-bar {
      margin-top: 5px;
      border-top: 1.5px solid #172554;
      border-bottom: 1px solid #cbd5e1;
      padding: 4px 6px;
      text-align: center;
      background: #f8fafc;
    }
    .dua-ar {
      display: block;
      font-family: 'Amiri', serif;
      font-size: 11px;
      font-weight: 700;
      color: #172554;
    }
    .dua-en {
      display: block;
      font-size: 7.2px;
      color: #475569;
      margin-top: 1px;
    }
    .footer-meta {
      margin-top: 3px;
      display: flex;
      justify-content: space-between;
      font-size: 7px;
      color: #64748b;
      font-weight: 600;
    }
  </style>
</head>
<body>
  ${pagesHtml}
</body>
</html>`;
}
