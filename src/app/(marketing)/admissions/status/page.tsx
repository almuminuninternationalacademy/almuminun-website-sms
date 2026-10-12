import * as React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ApplicationStatusCard } from "@/components/marketing/application-status-card";
import { ArrowLeft, ShieldCheck } from "lucide-react";

export const metadata: Metadata = {
  title: "Check Application Status — Al-Mu’minun Admissions",
  description:
    "Verify your admission status in real-time using your official application reference number and registered phone number.",
};

export default function ApplicationStatusPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 sm:py-20 space-y-8">
      {/* Breadcrumb / Back link */}
      <div>
        <Link
          href="/admissions"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-blue-900 dark:hover:text-sky-400 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Admissions Overview</span>
        </Link>
      </div>

      <div className="space-y-2">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 text-xs font-bold">
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>Admissions Tracking Portal</span>
        </div>
        <h1 className="text-2xl sm:text-4xl font-black text-slate-900 dark:text-white">
          Track Your Admission Application
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
          Enter the reference number provided on your application voucher slip along with the parent contact number registered during submission.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="p-8 text-center text-xs text-slate-500 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            Loading verification engine...
          </div>
        }
      >
        <ApplicationStatusCard />
      </Suspense>
    </div>
  );
}
