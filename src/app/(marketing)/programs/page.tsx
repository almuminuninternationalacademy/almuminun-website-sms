import * as React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  BookOpen,
  Sparkles,
  Atom,
  Briefcase,
  Languages,
  Award,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Academic Programs & Dual-Curriculum Pathways",
  description:
    "Explore academic programs at Al-Mu’minun International Academy: Nursery, Primary, Junior Secondary (JSS), Senior Secondary (SSS), and Tahfeez al-Qur’an in Suleja.",
};

export default function ProgramsPage() {
  return (
    <div className="space-y-16 sm:space-y-24 pb-20">
      {/* 1. Header */}
      <section className="bg-gradient-to-b from-blue-950 via-slate-900 to-slate-950 text-white py-16 sm:py-24 px-4 sm:px-6 text-center">
        <div className="max-w-4xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-900/60 border border-blue-700/60 text-sky-200 text-xs font-semibold">
            <BookOpen className="h-3.5 w-3.5 text-amber-400" />
            <span>Comprehensive Dual-Curriculum Framework</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white">
            Cultivating Excellence Across Every Academic Stage
          </h1>

          <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto leading-relaxed">
            From the foundational early years to senior secondary certifications, our curriculum integrates modern sciences and human sciences with rich Islamic traditions.
          </p>
        </div>
      </section>

      {/* 2. Detailed Program Sections */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-16">
        {/* Nursery & Early Years */}
        <div id="nursery" className="scroll-mt-24 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 sm:p-12 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100 dark:border-slate-800">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-sky-600 dark:text-sky-400">
                Ages 2 – 5 Years
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-1">
                Nursery Education
              </h2>
            </div>
            <span className="inline-block px-3 py-1 rounded-full bg-sky-50 dark:bg-sky-950/80 text-sky-700 dark:text-sky-300 font-bold text-xs">
              Nursery 1 • Nursery 2 • Nursery 3
            </span>
          </div>

          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
            Our early years program provides a nurturing, joyful environment where young minds develop foundational cognitive, linguistic, and motor skills. Children are introduced to English phonics alongside Arabic letter recognition and short Surahs through interactive play.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800 space-y-1">
              <strong className="text-xs font-bold text-slate-900 dark:text-white block">
                Phonics & Numeracy
              </strong>
              <p className="text-[11px] text-slate-500">
                Letter sounds, early reading readiness, numbers, shapes, and sensory exploration.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800 space-y-1">
              <strong className="text-xs font-bold text-slate-900 dark:text-white block">
                Arabic & Adab
              </strong>
              <p className="text-[11px] text-slate-500">
                Daily Islamic etiquette (eating, greeting, cleanliness) and introductory Arabic sounds.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800 space-y-1">
              <strong className="text-xs font-bold text-slate-900 dark:text-white block">
                Social Growth
              </strong>
              <p className="text-[11px] text-slate-500">
                Emotional maturity, cooperative play, and healthy social routines.
              </p>
            </div>
          </div>
        </div>

        {/* Basic Education / Primary */}
        <div id="primary" className="scroll-mt-24 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 sm:p-12 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100 dark:border-slate-800">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
                Basic Education (Ages 6 – 11)
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-1">
                Primary School (Classes 1–5)
              </h2>
            </div>
            <span className="inline-block px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 font-bold text-xs">
              National Curriculum + Islamic Studies
            </span>
          </div>

          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
            In the primary tier, pupils master core competencies in English language, Mathematics, Basic Science & Technology, Social Studies, and Agricultural Science, alongside continuous Qur’anic memorization and Islamic moral lessons.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800 space-y-1">
              <strong className="text-xs font-bold text-slate-900 dark:text-white block">
                STEM & Computing
              </strong>
              <p className="text-[11px] text-slate-500">
                Foundational coding concepts, computer appreciation, and hands-on scientific experiments.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800 space-y-1">
              <strong className="text-xs font-bold text-slate-900 dark:text-white block">
                Quranic Fluency
              </strong>
              <p className="text-[11px] text-slate-500">
                Daily recitation, Tajweed fundamentals, and progressive Surah memorization.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800 space-y-1">
              <strong className="text-xs font-bold text-slate-900 dark:text-white block">
                Character & Civic Duty
              </strong>
              <p className="text-[11px] text-slate-500">
                National values, community hygiene, and respect for elders and teachers.
              </p>
            </div>
          </div>
        </div>

        {/* Junior Secondary (JSS) */}
        <div id="jss" className="scroll-mt-24 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 sm:p-12 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100 dark:border-slate-800">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-blue-600 dark:text-blue-400">
                Junior Secondary (Ages 11 – 14)
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-1">
                Junior Secondary School (JSS 1–3)
              </h2>
            </div>
            <span className="inline-block px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 font-bold text-xs">
              BECE Preparation • Basic 7–9
            </span>
          </div>

          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
            Prepares students for the Basic Education Certificate Examination (BECE). Broad coursework exposes students to pre-vocational skills, introductory science, technical drawing, and classical Arabic grammar, helping identify their senior secondary orientation.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800 space-y-1">
              <strong className="text-xs font-bold text-slate-900 dark:text-white block">
                Pre-Vocational & Tech
              </strong>
              <p className="text-[11px] text-slate-500">
                Basic Technology, Business Studies, Home Economics, and Computer Studies.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800 space-y-1">
              <strong className="text-xs font-bold text-slate-900 dark:text-white block">
                Arabic Grammar (Nahw)
              </strong>
              <p className="text-[11px] text-slate-500">
                Transitioning to formal Arabic reading comprehension and grammatical principles.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800 space-y-1">
              <strong className="text-xs font-bold text-slate-900 dark:text-white block">
                Club Participation
              </strong>
              <p className="text-[11px] text-slate-500">
                Active involvement in JET Club, Press Club, and debating societies.
              </p>
            </div>
          </div>
        </div>

        {/* Senior Secondary (SSS) */}
        <div id="sss" className="scroll-mt-24 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 sm:p-12 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100 dark:border-slate-800">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
                Senior Secondary (Ages 14 – 18)
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-1">
                Senior Secondary School (SSS 1–3)
              </h2>
            </div>
            <span className="inline-block px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 font-bold text-xs">
              WAEC • NECO • NBAIS • UTME Preparation
            </span>
          </div>

          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
            Rigorous academic specializations tailored to student career ambitions. With fully equipped science labs and experienced subject matter instructors, our scholars excel in national and Islamic examinations including WAEC, NECO, NBAIS (National Board for Arabic and Islamic Studies), and UTME.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-2">
            <div className="p-5 rounded-2xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/40 dark:bg-blue-950/30 space-y-2">
              <div className="flex items-center gap-2 text-blue-900 dark:text-blue-300 font-bold text-xs">
                <Atom className="h-4 w-4 text-blue-600" />
                <span>Science Stream</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Physics, Chemistry, Biology, Further Mathematics, Technical Drawing, Agricultural Science. Prepares students for medicine, engineering, and tech careers.
              </p>
            </div>

            <div className="p-5 rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/30 space-y-2">
              <div className="flex items-center gap-2 text-amber-900 dark:text-amber-300 font-bold text-xs">
                <Languages className="h-4 w-4 text-amber-600" />
                <span>Arts & Humanities</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Literature in English, Government, Islamic Studies, Arabic, Civic Education, History. Prepares candidates for law, diplomacy, mass media, and linguistics.
              </p>
            </div>

            <div className="p-5 rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/30 space-y-2">
              <div className="flex items-center gap-2 text-emerald-900 dark:text-emerald-300 font-bold text-xs">
                <Briefcase className="h-4 w-4 text-emerald-600" />
                <span>Commercial / Business</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Financial Accounting, Commerce, Economics, Marketing, Office Practice. Geared toward banking, entrepreneurship, and economics.
              </p>
            </div>
          </div>
        </div>

        {/* Tahfeez al-Qur’an Department */}
        <div id="tahfeez" className="scroll-mt-24 rounded-3xl border-2 border-amber-500/40 bg-gradient-to-br from-amber-50/60 via-white to-amber-50/30 dark:from-amber-950/20 dark:via-slate-900 dark:to-slate-950 p-8 sm:p-12 shadow-md space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-amber-200 dark:border-amber-900/60">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-amber-600 dark:text-amber-400">
                Spiritual Distinction
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-1">
                Tahfeez al-Qur&apos;an & Classical Islamic Studies
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <Award className="h-5 w-5 text-amber-500" />
              <span className="font-bold text-xs text-amber-800 dark:text-amber-300">
                9 Huffaz Graduated
              </span>
            </div>
          </div>

          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
            Our intensive Tahfeez program is designed for students seeking full memorization of the Holy Qur&apos;an without compromising their secondary or basic education. Memorization classes occur during early morning hours and evening Muraja&apos;ah circles with qualified certified instructors.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/60 space-y-1">
              <strong className="text-xs font-bold text-amber-700 dark:text-amber-400 block">
                Tajweed Rules
              </strong>
              <p className="text-[11px] text-slate-500">
                Mastery of Makharij (articulation points), Sifaat, and classical rules of recitation.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/60 space-y-1">
              <strong className="text-xs font-bold text-amber-700 dark:text-amber-400 block">
                Daily Muraja&apos;ah
              </strong>
              <p className="text-[11px] text-slate-500">
                Structured revision system ensuring retention of previously memorized portions.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/60 space-y-1">
              <strong className="text-xs font-bold text-amber-700 dark:text-amber-400 block">
                Ijazah Track
              </strong>
              <p className="text-[11px] text-slate-500">
                Comprehensive testing leading to official certification upon completing the 30 Ajza&apos;.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 text-center">
        <div className="rounded-3xl bg-blue-950 text-white p-8 sm:p-12 space-y-4">
          <h3 className="text-xl sm:text-2xl font-black">
            Enroll in Our Academic Streams Today
          </h3>
          <p className="text-xs sm:text-sm text-slate-300 max-w-lg mx-auto">
            Give your child the lifelong advantage of high academic scores and grounded Islamic values.
          </p>
          <div className="pt-2">
            <Link href="/admissions">
              <Button className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs gap-2">
                <Sparkles className="h-4 w-4" />
                <span>Apply for 2026/2027 Session</span>
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
