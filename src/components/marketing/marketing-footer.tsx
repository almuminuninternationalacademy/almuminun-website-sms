import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import {
  MapPin,
  Phone,
  Mail,
  ExternalLink,
  GraduationCap,
  Sparkles,
  BookOpen,
  ShieldCheck,
  Clock,
  ArrowRight,
} from "lucide-react";

export function MarketingFooter() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-slate-950 text-slate-300 border-t border-slate-800 print:hidden">
      {/* Top Quranic Motto & Inscription Strip */}
      <div className="bg-gradient-to-r from-blue-950 via-slate-900 to-blue-950 border-b border-slate-800/80 py-5 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-center md:text-left">
          <div className="flex flex-col sm:flex-row items-center gap-3">
            <span
              dir="rtl"
              className="font-serif text-amber-400 text-sm sm:text-base font-bold tracking-wide"
            >
              العلم كتاب وسنة على فهم السلف الصالح
            </span>
            <span className="hidden sm:inline text-slate-600">•</span>
            <span className="text-xs sm:text-sm font-medium text-slate-300">
              Knowledge is based on the Qur’an and Sunnah upon the understanding of the Salaf
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/admissions"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors shadow-xs"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>2026/2027 Admissions Open</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Main Footer Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 lg:py-16 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10">
        {/* Column 1: Institutional Identity */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center gap-3">
            <div className="relative w-12 h-12 shrink-0">
              <Image
                src="/brand-logo.png"
                alt="Al-Mu’minun Crest"
                fill
                className="object-contain"
              />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-white tracking-tight leading-none uppercase">
                Al-Mu’minun International Academy
              </h3>
              <p dir="rtl" className="text-xs font-serif text-amber-400 mt-0.5">
                مدرسة المؤمنين العالمية الأكاديمية
              </p>
              <p className="text-[11px] text-sky-400 font-semibold tracking-wide">
                Nursery • Primary • Secondary School
              </p>
            </div>
          </div>

          <p className="text-xs text-slate-400 leading-relaxed max-w-md">
            Founded by <strong>Alhaji Yusuf Abdussalam Jabratah</strong>, Al-Mu’minun International Academy integrates rigorous national academic curricula (Nursery through SSS) with authentic Islamic education and Tahfeez al-Qur’an in Suleja, Niger State.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-950/80 border border-blue-800 text-blue-300 font-medium">
              <ShieldCheck className="h-3.5 w-3.5 text-blue-400" />
              Verified SMS Engine
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-950/60 border border-amber-800/80 text-amber-300 font-medium">
              <BookOpen className="h-3.5 w-3.5 text-amber-400" />
              Dual Curriculum
            </span>
          </div>
        </div>

        {/* Column 2: Quick Links */}
        <div className="space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-white">
            Navigation
          </h4>
          <ul className="space-y-2 text-xs text-slate-400">
            <li>
              <Link href="/" className="hover:text-white transition-colors">
                Home Overview
              </Link>
            </li>
            <li>
              <Link href="/about" className="hover:text-white transition-colors">
                About Our Academy
              </Link>
            </li>
            <li>
              <Link href="/programs" className="hover:text-white transition-colors">
                Academic Programs
              </Link>
            </li>
            <li>
              <Link href="/admissions" className="hover:text-white transition-colors">
                Admissions & Enrollment
              </Link>
            </li>
            <li>
              <Link href="/admissions/status" className="hover:text-amber-400 transition-colors flex items-center gap-1 font-semibold">
                <ArrowRight className="h-3 w-3" />
                Check Application Status
              </Link>
            </li>
            <li>
              <Link href="/news" className="hover:text-white transition-colors">
                School News & Events
              </Link>
            </li>
            <li>
              <Link href="/contact" className="hover:text-white transition-colors">
                Contact & Location
              </Link>
            </li>
          </ul>
        </div>

        {/* Column 3: Academic Sections */}
        <div className="space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-white">
            Academic Sections
          </h4>
          <ul className="space-y-2 text-xs text-slate-400">
            <li>
              <Link href="/programs#nursery" className="hover:text-white transition-colors">
                Nursery & Early Childhood
              </Link>
            </li>
            <li>
              <Link href="/programs#primary" className="hover:text-white transition-colors">
                Basic Education (Primary 1–6)
              </Link>
            </li>
            <li>
              <Link href="/programs#jss" className="hover:text-white transition-colors">
                Junior Secondary (JSS 1–3)
              </Link>
            </li>
            <li>
              <Link href="/programs#sss" className="hover:text-white transition-colors">
                Senior Secondary (SSS 1–3)
              </Link>
            </li>
            <li>
              <Link href="/programs#tahfeez" className="text-amber-300 hover:text-amber-200 transition-colors font-medium">
                Tahfeez al-Qur’an Department
              </Link>
            </li>
            <li>
              <Link href="/login/parent" className="hover:text-white transition-colors">
                Parent &amp; Guardian Portal
              </Link>
            </li>
            <li>
              <Link href="/login" className="text-sky-400 hover:text-sky-300 transition-colors flex items-center gap-1 font-medium pt-1">
                <GraduationCap className="h-3.5 w-3.5" />
                Staff & Admin Portal
              </Link>
            </li>
          </ul>
        </div>

        {/* Column 4: Verified Geodata & Contact */}
        <div className="space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-white">
            School Location & Contact
          </h4>
          <div className="space-y-2.5 text-xs text-slate-400">
            <div className="flex items-start gap-2">
              <MapPin className="h-4 w-4 text-sky-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-slate-200 font-medium leading-snug">
                  Angwan Gwari New Site, Kwamba, Suleja
                </p>
                <p className="text-[11px] text-slate-500">
                  Niger State, Nigeria • Postal: 910101
                </p>
                <p className="text-[10px] text-slate-500">
                  NIPOST Code: <code className="text-slate-300">NI 23 A31 CC</code>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Phone className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
              <div className="flex flex-col">
                <a href="tel:+2347066650238" className="hover:text-white">
                  07066650238
                </a>
                <a href="tel:+2348162235304" className="hover:text-white text-[11px]">
                  08162235304 / 08036236906
                </a>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Mail className="h-3.5 w-3.5 text-blue-400 shrink-0" />
              <a href="mailto:info@almuminun.sch.ng" className="hover:text-white">
                info@almuminun.sch.ng
              </a>
            </div>

            <div className="flex items-center gap-2">
              <Clock className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              <span className="text-[11px]">Mon – Fri: 7:30 AM – 3:30 PM</span>
            </div>

            <div className="pt-1">
              <a
                href="https://maps.app.goo.gl/C5fkoy8V7buoxUvL9"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sky-400 hover:text-sky-300 font-medium text-[11px]"
              >
                <span>Open in Google Maps</span>
                <ExternalLink className="h-3 w-3" />
              </a>
              <p className="text-[10px] text-slate-500 mt-0.5">
                Plus Code: <code className="text-slate-400">65M8+2R Kwamba</code>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Legal Bar */}
      <div className="border-t border-slate-900 bg-black/40 py-6 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex flex-col sm:flex-row items-center gap-1.5 sm:gap-3 text-center sm:text-left">
            <p>
              © {currentYear} Al-Mu’minun International Academy. All rights reserved.
            </p>
            <span className="hidden sm:inline">•</span>
            <p className="text-[11px] text-slate-400">
              Built & Engineered by{" "}
              <span className="font-semibold text-slate-300">Edgetechnical Solutions Limited</span>{" "}
              <span className="text-slate-500">(RC: 9259130)</span> •{" "}
              <a
                href="tel:08102301860"
                className="text-amber-400 hover:text-amber-300 underline underline-offset-2 transition-colors font-medium"
              >
                08102301860
              </a>
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 text-[11px]">
            <span>Motto: Knowledge is Light (العلم نور)</span>
            <span>•</span>
            <Link href="/admissions" className="hover:text-slate-400">
              Admissions Policy
            </Link>
            <span>•</span>
            <Link href="/privacy-policy" className="hover:text-slate-400">
              Privacy Policy
            </Link>
            <span>•</span>
            <Link href="/contact" className="hover:text-slate-400">
              School Visit
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
