import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Sparkles,
  BookOpen,
  ShieldCheck,
  Award,
  ArrowRight,
  Compass,
  CheckCircle2,
  School,
  Flame,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { CampusLocationCard } from "@/components/marketing/campus-location-card";
import { CampusGallery } from "@/components/marketing/campus-gallery";
import { NewsCard } from "@/components/marketing/news-card";
import { getPublishedPosts } from "@/lib/marketing/actions";

export const revalidate = 3600; // ISR 1 hour

export default async function HomePage() {
  const posts = await getPublishedPosts();
  const latestPosts = posts.slice(0, 3);

  return (
    <div className="space-y-16 sm:space-y-24 pb-20">
      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden bg-slate-950 text-white pt-16 sm:pt-24 pb-20 sm:pb-32 px-4 sm:px-6">
        {/* Full-Width Hero Background Photo (LCP / Priority) */}
        <Image
          src="/images/school/hero-students-waving.webp"
          alt="Students of Al-Mu'minun International Academy smiling and waving on campus in Kwamba, Suleja"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/92 via-blue-950/82 to-slate-950/65" />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-slate-950/40" />

        <div className="relative max-w-7xl mx-auto flex flex-col lg:flex-row items-center justify-between gap-12 sm:gap-16">
          {/* Hero Left Content */}
          <div className="flex-1 text-center lg:text-left space-y-6">
            {/* Spiritual Inscription Pill */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-900/60 border border-blue-700/60 text-sky-200 text-xs font-semibold backdrop-blur-xs">
              <span
                dir="rtl"
                className="font-serif text-amber-300 font-bold text-sm tracking-wide"
              >
                حيث يُبنى العلم على تقوى الله
              </span>
              <span className="hidden sm:inline text-blue-400">•</span>
              <span className="text-[11px] sm:text-xs">Suleja, Niger State</span>
            </div>

            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white leading-[1.12]">
              Excellence in <span className="text-amber-400">Faith</span>, Character & Modern Learning
            </h1>

            <p className="text-sm sm:text-base lg:text-lg text-slate-300 max-w-2xl mx-auto lg:mx-0 leading-relaxed">
              At <strong>Al-Mu’minun International Academy</strong>, we seamlessly unite the Nigerian National Curriculum with an authentic Islamic curriculum and intensive Qur&apos;anic Tahfeez for Nursery, Primary, and Secondary scholars.
            </p>

            {/* CTAs */}
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 pt-2">
              <Link href="/admissions">
                <Button
                  size="lg"
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm px-6 py-6 shadow-lg shadow-amber-500/20 gap-2 cursor-pointer"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Apply for 2026/2027 Session</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>

              <Link href="/programs">
                <Button
                  size="lg"
                  className="border border-white/25 bg-white/10 hover:bg-white/20 text-white font-bold text-sm px-6 py-6 backdrop-blur-xs shadow-md gap-2 cursor-pointer transition-all hover:scale-[1.02]"
                >
                  <BookOpen className="h-4 w-4 text-sky-300" />
                  <span>Explore Academic Programs</span>
                </Button>
              </Link>
            </div>

            {/* Quick Micro Features */}
            <div className="pt-4 flex flex-wrap items-center justify-center lg:justify-start gap-4 text-xs text-slate-400">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                Nursery through SSS 3
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                Intensive Tahfeez al-Qur&apos;an
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                Day & Secure Boarding
              </span>
            </div>
          </div>

          {/* Hero Right Visual: Institutional Crest & Card */}
          <div className="w-full max-w-md lg:max-w-md flex-shrink-0">
            <div className="relative rounded-3xl p-8 bg-gradient-to-br from-white/10 via-white/5 to-transparent border border-white/15 backdrop-blur-md shadow-2xl text-center space-y-5">
              {/* Floating Shield */}
              <div className="relative w-28 h-28 mx-auto filter drop-shadow-[0_10px_20px_rgba(2,132,199,0.3)]">
                <Image
                  src="/brand-logo.png"
                  alt="Al-Mu’minun Emblem"
                  fill
                  sizes="112px"
                  className="object-contain"
                />
              </div>

              <div>
                <h3 className="text-xl font-black text-white uppercase tracking-tight">
                  Al-Mu&apos;minun Academy
                </h3>
                <p dir="rtl" className="text-amber-400 font-serif text-sm mt-0.5">
                  مدرسة المؤمنين العالمية الأكاديمية
                </p>
                <div className="mt-2 text-xs text-sky-300 font-bold tracking-wide uppercase">
                  Motto: Knowledge is Light (العلم نور)
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-blue-950/70 border border-blue-800/80 text-left space-y-2 text-xs">
                <div className="flex items-center justify-between text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <Award className="h-4 w-4 text-amber-400" />
                    Tahfeez Milestone:
                  </span>
                  <span className="font-bold text-amber-300">9 Full Huffaz</span>
                </div>
                <div className="flex items-center justify-between text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <Compass className="h-4 w-4 text-sky-400" />
                    School Center:
                  </span>
                  <span className="font-semibold text-white">Kwamba, Suleja</span>
                </div>
                <div className="flex items-center justify-between text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-emerald-400" />
                    Session Status:
                  </span>
                  <span className="font-bold text-emerald-400">Admissions Open</span>
                </div>
              </div>

              <Link href="/admissions/status" className="block">
                <span className="text-xs text-slate-400 hover:text-amber-300 underline font-medium">
                  Already applied? Track your admission reference here →
                </span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 2. INSTITUTIONAL METRICS BANNER */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 -mt-10 sm:-mt-16 relative z-10">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 p-6 sm:p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl">
          <div className="space-y-1 text-center p-3">
            <div className="text-2xl sm:text-4xl font-black text-blue-950 dark:text-blue-300">
              9
            </div>
            <p className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Graduated Huffaz
            </p>
            <p className="text-[11px] text-slate-500">Full 30 Ajza&apos; Memorization</p>
          </div>

          <div className="space-y-1 text-center p-3 border-l border-slate-100 dark:border-slate-800">
            <div className="text-2xl sm:text-4xl font-black text-amber-600 dark:text-amber-400">
              3
            </div>
            <p className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Academic Sections
            </p>
            <p className="text-[11px] text-slate-500">Nursery, Basic & Secondary</p>
          </div>

          <div className="space-y-1 text-center p-3 border-l border-slate-100 dark:border-slate-800">
            <div className="text-2xl sm:text-4xl font-black text-emerald-600 dark:text-emerald-400">
              100%
            </div>
            <p className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Dual Curriculum
            </p>
            <p className="text-[11px] text-slate-500">WAEC / NECO / NBAIS + Arabic & Tahfeez</p>
          </div>

          <div className="space-y-1 text-center p-3 border-l border-slate-100 dark:border-slate-800">
            <div className="text-2xl sm:text-4xl font-black text-sky-600 dark:text-sky-400">
              910101
            </div>
            <p className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Kwamba District
            </p>
            <p className="text-[11px] text-slate-500">Suleja, Niger State School</p>
          </div>
        </div>
      </section>

      {/* 3. CORE PILLARS OF EXCELLENCE */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
        <div className="text-center max-w-3xl mx-auto space-y-3">
          <span className="text-xs font-extrabold uppercase tracking-widest text-sky-600 dark:text-sky-400">
            Why Choose Al-Mu&apos;minun
          </span>
          <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-slate-900 dark:text-white">
            The Right Paths to Academic & Spiritual Mastery
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            We provide an educational ecosystem that nurtures high intellectual capability while rooting character in the authentic teachings of the Qur&apos;an and Sunnah.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Pillar 1 */}
          <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs hover:shadow-md transition-shadow space-y-3">
            <div className="h-10 w-10 rounded-xl bg-blue-100 dark:bg-blue-950 text-blue-900 dark:text-blue-300 flex items-center justify-center font-bold">
              <BookOpen className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Authentic Islamic Foundation
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Tawheed, Fiqh, Hadith, and Islamic manners taught according to the understanding of the righteous predecessors (السلف الصالح).
            </p>
          </div>

          {/* Pillar 2 */}
          <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs hover:shadow-md transition-shadow space-y-3">
            <div className="h-10 w-10 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400 flex items-center justify-center font-bold">
              <Flame className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Tahfeez al-Qur&apos;an Department
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Structured daily memorization, Tajweed certification, and revision schedules overseen by qualified Huffaz instructors.
            </p>
          </div>

          {/* Pillar 3 */}
          <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs hover:shadow-md transition-shadow space-y-3">
            <div className="h-10 w-10 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 flex items-center justify-center font-bold">
              <School className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Rigorous National Curriculum
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Comprehensive preparation for BECE, WAEC, NECO, NBAIS, and UTME across Science, Arts, and Commercial secondary streams.
            </p>
          </div>

          {/* Pillar 4 */}
          <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs hover:shadow-md transition-shadow space-y-3">
            <div className="h-10 w-10 rounded-xl bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-400 flex items-center justify-center font-bold">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Discipline & Conducive School Environment
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Dedicated science laboratories, ICT resources, community prayer spaces, and a secure learning community in Kwamba.
            </p>
          </div>
        </div>
      </section>

      {/* 3B. SPIRITUAL LIFE & CENTRAL MOSQUE */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <span className="text-xs font-extrabold uppercase tracking-widest text-amber-600 dark:text-amber-400">
              Spiritual Life &amp; Tarbiyah
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              Rooted in Daily Worship, Tahfeez &amp; Moral Character
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Our central school mosque serves as the spiritual heart of campus life—hosting congregational prayers, daily Qur&apos;anic memorization circles, and Daarul-Qur&apos;an instruction.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 relative overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/school/mosque-hero.webp"
                alt="Central Mosque at Al-Mu'minun International Academy, Kwamba, Suleja"
                width={1200}
                height={896}
                sizes="(max-width: 1024px) 100vw, 58vw"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent" />
              <div className="absolute bottom-4 left-5 right-5 text-white">
                <span className="text-[10px] font-bold uppercase tracking-widest text-amber-300">
                  Central Campus Mosque
                </span>
                <p className="text-sm sm:text-base font-bold mt-0.5">
                  Congregational Prayers &amp; Tahfeez al-Qur&apos;an Circles
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col justify-between gap-4 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl">
              <Image
                src="/images/school/mosque-signage.webp"
                alt="Islamic studies and mosque inscription signage at Al-Mu'minun International Academy"
                width={1200}
                height={896}
                sizes="(max-width: 1024px) 100vw, 40vw"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="space-y-1.5 px-1">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Daarul-Qur&apos;an &amp; Islamic Studies
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Dedicated Hifz, Tajweed, Hadith, and Tawheed mentorship guided by qualified scholars in a serene, disciplined setting.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. ACADEMIC SECTIONS SHOWCASE */}
      <section className="bg-slate-100/70 dark:bg-slate-900/40 py-16 sm:py-20 border-y border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2">
              <span className="text-xs font-extrabold uppercase tracking-widest text-sky-600 dark:text-sky-400">
                Educational Journey
              </span>
              <h2 className="text-2xl sm:text-4xl font-black text-slate-900 dark:text-white">
                Comprehensive Sections From Early Childhood to Senior Secondary School
              </h2>
            </div>

            <Link href="/programs">
              <Button
                variant="outline"
                className="text-xs font-bold gap-1.5 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <span>View Full Curriculum Guide</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Section 1 */}
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-xs">
              <div className="inline-block p-2 rounded-lg bg-sky-50 dark:bg-sky-950 text-sky-600 dark:text-sky-400 font-bold text-xs uppercase">
                Early Years & Basic
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Nursery & Primary School
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Foundational numeracy, literacy, phonics, and hands-on discovery paired with Arabic alphabet recognition and early Surah memorization.
              </p>
              <ul className="text-xs text-slate-500 space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                  Nursery 1–3
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                  Primary 1 through Primary 5
                </li>
              </ul>
            </div>

            {/* Section 2 */}
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-xs">
              <div className="inline-block p-2 rounded-lg bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 font-bold text-xs uppercase">
                Junior Secondary
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Junior Secondary (JSS 1–3)
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Core scientific inquiry, pre-vocational studies, computer literacy, and formal Arabic grammar, preparing students for BECE certification.
              </p>
              <ul className="text-xs text-slate-500 space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                  Basic 7 to Basic 9
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                  JET Club & Press Club
                </li>
              </ul>
            </div>

            {/* Section 3 */}
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-xs">
              <div className="inline-block p-2 rounded-lg bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-400 font-bold text-xs uppercase">
                Senior Secondary
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Senior Secondary (SSS 1–3)
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Specialized Science, Arts, and Commercial tracks with high academic standards for WAEC, NECO, NBAIS, and UTME excellence.
              </p>
              <ul className="text-xs text-slate-500 space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                  Science, Arts & Commercial Streams
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                  Advanced Tahfeez Graduation
                </li>
              </ul>
            </div>
          </div>

          {/* Academics & ICT Feature Pairing */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center pt-4">
            <div className="lg:col-span-7 overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
              <Image
                src="/images/school/academics-ict-closeup.webp"
                alt="Students practicing computer literacy and digital skills in the Al-Mu'minun ICT laboratory"
                width={1600}
                height={834}
                sizes="(max-width: 1024px) 100vw, 58vw"
                className="w-full h-auto object-cover"
              />
            </div>
            <div className="lg:col-span-5 space-y-4">
              <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
                <Image
                  src="/images/school/academics-ict-wide.webp"
                  alt="Wide view of the computer and ICT laboratory at Al-Mu'minun International Academy"
                  width={1600}
                  height={898}
                  sizes="(max-width: 1024px) 100vw, 40vw"
                  className="w-full h-auto object-cover"
                />
              </div>
              <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5">
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-blue-600 dark:text-sky-400">
                  Digital &amp; STEM Readiness
                </span>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Modern ICT &amp; Computer-Based Testing Lab
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Hands-on computing workstations equipping Primary and Secondary scholars for digital literacy, coding, and UTME/CBT examinations.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4B. LEADERSHIP SPOTLIGHT */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-10 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-4 lg:col-span-3 mx-auto w-full max-w-[280px]">
            <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700 shadow-md">
              <Image
                src="/images/school/leadership-secretary-portrait.webp"
                alt="Ustaz Abdulazeez Lawal Ameer, School Secretary of Al-Mu'minun International Academy"
                width={800}
                height={1000}
                sizes="(max-width: 768px) 280px, 260px"
                className="w-full h-full object-cover object-top"
              />
            </div>
          </div>

          <div className="md:col-span-8 lg:col-span-9 space-y-3 text-center md:text-left">
            <span className="text-xs font-extrabold uppercase tracking-widest text-sky-600 dark:text-sky-400">
              Institutional Leadership
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              Ustaz Abdulazeez Lawal Ameer
            </h2>
            <p className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              School Secretary • Al-Mu&apos;minun International Academy
            </p>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
              Overseeing daily academic administration, parent engagement, and institutional standards across Nursery, Primary, Secondary, and Daarul-Qur&apos;an departments—ensuring every child receives structured mentorship in faith and modern learning.
            </p>
            <div className="pt-1">
              <Link href="/about">
                <Button variant="outline" size="sm" className="text-xs font-bold gap-1.5 cursor-pointer">
                  <span>Meet Our Leadership &amp; Story</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 4C. CAMPUS LIFE & GALLERY */}
      <section id="gallery" className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <span className="text-xs font-extrabold uppercase tracking-widest text-sky-600 dark:text-sky-400">
              Campus Life
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              Moments From Our School Community
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              Click any photograph to view full size.
            </p>
          </div>
        </div>

        <CampusGallery />
      </section>

      {/* 5. SCHOOL GEODATA & LOCATION CARD */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <CampusLocationCard />
      </section>

      {/* 6. LATEST NEWS & ANNOUNCEMENTS (ISR) */}
      {latestPosts.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2">
              <span className="text-xs font-extrabold uppercase tracking-widest text-sky-600 dark:text-sky-400">
                Life at Al-Mu&apos;minun
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                News, Milestones & Events
              </h2>
            </div>

            <Link href="/news">
              <Button variant="ghost" className="text-xs font-bold text-blue-900 dark:text-sky-400 gap-1">
                <span>View All Articles</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {latestPosts.map((post) => (
              <NewsCard key={post.id} post={post} />
            ))}
          </div>
        </section>
      )}

      {/* 7. ADMISSIONS CALL TO ACTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="relative rounded-3xl overflow-hidden bg-gradient-to-r from-blue-950 via-slate-900 to-blue-950 text-white p-8 sm:p-14 border border-blue-900 text-center space-y-6">
          <div className="max-w-2xl mx-auto space-y-3">
            <span
              dir="rtl"
              className="text-amber-400 font-serif text-base block font-bold"
            >
              مستقبل أبنائكم يبدأ من هنا
            </span>
            <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-white">
              Secure Your Child’s Spot for the 2026/2027 Academic Session
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Enrollment is currently open across Nursery, Primary, JSS, and SSS sections. Apply online in minutes to receive your official registration voucher.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link href="/admissions">
              <Button
                size="lg"
                className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm px-8 py-6 shadow-lg gap-2"
              >
                <Sparkles className="h-4 w-4" />
                <span>Begin Online Application</span>
              </Button>
            </Link>

            <Link href="/contact">
              <Button
                size="lg"
                className="border border-white/25 bg-white/10 hover:bg-white/20 text-white font-semibold text-xs sm:text-sm px-6 py-6 backdrop-blur-xs transition-colors cursor-pointer"
              >
                <span>Schedule a School Tour</span>
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
