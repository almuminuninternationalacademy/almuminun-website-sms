import * as React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import {
  Sparkles,
  Search,
  HelpCircle,
} from "lucide-react";
import { AdmissionApplicationForm } from "@/components/marketing/admission-application-form";
import { getAdmissionsFaqJsonLd } from "@/lib/marketing/seo";

export const metadata: Metadata = {
  title: "Admissions & Online Enrollment (2026/2027 Session)",
  description:
    "Apply online for admission into Al-Mu’minun International Academy, Suleja. Nursery, Primary, JSS, and SSS admissions open for the 2026/2027 academic session.",
};

export default function AdmissionsPage() {
  const faqJsonLd = getAdmissionsFaqJsonLd();

  return (
    <div className="space-y-16 sm:space-y-20 pb-20">
      {/* FAQ Schema */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      {/* 1. Header Banner */}
      <section className="relative overflow-hidden bg-slate-950 text-white py-16 sm:py-24 px-4 sm:px-6 text-center print:hidden">
        <Image
          src="/images/school/campus-entrance-gate.webp"
          alt="Main entrance gate of Al-Mu'minun International Academy welcoming prospective families in Suleja"
          fill
          sizes="100vw"
          className="object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/85 via-blue-950/80 to-slate-950/90" />
        <div className="relative max-w-4xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-900/60 border border-blue-700/60 text-sky-200 text-xs font-semibold">
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            <span>2026/2027 Academic Year Intake Now Open</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white">
            Begin Your Child’s Journey to Excellence
          </h1>

          <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto leading-relaxed">
            Join the community of disciplined, high-achieving scholars at Al-Mu’minun International Academy. Complete the simple digital form below to receive your official registration voucher.
          </p>

          <div className="pt-2">
            <Link
              href="/admissions/status"
              className="inline-flex items-center gap-2 text-xs font-bold text-amber-300 hover:text-amber-200 underline"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Already registered? Check your application status here →</span>
            </Link>
          </div>
        </div>
      </section>

      {/* 2. Process Workflow */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 print:hidden">
        <div className="text-center max-w-2xl mx-auto mb-10 space-y-2">
          <span className="text-xs font-extrabold uppercase tracking-widest text-sky-600 dark:text-sky-400">
            Admissions Roadmap
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
            Four Steps to Complete Enrollment
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2 relative shadow-xs">
            <span className="text-xs font-black text-blue-600 dark:text-sky-400 uppercase tracking-widest">
              Step 01
            </span>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Online Application
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Fill and submit the online application form below to generate your unique reference number (e.g. <code>APP/2026/0001</code>).
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2 relative shadow-xs">
            <span className="text-xs font-black text-blue-600 dark:text-sky-400 uppercase tracking-widest">
              Step 02
            </span>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Screening & Assessment
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Visit our school in Kwamba for a brief academic evaluation (English, Mathematics & Quranic recitation level).
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2 relative shadow-xs">
            <span className="text-xs font-black text-blue-600 dark:text-sky-400 uppercase tracking-widest">
              Step 03
            </span>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Admission Offer
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Successful applicants receive official admission letters alongside their school fee schedule and uniform starter pack.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2 relative shadow-xs">
            <span className="text-xs font-black text-blue-600 dark:text-sky-400 uppercase tracking-widest">
              Step 04
            </span>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Enrollment & Portal ID
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Upon fee clearance, the student receives their permanent immutable admission number and portal credentials.
            </p>
          </div>
        </div>
      </section>

      {/* 3. The Interactive Application Form */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 print:max-w-none print:p-0 print:m-0">
        <AdmissionApplicationForm />
      </section>

      {/* 4. Frequently Asked Questions */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 space-y-8 print:hidden">
        <div className="text-center space-y-2">
          <span className="text-xs font-extrabold uppercase tracking-widest text-sky-600 dark:text-sky-400">
            Admissions FAQs
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="space-y-4">
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <HelpCircle className="h-4 w-4 text-blue-600" />
              What documents are required for admission verification?
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pl-6">
              Parents should submit: 2 passport photographs of the student, a photocopy of birth certificate or statutory declaration of age, previous school report cards, and parent/guardian valid identification.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <HelpCircle className="h-4 w-4 text-blue-600" />
              Can my child enroll directly into the Tahfeez al-Qur&apos;an stream?
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pl-6">
              Yes. All admitted students are screened by our Tahfeez faculty to determine their baseline Tajweed and memorization capacity before placement in appropriate Hifz study groups.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <HelpCircle className="h-4 w-4 text-blue-600" />
              Are boarding facilities available for secondary students?
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pl-6">
              Yes, we have secure, supervised residential hostels for both male and female scholars, featuring disciplined study routines and morning Tahajjud/Muraja&apos;ah schedules.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
