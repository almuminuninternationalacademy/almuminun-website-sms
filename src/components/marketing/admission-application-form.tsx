"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { applicationSchema, type ApplicationInput } from "@/lib/marketing/schema";
import { submitApplicationAction } from "@/lib/marketing/actions";
import { Button } from "@/components/ui/button";
import {
  GraduationCap,
  Sparkles,
  Printer,
  FileDown,
  CheckCircle2,
  AlertCircle,
  Search,
  User,
  Calendar,
  Phone,
  School,
} from "lucide-react";
import Link from "next/link";
import Image from "next/image";

const GRADE_OPTIONS: Record<"primary" | "jss" | "sss" | "daarul_quran", string[]> = {
  primary: [
    "Nursery 1",
    "Nursery 2",
    "Nursery 3",
    "Primary 1",
    "Primary 2",
    "Primary 3",
    "Primary 4",
    "Primary 5",
  ],
  jss: ["JSS 1 (Basic 7)", "JSS 2 (Basic 8)", "JSS 3 (Basic 9)"],
  sss: [
    "SSS 1 — Science Stream",
    "SSS 1 — Arts & Humanities",
    "SSS 1 — Commercial / Business",
    "SSS 2 — Science Stream",
    "SSS 2 — Arts & Humanities",
    "SSS 2 — Commercial / Business",
    "SSS 3 — Senior Candidate",
  ],
  daarul_quran: [
    "الحلقة الأولى (Circle 1)",
    "الحلقة الثانية (Circle 2)",
    "الحلقة الثالثة (Circle 3)",
    "الحلقة الرابعة (Circle 4)",
  ],
};

