"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { statusLookupSchema, type StatusLookupInput } from "@/lib/marketing/schema";
import { checkApplicationStatusAction, type StatusLookupResult } from "@/lib/marketing/actions";
import { Button } from "@/components/ui/button";
import {
  Search,
  CheckCircle2,
  Clock,
  XCircle,
  FileText,
  AlertCircle,
  User,
  GraduationCap,
} from "lucide-react";
import { format } from "date-fns";

export function ApplicationStatusCard() {
  const searchParams = useSearchParams();
  const initialRef = searchParams.get("ref") || "";

  const [isLoading, setIsLoading] = React.useState(false);
  const [result, setResult] = React.useState<StatusLookupResult | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<StatusLookupInput>({
    resolver: zodResolver(statusLookupSchema),
    defaultValues: {
      referenceNumber: initialRef,
      parentPhone: "",
    },
  });

  React.useEffect(() => {
    if (initialRef) {
      setValue("referenceNumber", initialRef);
    }
  }, [initialRef, setValue]);

  const onLookup = async (data: StatusLookupInput) => {
    setIsLoading(true);
    setResult(null);

    try {
      const res = await checkApplicationStatusAction(data);
      setResult(res);
    } catch (err: unknown) {
      setResult({
        success: false,
        error: err instanceof Error ? err.message : "Failed to verify application status.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "admitted":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            Admitted — Admission Offer Confirmed
          </span>
        );
      case "under_review":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800 dark:bg-blue-950/80 dark:text-blue-300 border border-blue-300 dark:border-blue-800">
            <Clock className="h-3.5 w-3.5 text-blue-600" />
            Screening & Academic Assessment
          </span>
        );
      case "rejected":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-red-100 text-red-800 dark:bg-red-950/80 dark:text-red-300 border border-red-300 dark:border-red-800">
            <XCircle className="h-3.5 w-3.5 text-red-600" />
            Admission Not Offered
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
            <Clock className="h-3.5 w-3.5 text-amber-600" />
            Application Received — Pending Review
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Lookup Form */}
      <form
        onSubmit={handleSubmit(onLookup)}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-sm space-y-4"
      >
        <div className="flex items-center gap-2 text-blue-900 dark:text-blue-400 font-bold text-xs uppercase tracking-wider">
          <Search className="h-4 w-4" />
          <span>Real-time Status Verification</span>
        </div>
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">
          Enter Your Application Credentials
        </h3>
        <p className="text-xs text-slate-500">
          Enter the official reference number (e.g. <code>APP/2026/0001</code>) along with the parent phone number registered during submission.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Reference Number *
            </label>
            <input
              type="text"
              placeholder="e.g. APP/2026/0001"
              className="w-full px-3 py-2 text-xs font-mono uppercase rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-blue-500"
              {...register("referenceNumber")}
            />
            {errors.referenceNumber && (
              <p className="text-[11px] text-red-600">{errors.referenceNumber.message}</p>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Parent Registered Phone *
            </label>
            <input
              type="tel"
              placeholder="e.g. 08031234567"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-blue-500"
              {...register("parentPhone")}
            />
            {errors.parentPhone && (
              <p className="text-[11px] text-red-600">{errors.parentPhone.message}</p>
            )}
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <Button
            type="submit"
            disabled={isLoading}
            className="w-full sm:w-auto px-6 bg-blue-900 hover:bg-blue-800 text-white font-bold text-xs gap-2"
          >
            {isLoading ? (
              <span>Checking Records...</span>
            ) : (
              <>
                <Search className="h-4 w-4" />
                <span>Check Status</span>
              </>
            )}
          </Button>
        </div>
      </form>

      {/* Result Display */}
      {result && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-md">
          {result.success && result.data ? (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800 gap-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Application Reference
                  </span>
                  <div className="text-xl sm:text-2xl font-mono font-black text-blue-950 dark:text-white">
                    {result.data.reference_number}
                  </div>
                </div>

                <div>{getStatusBadge(result.data.status)}</div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div className="space-y-1">
                  <span className="text-slate-400 flex items-center gap-1">
                    <User className="h-3 w-3" />
                    Applicant Full Name
                  </span>
                  <p className="font-bold text-slate-900 dark:text-white text-sm">
                    {result.data.student_full_name}
                  </p>
                </div>

                <div className="space-y-1">
                  <span className="text-slate-400 flex items-center gap-1">
                    <GraduationCap className="h-3 w-3" />
                    Applied Class & Section
                  </span>
                  <p className="font-bold text-slate-900 dark:text-white text-sm">
                    {result.data.applying_for_grade} ({result.data.applying_for_section.toUpperCase()})
                  </p>
                </div>

                <div className="space-y-1">
                  <span className="text-slate-400 flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    Application Date
                  </span>
                  <p className="font-semibold text-slate-700 dark:text-slate-300">
                    {format(new Date(result.data.created_at), "PPP")}
                  </p>
                </div>
              </div>

              {result.data.admin_notes && (
                <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 text-xs space-y-1">
                  <span className="font-bold text-blue-900 dark:text-blue-300 flex items-center gap-1">
                    <FileText className="h-3.5 w-3.5" />
                    Admissions Office Notes:
                  </span>
                  <p className="text-slate-700 dark:text-slate-300">
                    {result.data.admin_notes}
                  </p>
                </div>
              )}

              <div className="pt-2 text-xs text-slate-500 border-t border-slate-100 dark:border-slate-800">
                Need urgent assistance or have questions regarding your assessment schedule? Call the admissions office at{" "}
                <a href="tel:+2347066650238" className="font-bold text-blue-900 dark:text-sky-400 underline">
                  07066650238
                </a>.
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-800 dark:text-red-300 text-xs flex items-center gap-3">
              <AlertCircle className="h-5 w-5 shrink-0 text-red-600" />
              <div>
                <strong className="block font-bold">Application Record Not Found</strong>
                <span>{result.error || "Please verify the reference number and phone number entered."}</span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
