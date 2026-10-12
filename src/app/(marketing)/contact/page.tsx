"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { contactInquirySchema, type ContactInquiryInput } from "@/lib/marketing/schema";
import { submitContactInquiryAction } from "@/lib/marketing/actions";
import { CampusLocationCard } from "@/components/marketing/campus-location-card";
import { Button } from "@/components/ui/button";
import {
  MapPin,
  Phone,
  Clock,
  Send,
  CheckCircle2,
  AlertCircle,
  MessageSquare,
} from "lucide-react";

export default function ContactPage() {
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{
    success: boolean;
    message: string;
  } | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ContactInquiryInput>({
    resolver: zodResolver(contactInquirySchema),
    defaultValues: {
      fullName: "",
      phone: "",
      email: "",
      subject: "",
      message: "",
    },
  });

  const onSubmit = async (data: ContactInquiryInput) => {
    setIsSubmitting(true);
    setFeedback(null);

    try {
      const res = await submitContactInquiryAction(data);
      if (res.success) {
        setFeedback({
          success: true,
          message: res.message || "Thank you! Your message has been sent to our admissions desk.",
        });
        reset();
      } else {
        setFeedback({
          success: false,
          message: res.error || "Failed to submit message. Please try again.",
        });
      }
    } catch {
      setFeedback({
        success: false,
        message: "An unexpected network error occurred.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-16 sm:space-y-24 pb-20">
      {/* 1. Header */}
      <section className="bg-gradient-to-b from-blue-950 via-slate-900 to-slate-950 text-white py-16 sm:py-24 px-4 sm:px-6 text-center">
        <div className="max-w-4xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-900/60 border border-blue-700/60 text-sky-200 text-xs font-semibold">
            <MessageSquare className="h-3.5 w-3.5 text-amber-400" />
            <span>Connect with Al-Mu’minun Academy</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white">
            We Welcome Your Questions & Visits
          </h1>

          <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto leading-relaxed">
            Whether inquiring about admissions, scheduling a tour of our Kwamba facilities, or consulting with our academic administration, we are here to assist.
          </p>
        </div>
      </section>

      {/* 2. Contact Grid: Info + Form */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-2 gap-10">
        {/* Contact Info Card */}
        <div className="space-y-6">
          <div className="space-y-2">
            <span className="text-xs font-extrabold uppercase tracking-widest text-sky-600 dark:text-sky-400">
              Campus Administration
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              Direct Contact Details
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Our administrative and admissions offices operate Monday through Friday.
            </p>
          </div>

          <div className="space-y-4">
            <div className="flex items-start gap-4 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
              <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-sky-400 shrink-0">
                <MapPin className="h-5 w-5" />
              </div>
              <div>
                <strong className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider block">
                  Campus Address
                </strong>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 font-medium">
                  Angwan Gwari New Site, Kwamba, Suleja, Niger State
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Postal: 910101 • NIPOST: <code className="text-slate-400">NI 23 A31 CC</code> • Plus Code: <code className="text-slate-400">65M8+2R Kwamba</code>
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
              <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 shrink-0">
                <Phone className="h-5 w-5" />
              </div>
              <div>
                <strong className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider block">
                  Admissions Hotline
                </strong>
                <div className="flex flex-col text-xs text-slate-700 dark:text-slate-300 mt-1 font-semibold">
                  <a href="tel:+2347066650238" className="hover:text-blue-600">
                    07066650238
                  </a>
                  <a href="tel:+2348162235304" className="hover:text-blue-600">
                    08162235304 / 08036236906
                  </a>
                </div>
              </div>
            </div>

            <div className="flex items-start gap-4 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
              <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950 text-amber-600 dark:text-amber-400 shrink-0">
                <Clock className="h-5 w-5" />
              </div>
              <div>
                <strong className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider block">
                  Office Hours
                </strong>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  Monday – Friday: 7:30 AM – 3:30 PM
                </p>
                <p className="text-[11px] text-slate-500">
                  Closed on Saturdays, Sundays, and public holidays.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Contact Inquiry Form */}
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-10 shadow-lg space-y-6">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-widest text-blue-900 dark:text-sky-400">
              Online Message
            </span>
            <h3 className="text-xl font-black text-slate-900 dark:text-white mt-1">
              Send an Academic Inquiry
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Leave your inquiry below. Our admissions coordinator will get back to you promptly.
            </p>
          </div>

          {feedback && (
            <div
              className={`p-4 rounded-xl text-xs flex items-center gap-2 ${
                feedback.success
                  ? "bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 text-emerald-800 dark:text-emerald-300"
                  : "bg-red-50 dark:bg-red-950/60 border border-red-200 text-red-800 dark:text-red-300"
              }`}
            >
              {feedback.success ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Your Full Name *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Ibrahim Lawal"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  {...register("fullName")}
                />
                {errors.fullName && (
                  <p className="text-[11px] text-red-600">{errors.fullName.message}</p>
                )}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  placeholder="e.g. 08031234567"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  {...register("phone")}
                />
                {errors.phone && (
                  <p className="text-[11px] text-red-600">{errors.phone.message}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Email Address (Optional)
                </label>
                <input
                  type="email"
                  placeholder="e.g. parent@example.com"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  {...register("email")}
                />
                {errors.email && (
                  <p className="text-[11px] text-red-600">{errors.email.message}</p>
                )}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Inquiry Subject *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Admission for JSS 1"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  {...register("subject")}
                />
                {errors.subject && (
                  <p className="text-[11px] text-red-600">{errors.subject.message}</p>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Message *
              </label>
              <textarea
                rows={4}
                placeholder="Write your questions regarding curriculum, school fees, or boarding facilities..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-blue-500"
                {...register("message")}
              />
              {errors.message && (
                <p className="text-[11px] text-red-600">{errors.message.message}</p>
              )}
            </div>

            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-blue-900 hover:bg-blue-800 text-white font-bold text-xs gap-2 py-2.5"
            >
              {isSubmitting ? (
                <span>Sending Message...</span>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  <span>Send Message</span>
                </>
              )}
            </Button>
          </form>
        </div>
      </section>

      {/* 3. Campus Location Card */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <CampusLocationCard />
      </section>
    </div>
  );
}