export function AdmissionApplicationForm() {
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = React.useState<string | null>(null);
  const [submittedData, setSubmittedData] = React.useState<ApplicationInput | null>(null);

  const [selectedSection, setSelectedSection] = React.useState<"primary" | "jss" | "sss" | "daarul_quran">("primary");

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<ApplicationInput>({
    resolver: zodResolver(applicationSchema),
    defaultValues: {
      studentFullName: "",
      dateOfBirth: "",
      gender: "male",
      applyingForSection: "primary",
      applyingForGrade: "Primary 1",
      parentFullName: "",
      parentPhone: "",
      parentEmail: "",
      residentialAddress: "",
      previousSchool: "",
    },
  });

  const onSubmit = async (data: ApplicationInput) => {
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await submitApplicationAction(data);
      if (res.success && res.referenceNumber) {
        setSubmittedRef(res.referenceNumber);
        setSubmittedData(data);
        reset();
      } else {
        setErrorMessage(res.error || "Failed to submit application. Please try again.");
      }
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : "An unexpected network error occurred."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (submittedRef && submittedData) {
    const todayDate = new Date().toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });

    return (
      <div className="space-y-6 print:space-y-0">
        {/* Screen-Only Success Banner */}
        <div className="rounded-2xl border-2 border-emerald-500/40 bg-white dark:bg-slate-900 p-6 text-center space-y-2 shadow-lg print:hidden">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 mx-auto">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <span dir="rtl" className="text-amber-600 dark:text-amber-400 font-serif text-base block font-bold">
            الحمد لله الذي بنعمته تتم الصالحات
          </span>
          <h3 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
            Application Submitted Successfully!
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300 max-w-lg mx-auto">
            Your admission record has been officially logged. Print or save your slip below and present it during physical screening.
          </p>

          {/* Action Buttons (Screen Only) */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-3">
            <a
              href={`/api/pdf/admission-voucher/${encodeURIComponent(submittedRef)}?phone=${encodeURIComponent(submittedData.parentPhone)}`}
              download
            >
              <Button className="bg-blue-900 hover:bg-blue-800 text-white font-bold text-xs gap-2 py-2 px-5 cursor-pointer shadow-md">
                <FileDown className="h-4 w-4 text-sky-400" />
                <span>Download Official PDF</span>
              </Button>
            </a>

            <Button
              onClick={handlePrint}
              variant="outline"
              className="text-xs font-bold border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 gap-2 py-2 px-4 cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              <span>Print Directly</span>
            </Button>

            <Link href={`/admissions/status?ref=${encodeURIComponent(submittedRef)}`}>
              <Button
                variant="outline"
                className="gap-2 text-xs font-bold border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Search className="h-4 w-4" />
                <span>Track Application Status</span>
              </Button>
            </Link>

            <Button
              variant="ghost"
              onClick={() => {
                setSubmittedRef(null);
                setSubmittedData(null);
              }}
              className="text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Submit Another Application
            </Button>
          </div>
        </div>

        {/* Official Printable Voucher Slip (Print Target & Screen Preview) */}
        <div
          id="admission-voucher-print-area"
          className="rounded-xl border-2 border-slate-800 bg-white text-slate-950 p-6 sm:p-8 space-y-5 shadow-sm print:m-0 print:p-6 print:border-2 print:border-slate-950 print:shadow-none print:rounded-none print:break-inside-avoid print:w-full"
        >
          {/* Institution Header */}
          <div className="flex items-center justify-between pb-4 border-b-2 border-slate-900 gap-4">
            <div className="flex items-center gap-3.5">
              <div className="relative w-14 h-14 sm:w-16 sm:h-16 shrink-0">
                <Image
                  src="/brand-logo.png"
                  alt="Al-Mu’minun Crest"
                  width={64}
                  height={64}
                  className="object-contain"
                  priority
                />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-black text-slate-950 uppercase tracking-tight leading-tight">
                  Al-Mu’minun International Academy
                </h2>
                <p dir="rtl" className="text-xs font-serif font-bold text-amber-700">
                  مدرسة المؤمنين العالمية الأكاديمية — للحضانة والابتدائية والثانوية
                </p>
                <p className="text-[10px] text-slate-600 mt-0.5">
                  Angwan Gwari New Site, Kwamba, Suleja, Niger State • Tel: 07066650238, 08102301860
                </p>
                <p className="text-[9.5px] text-slate-500 font-mono">
                  Plus Code: 65M8+2R Kwamba • NIPOST: NI 23 A31 CC • Postal Code: 910101
                </p>
              </div>
            </div>

            <div className="text-right shrink-0">
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 block">
                Session 2026/2027
              </span>
              <span className="inline-block px-2.5 py-0.5 rounded bg-slate-950 text-white font-mono font-black text-[11px] tracking-wide mt-1">
                ADMISSION SLIP
              </span>
            </div>
          </div>

          {/* Reference Banner */}
          <div className="flex flex-col sm:flex-row items-center justify-between p-3.5 rounded-lg bg-slate-100 border border-slate-300 gap-3">
            <div>
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-600 block">
                Official Reference Number
              </span>
              <span className="text-2xl sm:text-3xl font-mono font-black text-blue-950 tracking-tight">
                {submittedRef}
              </span>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <div>
                <span className="text-[10px] text-slate-500 block">Registration Date</span>
                <span className="font-semibold text-slate-800">{todayDate}</span>
              </div>
              <div className="h-6 w-px bg-slate-300"></div>
              <div>
                <span className="text-[10px] text-slate-500 block">Verification Status</span>
                <span className="font-bold text-amber-700 uppercase">Pending Screening</span>
              </div>
            </div>
          </div>

          {/* Particulars Table */}
          <div className="border border-slate-300 rounded-lg overflow-hidden">
            <div className="bg-slate-900 text-white px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider">
              Candidate & Guardian Particulars
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 text-xs">
              <div className="p-3.5 space-y-2">
                <div>
                  <span className="text-[10px] uppercase font-semibold text-slate-500 block">Candidate Full Name</span>
                  <span className="font-black text-sm text-slate-900">{submittedData.studentFullName}</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-[10px] uppercase font-semibold text-slate-500 block">Date of Birth</span>
                    <span className="font-semibold text-slate-800">{submittedData.dateOfBirth}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-semibold text-slate-500 block">Gender</span>
                    <span className="font-semibold text-slate-800 capitalize">
                      {submittedData.gender === "male" ? "Male (ذكر)" : "Female (أنثى)"}
                    </span>
                  </div>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-semibold text-slate-500 block">Class / Grade Applied</span>
                  <span className="font-bold text-blue-900">
                    {submittedData.applyingForSection.toUpperCase()} — {submittedData.applyingForGrade}
                  </span>
                </div>
                {submittedData.previousSchool && (
                  <div>
                    <span className="text-[10px] uppercase font-semibold text-slate-500 block">Previous School Attended</span>
                    <span className="font-medium text-slate-700">{submittedData.previousSchool}</span>
                  </div>
                )}
              </div>

              <div className="p-3.5 space-y-2">
                <div>
                  <span className="text-[10px] uppercase font-semibold text-slate-500 block">Parent / Guardian Name</span>
                  <span className="font-bold text-slate-900">{submittedData.parentFullName}</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-[10px] uppercase font-semibold text-slate-500 block">Contact Telephone</span>
                    <span className="font-mono font-bold text-slate-800">{submittedData.parentPhone}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-semibold text-slate-500 block">Email Address</span>
                    <span className="text-slate-700 truncate block">{submittedData.parentEmail || "N/A"}</span>
                  </div>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-semibold text-slate-500 block">Residential Address</span>
                  <span className="text-slate-700 text-[11px] leading-snug">{submittedData.residentialAddress}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Instructions and Requirements */}
          <div className="p-3.5 rounded-lg border border-slate-300 bg-slate-50 space-y-1.5 text-xs">
            <h4 className="font-bold uppercase text-[11px] text-slate-900">
              School Screening Checklist & Requirements:
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] text-slate-700">
              <div className="flex items-start gap-1.5">
                <span className="font-bold text-slate-900">1.</span>
                <span>Present this original printed voucher slip at the admissions desk.</span>
              </div>
              <div className="flex items-start gap-1.5">
                <span className="font-bold text-slate-900">2.</span>
                <span>Attach two (2) recent colored passport-sized photographs.</span>
              </div>
              <div className="flex items-start gap-1.5">
                <span className="font-bold text-slate-900">3.</span>
                <span>Bring photocopy of Birth Certificate or Declaration of Age.</span>
              </div>
              <div className="flex items-start gap-1.5">
                <span className="font-bold text-slate-900">4.</span>
                <span>Candidate undergoes evaluation in English, Maths & Quranic recitation.</span>
              </div>
            </div>
          </div>

          {/* Admissions Desk Sign-Off Grid */}
          <div className="grid grid-cols-3 border border-slate-300 rounded-lg text-[10px] divide-x divide-slate-300">
            <div className="p-2.5 space-y-2">
              <span className="font-bold uppercase text-slate-600 block">Screening Date</span>
              <div className="border-b border-dashed border-slate-400 h-5"></div>
            </div>
            <div className="p-2.5 space-y-2">
              <span className="font-bold uppercase text-slate-600 block">Admissions Officer & Signature</span>
              <div className="border-b border-dashed border-slate-400 h-5"></div>
            </div>
            <div className="p-2.5 text-center flex flex-col justify-between">
              <span className="font-bold uppercase text-slate-600 text-[9px]">Official Stamp Box</span>
              <div className="border border-dashed border-slate-400 rounded h-8 flex items-center justify-center font-mono text-[7.5px] text-slate-400">
                OFFICIAL STAMP
              </div>
            </div>
          </div>

          {/* Footnote */}
          <div className="flex justify-between items-center text-[9px] text-slate-500 pt-1 border-t border-slate-200">
            <span>Al-Mu’minun International Academy • Kwamba, Suleja</span>
            <span>System Engineered by Edgetechnical Solutions Limited • 08102301860</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-10 shadow-lg space-y-8"
    >
      <div className="border-b border-slate-200 dark:border-slate-800 pb-5">
        <div className="flex items-center gap-2 text-blue-900 dark:text-blue-400 font-bold text-xs uppercase tracking-wider">
          <GraduationCap className="h-4 w-4" />
          <span>2026/2027 Academic Session Intake</span>
        </div>
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-1">
          Online Student Admission Application
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
          Complete the form below to initiate enrollment into Nursery, Primary, JSS, SSS, or Daarul-Qur&apos;an.
        </p>
      </div>

      {errorMessage && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-300 text-xs flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Section 1: Student Information */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-slate-900 dark:text-white font-bold text-sm">
          <User className="h-4 w-4 text-blue-600" />
          <span>1. Student Information</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Student Full Name *
            </label>
            <input
              type="text"
              placeholder="e.g. Ibrahim Abubakar Yusuf"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-blue-500"
              {...register("studentFullName")}
            />
            {errors.studentFullName && (
              <p className="text-[11px] text-red-600">{errors.studentFullName.message}</p>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Date of Birth *
            </label>
            <div className="relative">
              <input
                type="date"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-blue-500"
                {...register("dateOfBirth")}
              />
              <Calendar className="h-3.5 w-3.5 text-slate-400 absolute right-3 top-3 pointer-events-none" />
            </div>
            {errors.dateOfBirth && (
              <p className="text-[11px] text-red-600">{errors.dateOfBirth.message}</p>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Gender *
            </label>
            <select
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-blue-500"
              {...register("gender")}
            >
              <option value="male">Male (ذكر)</option>
              <option value="female">Female (أنثى)</option>
            </select>
            {errors.gender && (
              <p className="text-[11px] text-red-600">{errors.gender.message}</p>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Academic Section *
            </label>
            <select
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-blue-500"
              {...register("applyingForSection", {
                onChange: (e: React.ChangeEvent<HTMLSelectElement>) => {
                  const val = e.target.value as "primary" | "jss" | "sss" | "daarul_quran";
                  setSelectedSection(val);
                  if (GRADE_OPTIONS[val]) {
                    setValue("applyingForGrade", GRADE_OPTIONS[val][0]);
                  }
                },
              })}
            >
              <option value="primary">Nursery & Primary Section</option>
              <option value="jss">Junior Secondary (JSS 1–3)</option>
              <option value="sss">Senior Secondary (SSS 1–3)</option>
              <option value="daarul_quran">Daarul-Qur&apos;an (قسم دار القرآن)</option>
            </select>
            {errors.applyingForSection && (
              <p className="text-[11px] text-red-600">{errors.applyingForSection.message}</p>
            )}
          </div>

          <div className="sm:col-span-2 space-y-1">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Applying For Class / Grade *
            </label>
            <select
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-blue-500"
              {...register("applyingForGrade")}
            >
              {GRADE_OPTIONS[selectedSection || "primary"].map((grade) => (
                <option key={grade} value={grade}>
                  {grade}
                </option>
              ))}
            </select>
            {errors.applyingForGrade && (
              <p className="text-[11px] text-red-600">{errors.applyingForGrade.message}</p>
            )}
          </div>
        </div>
      </div>

      {/* Section 2: Parent / Guardian Information */}
      <div className="space-y-4 pt-2 border-t border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2 text-slate-900 dark:text-white font-bold text-sm">
          <Phone className="h-4 w-4 text-emerald-600" />
          <span>2. Parent / Guardian Contact</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Parent/Guardian Full Name *
            </label>
            <input
              type="text"
              placeholder="e.g. Alhaji Muhammad Abubakar"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-blue-500"
              {...register("parentFullName")}
            />
            {errors.parentFullName && (
              <p className="text-[11px] text-red-600">{errors.parentFullName.message}</p>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Primary Phone Number *
            </label>
            <input
              type="tel"
              placeholder="e.g. 08031234567"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-blue-500"
              {...register("parentPhone")}
            />
            <span className="text-[10px] text-slate-400">
              Used alongside your Reference Number to verify application status.
            </span>
            {errors.parentPhone && (
              <p className="text-[11px] text-red-600">{errors.parentPhone.message}</p>
            )}
          </div>

          <div className="sm:col-span-2 space-y-1">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Parent Email Address (Optional)
            </label>
            <input
              type="email"
              placeholder="e.g. parent@example.com"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-blue-500"
              {...register("parentEmail")}
            />
            {errors.parentEmail && (
              <p className="text-[11px] text-red-600">{errors.parentEmail.message}</p>
            )}
          </div>

          <div className="sm:col-span-2 space-y-1">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Residential Address in Suleja / Abuja Corridor *
            </label>
            <textarea
              rows={2}
              placeholder="e.g. House 14, Near Community Mosque, Angwan Gwari, Kwamba, Suleja"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-blue-500"
              {...register("residentialAddress")}
            />
            {errors.residentialAddress && (
              <p className="text-[11px] text-red-600">{errors.residentialAddress.message}</p>
            )}
          </div>
        </div>
      </div>

      {/* Section 3: Previous School Background */}
      <div className="space-y-4 pt-2 border-t border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2 text-slate-900 dark:text-white font-bold text-sm">
          <School className="h-4 w-4 text-amber-600" />
          <span>3. Previous Academic Background (Optional)</span>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Last School Attended
          </label>
          <input
            type="text"
            placeholder="e.g. Al-Bayan Primary School, Minna / Suleja"
            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-blue-500"
            {...register("previousSchool")}
          />
        </div>
      </div>

      {/* Submission CTA */}
      <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
        <p className="text-xs text-slate-500">
          By submitting this application, you agree to our{" "}
          <Link href="/privacy-policy" className="text-blue-600 dark:text-sky-400 underline font-semibold" target="_blank">
            Privacy Policy
          </Link>
          . An official reference number will be generated.
        </p>

        <Button
          type="submit"
          disabled={isSubmitting}
          className="w-full sm:w-auto px-8 bg-blue-900 hover:bg-blue-800 text-white font-bold text-xs gap-2 py-2.5"
        >
          {isSubmitting ? (
            <span>Generating Reference...</span>
          ) : (
            <>
              <Sparkles className="h-4 w-4 text-amber-400" />
              <span>Submit Application</span>
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
