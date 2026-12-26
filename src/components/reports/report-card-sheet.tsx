"use client";

import * as React from "react";
import Image from "next/image";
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

export interface ReportCardSheetProps {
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
  pageBreakAfter?: boolean;
  schoolIdentity?: CanonicalSchoolIdentity;
  /** Admin/staff print toggle: show/hide class POSITION value (default true). */
  showPosition?: boolean;
  /** Admin/staff print toggle: show/hide ATTENDANCE days value (default true). */
  showAttendance?: boolean;
}

export function ReportCardSheet({
  classInfo,
  student,
  pageBreakAfter = false,
  schoolIdentity = DEFAULT_SCHOOL_IDENTITY,
  showAttendance = true,
}: ReportCardSheetProps) {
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

  // Term Title
  const termLabel =
    classInfo.termName === "first"
      ? "FIRST TERM"
      : classInfo.termName === "second"
        ? "SECOND TERM"
        : "THIRD TERM";
  const examTitle = `${termLabel} EXAMINATION ${classInfo.sessionLabel}`;

  // Contact details
  const phoneNumbers = isPrimary
    ? "08062613710, 07031625392, 08057762675"
    : "07066650238, 08035553148, 08057762675";
  const schoolEmail = isPrimary
    ? "almuminuminternationalacademy@gmail.com"
    : "almuminuminternational@gmail.com";

  return (
    <div
      className={`relative mx-auto bg-white text-slate-900 border border-slate-300 p-6 md:p-8 max-w-[210mm] min-h-[297mm] flex flex-col justify-between font-sans print:border-none print:shadow-none print:p-[7mm] print:m-0 print:max-w-none print:w-[210mm] print:h-[297mm] print:min-h-0 print:max-h-[297mm] print:overflow-hidden print:break-inside-avoid ${pageBreakAfter ? "break-after-page print:break-after-page" : ""
        }`}
      style={{
        boxSizing: "border-box",
      }}
    >
      {/* Background Watermark Crest */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.05] z-0 overflow-hidden">
        <div className="relative w-[340px] h-[340px]">
          <Image
            src="/brand-logo.png"
            alt="School Crest Watermark"
            fill
            className="object-contain"
            priority
          />
        </div>
      </div>

      <div className="relative z-10 flex flex-col h-full justify-between">
        {/* HEADER SECTION */}
        <header className="border-b-2 border-slate-900 pb-3 print:pb-1.5">
          <div className="flex items-center justify-between gap-3 print:gap-2">
            {/* Left Crest */}
            <div className="shrink-0">
              <div className="relative w-16 h-16 sm:w-20 sm:h-20 print:w-14 print:h-14">
                <Image
                  src="/brand-logo.png"
                  alt="Al-Muminun Logo"
                  fill
                  className="object-contain"
                  priority
                />
              </div>
            </div>

            {/* School Header Text */}
            <div className="text-center flex-1 px-1">
              <p
                dir="rtl"
                className="text-base sm:text-lg font-bold text-blue-900 leading-tight font-serif"
              >
                {schoolIdentity.schoolNameAr}
              </p>
              <h1 className="text-sm sm:text-base md:text-lg font-black tracking-tight text-blue-950 uppercase leading-snug">
                {schoolIdentity.schoolNameEn}
              </h1>
              <p className="text-[10px] sm:text-xs font-semibold text-slate-700 uppercase tracking-wide">
                NURSERY, PRIMARY AND SECONDARY SCHOOL
              </p>
              <p className="text-[9px] sm:text-[10px] text-slate-600 font-medium mt-0.5">
                Angwan Gwari New Site Kwamba, Suleja, Niger State.
              </p>
              <p className="text-[8.5px] sm:text-[9.5px] text-slate-600 font-medium">
                Tel: {phoneNumbers} • Email: {schoolEmail}
              </p>
            </div>

            {/* Right Crest */}
            <div className="shrink-0">
              <div className="relative w-16 h-16 sm:w-20 sm:h-20 print:w-14 print:h-14">
                <Image
                  src="/crest-logo.png"
                  alt="Al-Muminun Crest"
                  fill
                  className="object-contain"
                  priority
                />
              </div>
            </div>
          </div>

          {/* Title Banner */}
          <div className="mt-3 print:mt-1.5 text-center border-t border-red-600 pt-1.5 print:pt-1">
            <h2
              dir="rtl"
              className="text-lg sm:text-xl print:text-base font-extrabold text-red-600 font-serif leading-none tracking-wide"
            >
              {titleArabic}
            </h2>
            <h3 className="text-xs sm:text-sm print:text-xs font-black text-red-700 tracking-wider uppercase mt-0.5">
              {titleEnglish}
            </h3>
          </div>

          {/* Demographic Metadata Bar */}
          <div className="mt-3 print:mt-1.5 border border-slate-900 rounded-xs text-[10px] sm:text-[11px] print:text-[9.5px] font-semibold divide-y divide-slate-800 bg-slate-50/50">
            <div className="grid grid-cols-12 divide-x divide-slate-800">
              <div className="col-span-12 sm:col-span-7 px-2.5 py-1 flex items-center gap-1.5">
                <span className="text-slate-600 uppercase font-bold text-[9.5px]">EXAMINATION:</span>
                <span className="font-extrabold text-blue-950">{examTitle}</span>
              </div>
              <div className="col-span-12 sm:col-span-5 px-2.5 py-1 flex items-center justify-between">
                <span className="text-slate-600 uppercase font-bold text-[9.5px]">
                  CLASS:
                </span>
                <span className="font-extrabold text-blue-950 uppercase">{classInfo.className}</span>
              </div>
            </div>

            <div className="grid grid-cols-12 divide-x divide-slate-800">
              <div className="col-span-12 sm:col-span-6 px-2.5 py-1 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-600 uppercase font-bold text-[9.5px]">
                    {isPrimary ? "PUPIL'S NAME:" : "STUDENT'S NAME:"}
                  </span>
                  <span className="font-black text-blue-950 uppercase text-[11px] sm:text-[12px]">
                    {student.fullName}
                  </span>
                </div>
                <span dir="rtl" className="text-slate-500 text-[10px] font-serif shrink-0">
                  إسم الطالب/ة
                </span>
              </div>

              <div className="col-span-6 sm:col-span-3 px-2 py-1 flex items-center justify-between">
                <span className="text-slate-600 uppercase font-bold text-[9px]">NO. IN CLASS:</span>
                <span className="font-extrabold text-blue-950">{classInfo.totalStudentsInClass}</span>
              </div>

              <div className="col-span-6 sm:col-span-3 px-2 py-1 flex items-center justify-between bg-blue-50/60">
                <span className="text-blue-900 uppercase font-extrabold text-[9px]">OVERALL GRADE:</span>
                <span className="font-black text-blue-950 text-[10.5px] uppercase">
                  {student.enrolledSubjectCount > 0 ? student.grade.remark : ""}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-12 divide-x divide-slate-800 bg-slate-100/50">
              <div className="col-span-6 px-2.5 py-1 flex items-center gap-1.5">
                <span className="text-slate-600 uppercase font-bold text-[9px]">ADMISSION NO:</span>
                <span className="font-mono font-bold text-slate-800">{student.admissionNumber}</span>
              </div>
              <div className="col-span-6 px-2.5 py-1 flex items-center justify-between">
                <span className="text-slate-600 uppercase font-bold text-[9px]">ATTENDANCE:</span>
                <span className="font-bold text-slate-800">
                  {showAttendance
                    ? `${student.attendancePresent} / ${student.attendanceTotalDays || "-"} Days`
                    : ""}
                </span>
              </div>
            </div>
          </div>
        </header>

        {/* 10-COLUMN MIRRORED BILINGUAL SCORE TABLE */}
        <main className="my-2.5 print:my-1.5 flex-1 overflow-x-auto print:overflow-visible">
          <table className="w-full border-collapse border border-slate-900 text-[9.5px] sm:text-[10.5px] print:text-[9px] print:leading-tight break-inside-avoid print:break-inside-avoid">
            <thead>
              <tr className="bg-blue-950 text-white font-bold text-center border-b border-slate-900 divide-x divide-slate-700 leading-tight">
                {/* English Columns */}
                <th className="py-1 px-1.5 text-left w-[22%] uppercase font-extrabold">SUBJECT</th>
                <th className="py-1 px-1 text-center w-[10%]">
                  C.A TEST
                  <span className="block text-[7.5px] font-normal opacity-90">40 (20+20)</span>
                </th>
                <th className="py-1 px-1 text-center w-[7%]">
                  EXAM
                  <span className="block text-[7.5px] font-normal opacity-90">60</span>
                </th>
                <th className="py-1 px-1 text-center w-[7%]">
                  OBT.
                  <span className="block text-[7.5px] font-normal opacity-90">100</span>
                </th>
                <th className="py-1 px-1 text-center w-[7%] font-extrabold bg-blue-900">MARKS</th>

                {/* Center Remarks Column */}
                <th className="py-1 px-1 text-center w-[12%] bg-slate-900">
                  REMARKS
                  <span dir="rtl" className="block text-[8px] font-serif opacity-90">
                    ملاحظات
                  </span>
                </th>

                {/* Arabic Columns */}
                <th className="py-1 px-1 text-center w-[7%] font-extrabold bg-blue-900 font-serif">
                  المحصلة
                  <span className="block text-[7.5px] font-sans opacity-90">۱۰۰</span>
                </th>
                <th className="py-1 px-1 text-center w-[7%] font-serif">
                  الإمتحان
                  <span className="block text-[7.5px] font-sans opacity-90">٦٠</span>
                </th>
                <th className="py-1 px-1 text-center w-[10%] font-serif">
                  التمرين
                  <span className="block text-[7.5px] font-sans opacity-90">٤٠ (۲۰+۲۰)</span>
                </th>
                <th dir="rtl" className="py-1 px-1.5 text-right w-[18%] font-serif uppercase font-extrabold">
                  المواد الدراسية
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-300">
              {student.subjects.map((sub, idx) => {
                const isEven = idx % 2 === 0;
                const hasScore = sub.obtained !== null;

                return (
                  <tr
                    key={sub.sectionSubjectId}
                    className={`divide-x divide-slate-300 hover:bg-blue-50/30 transition-colors break-inside-avoid print:break-inside-avoid ${isEven ? "bg-white" : "bg-slate-50/60"
                      }`}
                  >
                    {/* 1. English Subject */}
                    <td className="py-1 print:py-[2px] px-1.5 font-semibold text-slate-900 uppercase">
                      {sub.subjectName}
                    </td>

                    {/* 2. CA Total */}
                    <td className="py-1 print:py-[2px] px-1 text-center font-mono font-medium text-slate-800">
                      {sub.caTotal !== null ? sub.caTotal : "-"}
                    </td>

                    {/* 3. Exam */}
                    <td className="py-1 print:py-[2px] px-1 text-center font-mono font-medium text-slate-800">
                      {sub.exam !== null ? sub.exam : "-"}
                    </td>

                    {/* 4. Obtainable */}
                    <td className="py-1 print:py-[2px] px-1 text-center font-mono text-slate-500">100</td>

                    {/* 5. Total Obtained */}
                    <td className="py-1 print:py-[2px] px-1 text-center font-mono font-black text-blue-950 bg-blue-50/40">
                      {sub.obtained !== null ? sub.obtained : "-"}
                    </td>

                    {/* 6. Remarks */}
                    <td className="py-1 print:py-[2px] px-1 text-center font-bold text-[9px] print:text-[8.5px] text-slate-800">
                      {hasScore ? (
                        <span>
                          {sub.gradeInfo?.remark || "-"}
                        </span>
                      ) : (
                        <span className="text-slate-400 font-normal">-</span>
                      )}
                    </td>

                    {/* 7. Arabic Total Obtained */}
                    <td className="py-1 print:py-[2px] px-1 text-center font-serif font-bold text-blue-950 bg-blue-50/40">
                      {sub.obtained !== null ? toArabicNumerals(sub.obtained) : "-"}
                    </td>

                    {/* 8. Arabic Exam */}
                    <td className="py-1 print:py-[2px] px-1 text-center font-serif text-slate-800">
                      {sub.exam !== null ? toArabicNumerals(sub.exam) : "-"}
                    </td>

                    {/* 9. Arabic CA */}
                    <td className="py-1 print:py-[2px] px-1 text-center font-serif text-slate-800">
                      {sub.caTotal !== null ? toArabicNumerals(sub.caTotal) : "-"}
                    </td>

                    {/* 10. Arabic Subject Name */}
                    <td dir="rtl" className="py-1 print:py-[2px] px-1.5 font-serif font-bold text-slate-900 text-right">
                      {sub.arabicName}
                    </td>
                  </tr>
                );
              })}

              {/* TOTAL ROW */}
              <tr className="bg-slate-200/90 font-black border-t-2 border-slate-900 divide-x divide-slate-400 text-slate-950">
                <td className="py-1.5 px-2 text-left tracking-wider uppercase font-black">TOTAL</td>
                <td colSpan={2} className="py-1.5 text-center text-slate-600 font-medium text-[9px]">
                  {student.enrolledSubjectCount} SUBJECTS
                </td>
                <td className="py-1.5 px-1 text-center font-mono font-extrabold">
                  {student.totalObtainable}
                </td>
                <td className="py-1.5 px-1 text-center font-mono text-xs font-black text-blue-950 bg-blue-100/70">
                  {student.totalObtained}
                </td>
                <td className="py-1.5 px-1 text-center text-[10px] font-black text-blue-900">
                  {student.grade.remark}
                </td>
                <td className="py-1.5 px-1 text-center font-serif text-xs font-black text-blue-950 bg-blue-100/70">
                  {toArabicNumerals(student.totalObtained)}
                </td>
                <td className="py-1.5 px-1 text-center font-serif font-bold text-slate-800">
                  {toArabicNumerals(student.totalObtainable)}
                </td>
                <td colSpan={2} dir="rtl" className="py-1.5 px-2 text-right font-serif text-xs font-black">
                  المجموع: {toArabicNumerals(student.totalObtainable)}
                </td>
              </tr>
            </tbody>
          </table>

          {/* DAARUL-QUR'AN MEMORIZATION REPORT BLOCK (Daarul-Qur'an only) */}
          {isDaarulQuran && (
            <section className="mt-2.5 print:mt-1.5 border border-slate-900 rounded-xs bg-white text-[9.5px] print:text-[8.5px] break-inside-avoid print:break-inside-avoid">
              <div className="bg-blue-950 text-white px-2.5 py-1 flex items-center justify-between border-b border-slate-900">
                <span className="font-extrabold tracking-wider uppercase text-[9.5px] print:text-[8.5px]">
                  QUR&apos;AN MEMORIZATION REPORT
                </span>
                <span dir="rtl" className="font-serif font-bold text-[11px] print:text-[10px]">
                  تقرير الحفظ
                </span>
              </div>

              {/* 1. Progress Summary Table */}
              <div className="grid grid-cols-3 divide-x divide-slate-800 border-b border-slate-800 bg-slate-50/70">
                <div className="px-2 py-1">
                  <span className="block text-[8px] font-bold uppercase text-slate-600">
                    Previously Memorized
                  </span>
                  <span className="font-extrabold text-blue-950 min-h-[1rem] block border-b border-dotted border-slate-400">
                    {hifzPrevLabel || ""}
                  </span>
                </div>
                <div className="px-2 py-1 bg-blue-50/50">
                  <span className="block text-[8px] font-bold uppercase text-blue-900">
                    Memorized This Term
                  </span>
                  <span className="font-black text-blue-950 min-h-[1rem] block border-b border-dotted border-slate-400">
                    {hifzThisTermLabel || ""}
                  </span>
                </div>
                <div className="px-2 py-1">
                  <span className="block text-[8px] font-bold uppercase text-slate-600">
                    Total Memorization
                  </span>
                  <span className="font-extrabold text-blue-950 min-h-[1rem] block border-b border-dotted border-slate-400">
                    {hifzTotalLabel || ""}
                  </span>
                </div>
              </div>

              {/* 2. Portion Memorized & 3. Term Target vs Achieved */}
              <div className="grid grid-cols-12 divide-x divide-slate-800 border-b border-slate-800">
                <div className="col-span-7 px-2 py-1">
                  <span className="text-[8px] font-bold uppercase text-slate-600 mr-1">
                    Portion Memorized This Term:
                  </span>
                  <span className="font-bold text-slate-900">
                    {hifz?.portionFrom || hifz?.portionTo
                      ? `${hifz?.portionFrom ?? ""} \u2192 ${hifz?.portionTo ?? ""}`
                      : "________________________________________"}
                  </span>
                </div>
                <div className="col-span-5 px-2 py-1">
                  <span className="text-[8px] font-bold uppercase text-slate-600 mr-1">
                    Term Target vs Achieved:
                  </span>
                  <span className="font-bold text-blue-950">
                    {hifzTargetNoQ || hifzThisTermLabel
                      ? `${hifzTargetNoQ || "—"} / ${hifzThisTermLabel || "—"}`
                      : "______________________"}
                  </span>
                </div>
              </div>

              {/* 4. Four Ratings Compact Row */}
              <div className="grid grid-cols-4 divide-x divide-slate-800 border-b border-slate-800 bg-slate-50/40 text-center">
                <div className="px-1.5 py-1">
                  <span className="block text-[7.5px] font-bold uppercase text-slate-600">
                    Retention
                  </span>
                  <span className="font-extrabold text-slate-900 min-h-[0.9rem] block">
                    {hifz?.retention || "________"}
                  </span>
                </div>
                <div className="px-1.5 py-1">
                  <span className="block text-[7.5px] font-bold uppercase text-slate-600">
                    Muroja&apos;ah Consistency
                  </span>
                  <span className="font-extrabold text-slate-900 min-h-[0.9rem] block">
                    {hifz?.murojaConsistency || "________"}
                  </span>
                </div>
                <div className="px-1.5 py-1">
                  <span className="block text-[7.5px] font-bold uppercase text-slate-600">
                    Fluency
                  </span>
                  <span className="font-extrabold text-slate-900 min-h-[0.9rem] block">
                    {hifz?.fluency || "________"}
                  </span>
                </div>
                <div className="px-1.5 py-1">
                  <span className="block text-[7.5px] font-bold uppercase text-slate-600">
                    Adab
                  </span>
                  <span className="font-extrabold text-slate-900 min-h-[0.9rem] block">
                    {hifz?.adab || "________"}
                  </span>
                </div>
              </div>

              {/* 5. Hifz Teacher's Remark & Next Term Target */}
              <div className="grid grid-cols-12 divide-x divide-slate-800 border-b border-slate-800">
                <div className="col-span-8 px-2 py-1">
                  <span className="text-[8px] font-bold uppercase text-slate-600 mr-1">
                    Hifz Teacher&apos;s Remark:
                  </span>
                  <span className="italic text-slate-900">
                    {hifz?.hifzRemark || "_____________________________________________"}
                  </span>
                </div>
                <div className="col-span-4 px-2 py-1">
                  <span className="text-[8px] font-bold uppercase text-slate-600 mr-1">
                    Next Term Target:
                  </span>
                  <span className="font-bold text-blue-950">
                    {hifzNextTargetNoQ || "______________"}
                  </span>
                </div>
              </div>

              {/* 6. Holiday Revision Portion */}
              <div className="px-2 py-1 bg-amber-50/40">
                <span className="text-[8px] font-bold uppercase text-slate-700 mr-1">
                  Holiday Revision Portion (Muroja&apos;ah):
                </span>
                <span className="font-bold text-slate-900">
                  {hifz?.revisionFrom || hifz?.revisionTo
                    ? `${hifz?.revisionFrom ?? ""} \u2192 ${hifz?.revisionTo ?? ""}`
                    : "________________________________________________________"}
                </span>
              </div>
            </section>
          )}
        </main>

        {/* FOOTER & OFFICIAL COMMENTS SECTION */}
        <footer className="border-t-2 border-slate-900 pt-2 print:pt-1.5 space-y-2.5 print:space-y-1.5 break-inside-avoid print:break-inside-avoid">
          {/* Key Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px] sm:text-[11px] print:text-[9.5px] font-bold border border-slate-800 p-2 print:p-1.5 rounded-xs bg-slate-50">
            <div>
              <span className="text-slate-600 text-[9px] block">TOTAL SUBJECTS:</span>
              <span className="text-blue-950 text-xs font-black">{student.enrolledSubjectCount}</span>
            </div>
            <div>
              <span className="text-slate-600 text-[9px] block">TOTAL SCORE / OBTAINABLE:</span>
              <span className="text-blue-950 text-xs font-black">
                {student.totalObtained} / {student.totalObtainable}
              </span>
            </div>
            <div>
              <span className="text-slate-600 text-[9px] block">PERCENTAGE & GRADE:</span>
              <span className="text-blue-950 text-xs font-black">
                {student.percentage}% ({student.grade.grade})
              </span>
            </div>
            <div>
              <span className="text-slate-600 text-[9px] block">NEXT TERM BEGINS:</span>
              <span className="text-blue-950 text-xs font-black min-h-[1rem] inline-block">
                {classInfo.nextTermBegins || ""}
              </span>
            </div>
          </div>

          {/* Teacher and Administrative Endorsements */}
          <div className="space-y-1.5 print:space-y-1 text-[10px] sm:text-[10.5px] print:text-[9.5px] break-inside-avoid print:break-inside-avoid">
            {/* Form Master Comment */}
            <div className="border border-slate-300 p-1.5 print:p-1 rounded-xs bg-white">
              <span className="font-extrabold text-blue-950 uppercase text-[9px] block">
                CLASS TEACHER&apos;S COMMENT:
              </span>
              <p className="italic text-slate-800 min-h-[1.2rem] print:min-h-[0.95rem] pt-0.5">
                {student.formTeacherRemark || ""}
              </p>
            </div>

            {/* Section Head Comment (Headmaster or Principal) */}
            <div className="border border-slate-300 p-1.5 print:p-1 rounded-xs bg-white">
              <span className="font-extrabold text-blue-950 uppercase text-[9px] block">
                {isPrimary ? "HEADMASTER / HEADMISTRESS'S COMMENT:" : "PRINCIPAL'S COMMENT:"}
              </span>
              <p className="italic text-slate-800 min-h-[1.2rem] print:min-h-[0.95rem] pt-0.5">
                {student.adminComment || ""}
              </p>
            </div>

            {/* Primary Promotion Field (if applicable) */}
          </div>

          {/* Signatures, Date & Composed School Stamp (3-column equal-width grid) */}
          {(() => {
            const sig = classInfo.signatures;
            const dateText = formatPublishedDate(classInfo.publishedAt);
            const leftSlot = sig?.leftSlot ?? null;
            const rightSlot = sig?.rightSlot ?? null;
            const showStampImg = Boolean(sig?.showStamp && sig?.stampDataUri);

            return (
              <div className="pt-1.5 print:pt-1 border-t border-slate-300 grid grid-cols-3 gap-3 items-start text-[9px] sm:text-[10px] print:text-[8.5px] break-inside-avoid print:break-inside-avoid">
                {/* LEFT COLUMN: Headmistress (Primary/Nursery), HOD (Daarul-Qur'an), or EMPTY (Secondary) */}
                <div className="text-center">
                  {leftSlot ? (
                    <div className="flex flex-col items-center">
                      <div className="w-4/5 h-[15.5mm] print:h-[14.5mm] border-b border-slate-800 flex items-end justify-center pb-[1.5mm]">
                        {leftSlot.imageDataUri ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={leftSlot.imageDataUri}
                            alt={leftSlot.labelEn}
                            className="max-h-[13.5mm] max-w-[75%] w-auto h-auto object-contain block"
                          />
                        ) : null}
                      </div>
                      <p className="font-bold uppercase text-slate-800 mt-1 leading-tight">
                        {leftSlot.labelEn}
                      </p>
                      <p dir="rtl" className="text-slate-500 font-serif text-[8.5px] leading-tight">
                        {leftSlot.labelAr}
                      </p>
                    </div>
                  ) : null}
                </div>

                {/* MIDDLE COLUMN: Published Date */}
                <div className="text-center flex flex-col items-center">
                  <div className="w-4/5 h-[15.5mm] print:h-[14.5mm] border-b border-slate-800 flex items-end justify-center pb-[1.5mm]">
                    <span className="text-[9.5px] font-mono font-semibold text-slate-800">
                      {dateText}
                    </span>
                  </div>
                  <p className="font-bold uppercase text-slate-800 mt-1 leading-tight">DATE</p>
                  <p dir="rtl" className="text-slate-500 font-serif text-[8.5px] leading-tight">
                    التاريخ
                  </p>
                </div>

                {/* RIGHT COLUMN: Principal Signature + Composed School Stamp Below */}
                <div className="text-center flex flex-col items-center">
                  {rightSlot ? (
                    <>
                      <div className="w-4/5 h-[15.5mm] print:h-[14.5mm] border-b border-slate-800 flex items-end justify-center pb-[1.5mm]">
                        {rightSlot.imageDataUri ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={rightSlot.imageDataUri}
                            alt={rightSlot.labelEn}
                            className="max-h-[13.5mm] max-w-[75%] w-auto h-auto object-contain block"
                          />
                        ) : null}
                      </div>
                      <p className="font-bold uppercase text-slate-800 mt-1 leading-tight">
                        {rightSlot.labelEn}
                      </p>
                      <p dir="rtl" className="text-slate-500 font-serif text-[8.5px] leading-tight">
                        {rightSlot.labelAr}
                      </p>

                      {showStampImg && sig?.stampDataUri ? (
                        <div
                          className="relative mx-auto mt-[2.5mm] select-none"
                          style={{
                            width: `${STAMP_MANIFEST.widthMm}mm`,
                            height: `${STAMP_MANIFEST.heightMm}mm`,
                          }}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={sig.stampDataUri}
                            alt="Official School Stamp"
                            className="w-full h-full object-contain block"
                          />
                          {sig.stampFillSignAndDate && sig.principalDataUriForStamp ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={sig.principalDataUriForStamp}
                              alt=""
                              aria-hidden="true"
                              className="absolute object-contain pointer-events-none"
                              style={{
                                left: `${STAMP_MANIFEST.principalSignaturePlacement.x * 100}%`,
                                top: `${STAMP_MANIFEST.principalSignaturePlacement.y * 100}%`,
                                width: `${STAMP_MANIFEST.principalSignaturePlacement.width * 100}%`,
                                height: `${STAMP_MANIFEST.principalSignaturePlacement.height * 100}%`,
                              }}
                            />
                          ) : null}
                          {sig.stampFillSignAndDate && dateText ? (
                            <span
                              className="absolute text-center font-mono font-semibold pointer-events-none leading-none"
                              style={{
                                left: `${STAMP_MANIFEST.dateLine.xStart * 100}%`,
                                width: `${(STAMP_MANIFEST.dateLine.xEnd - STAMP_MANIFEST.dateLine.xStart) * 100}%`,
                                top: `${STAMP_MANIFEST.dateLine.y * 100}%`,
                                transform: "translateY(-95%)",
                                fontSize: "7px",
                                color: "#2b3a4b",
                              }}
                            >
                              {dateText}
                            </span>
                          ) : null}
                        </div>
                      ) : null}
                    </>
                  ) : null}
                </div>
              </div>
            );
          })()}

          {/* Official Footer Credit (no dashed stamp placeholder, zero overlap with stamp) */}
          <div className="pt-1 border-t border-slate-200 text-[7.5px] text-slate-500">
            <p>Official Academic Record • {schoolIdentity.schoolNameEn}</p>
            <p className="text-[7px] text-slate-400 font-mono">
              System Engineered by Edgetechnical Solutions Limited • Tel: 08102301860
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
