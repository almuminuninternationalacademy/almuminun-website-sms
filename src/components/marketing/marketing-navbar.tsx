"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Menu,
  X,
  Phone,
  GraduationCap,
  MapPin,
  Search,
  HeartHandshake,
} from "lucide-react";

export function MarketingNavbar() {
  const [isOpen, setIsOpen] = React.useState(false);
  const pathname = usePathname();

  const navLinks = [
    { href: "/", label: "Home" },
    { href: "/about", label: "About Us" },
    { href: "/programs", label: "Programs" },
    { href: "/admissions", label: "Admissions" },
    { href: "/news", label: "News & Events" },
    { href: "/contact", label: "Contact" },
  ];

  return (
    <header className="sticky top-0 z-50 w-full bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 transition-all print:hidden">
      {/* Top Notification / Inscription Bar */}
      <div className="bg-blue-950 text-white text-[11px] py-1.5 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-1.5 font-medium">
          <div className="flex items-center gap-3">
            <span
              dir="rtl"
              className="text-amber-300 font-serif text-[12px] tracking-wide hidden sm:inline"
            >
              حيث يُبنى العلم على تقوى الله
            </span>
            <span className="hidden sm:inline text-slate-400">•</span>
            <span className="flex items-center gap-1 text-slate-200">
              <MapPin className="h-3 w-3 text-sky-400" />
              Kwamba, Suleja, Niger State
            </span>
          </div>

          <div className="flex items-center gap-4 text-slate-200">
            <a
              href="tel:+2347066650238"
              className="flex items-center gap-1 hover:text-white transition-colors"
            >
              <Phone className="h-3 w-3 text-emerald-400" />
              <span>07066650238</span>
            </a>
            <span className="text-slate-500 hidden sm:inline">|</span>
            <Link
              href="/admissions/status"
              className="hidden sm:flex items-center gap-1 text-sky-300 hover:text-sky-200 font-semibold"
            >
              <Search className="h-3 w-3" />
              <span>Check Application Status</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Main Navbar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-4">
        {/* Brand Logo & Title */}
        <Link href="/" className="flex items-center gap-3 group shrink-0">
          <div className="relative w-12 h-12 sm:w-14 sm:h-14 transition-transform group-hover:scale-105">
            <Image
              src="/brand-logo.png"
              alt="Al-Mu’minun Crest"
              fill
              className="object-contain"
              priority
            />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5">
              <span className="text-base sm:text-lg font-black tracking-tight text-blue-950 dark:text-white uppercase leading-none">
                Al-Mu’minun
              </span>
              <span
                dir="rtl"
                className="text-xs sm:text-sm font-serif font-bold text-amber-600 dark:text-amber-400"
              >
                مدرسة المؤمنين
              </span>
            </div>
            <span className="text-[10px] sm:text-[11px] font-semibold text-sky-700 dark:text-sky-400 uppercase tracking-widest mt-0.5">
              International Academy
            </span>
            <span className="text-[9px] text-slate-500 dark:text-slate-400 font-medium hidden md:inline">
              Nursery • Primary • Secondary • Tahfeez
            </span>
          </div>
        </Link>

        {/* Desktop Navigation Links */}
        <nav className="hidden lg:flex items-center gap-1">
          {navLinks.map((link) => {
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors ${
                  isActive
                    ? "text-blue-900 bg-blue-50 dark:bg-blue-950/60 dark:text-blue-300"
                    : "text-slate-700 dark:text-slate-300 hover:text-blue-900 hover:bg-slate-100 dark:hover:bg-slate-900"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Actions CTAs */}
        <div className="hidden sm:flex items-center gap-2.5 shrink-0">
          <Link href="/login/parent">
            <Button
              variant="outline"
              size="sm"
              className="h-9 text-xs font-semibold border-slate-300 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900 gap-1.5"
            >
              <HeartHandshake className="h-3.5 w-3.5 text-blue-600" />
              <span>Parent Portal</span>
            </Button>
          </Link>

          <Link href="/admissions">
            <Button
              size="sm"
              className="h-9 text-xs font-bold bg-blue-900 hover:bg-blue-800 text-white shadow-xs gap-1.5"
            >
              <GraduationCap className="h-4 w-4 text-amber-400" />
              <span>Apply for 2026/2027</span>
            </Button>
          </Link>
        </div>

        {/* Mobile Menu Button */}
        <div className="flex items-center gap-2 lg:hidden">
          <button
            onClick={() => setIsOpen(!isOpen)}
            className="p-2 rounded-lg border border-slate-300 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors"
            aria-label="Toggle Navigation"
          >
            {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {isOpen && (
        <div className="lg:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 pt-3 pb-6 space-y-3 shadow-xl">
          <nav className="flex flex-col space-y-1">
            {navLinks.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setIsOpen(false)}
                  className={`px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
                    isActive
                      ? "text-blue-900 bg-blue-50 dark:bg-blue-950/60 dark:text-blue-300"
                      : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
            <Link
              href="/admissions/status"
              onClick={() => setIsOpen(false)}
              className="px-3 py-2 rounded-lg text-sm font-semibold text-sky-700 dark:text-sky-400 flex items-center gap-2"
            >
              <Search className="h-4 w-4" />
              <span>Check Application Status</span>
            </Link>
          </nav>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-col gap-2">
            <Link href="/admissions" onClick={() => setIsOpen(false)}>
              <Button className="w-full text-xs font-bold bg-blue-900 hover:bg-blue-800 text-white gap-2 py-2.5">
                <GraduationCap className="h-4 w-4 text-amber-400" />
                <span>Apply Online for 2026/2027</span>
              </Button>
            </Link>

            <Link href="/login/parent" onClick={() => setIsOpen(false)}>
              <Button
                variant="outline"
                className="w-full text-xs font-semibold border-slate-300 dark:border-slate-800 text-slate-700 dark:text-slate-200 py-2.5 gap-2"
              >
                <HeartHandshake className="h-4 w-4 text-blue-600" />
                <span>Parent Portal Login</span>
              </Button>
            </Link>

            <Link
              href="/login"
              onClick={() => setIsOpen(false)}
              className="text-center text-[11px] text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 py-1"
            >
              Staff &amp; Admin Portal →
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
