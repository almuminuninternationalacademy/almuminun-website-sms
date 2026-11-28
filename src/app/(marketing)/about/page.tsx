import * as React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import {
  Sparkles,
  Award,
  CheckCircle2,
  Compass,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { CampusLocationCard } from "@/components/marketing/campus-location-card";

export const metadata: Metadata = {
  title: "About Our Academy — History, Leadership & Philosophy",
  description:
    "Learn about Al-Mu’minun International Academy, founded by Alhaji Yusuf Abdussalam Jabratah in Suleja, Niger State. Discover our dual-curriculum mission and Tahfeez excellence.",
};

export default function AboutPage() {
  return (
    <div className="space-y-16 sm:space-y-24 pb-20">
      {/* 1. Page Header */}
      <section className="bg-gradient-to-b from-blue-950 via-slate-900 to-slate-950 text-white py-16 sm:py-24 px-4 sm:px-6 text-center">
        <div className="max-w-4xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-900/60 border border-blue-700/60 text-sky-200 text-xs font-semibold">
            <span
              dir="rtl"
              className="font-serif text-amber-300 font-bold text-sm tracking-wide"
            >
              مدرسة المؤمنين العالمية الأكاديمية
            </span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white">
            Nurturing Knowledge on the Foundations of Faith & Truth
          </h1>

          <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto leading-relaxed">
            Founded by <strong>Alhaji Yusuf Abdussalam Jabratah</strong>, Al-Mu’minun International Academy was established to solve a critical challenge: providing world-class academic rigour without sacrificing authentic Islamic character and Qur’anic mastery.
          </p>
        </div>
      </section>

      {/* 2. Building Fascia Inscription & Guiding Creed */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="rounded-3xl border border-amber-500/30 bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent p-8 sm:p-12 text-center space-y-4">
          <span className="text-xs font-bold uppercase tracking-widest text-amber-600 dark:text-amber-400">
            Our Guiding Creed & Fascia Inscription
          </span>
          <div
            dir="rtl"
            className="text-2xl sm:text-4xl font-serif font-black text-amber-700 dark:text-amber-300 tracking-wide"
          >
            العلم كتاب وسنة على فهم السلف الصالح
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-2xl mx-auto italic">
            &ldquo;Knowledge is the Book [of Allah] and the Sunnah [of His Messenger ﷺ] upon the understanding of the righteous predecessors.&rdquo;
          </p>
        </div>
      </section>

      {/* 3. History & Founder Narrative */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
        <div className="space-y-6">
          <div className="space-y-2">
            <span className="text-xs font-extrabold uppercase tracking-widest text-sky-600 dark:text-sky-400">
              Our Genesis
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              The Vision of Alhaji Yusuf Abdussalam Jabratah
            </h2>
          </div>

          <div className="space-y-4 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <p>
              In Suleja, Niger State, parents frequently faced a difficult choice: send their children to secular academies with sound academic standards but minimal spiritual grounding, or traditional institutions with limited STEM and literacy training.
            </p>
            <p>
              Al-Mu’minun International Academy was founded to bridge this divide. Under the visionary stewardship of Alhaji Yusuf Abdussalam Jabratah, the institution created a balanced ecosystem where students study advanced Mathematics, Sciences, English, and Technology side by side with classical Arabic grammar, Hadith sciences, and structured Tahfeez al-Qur&apos;an.
            </p>
            <p>
              Today, the institution accommodates scholars across three distinct educational tiers—Nursery/Primary, Junior Secondary School (JSS), and Senior Secondary School (SSS)—with modern facilities in Kwamba, Suleja.
            </p>
          </div>

          <div className="pt-2 flex items-center gap-4">
            <div className="flex items-center gap-2 text-xs font-bold text-blue-900 dark:text-blue-300">
              <Award className="h-4 w-4 text-amber-500" />
              <span>Full Dual-Curriculum Alignment</span>
            </div>
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-900 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              <span>Certified Tahfeez Department</span>
            </div>
          </div>
        </div>

        {/* Visual Box */}
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-lg">
          <div className="relative aspect-[4/3] w-full">
            <Image
              src="/images/school/campus-main-building.webp"
              alt="Main academic building of Al-Mu'minun International Academy in Kwamba, Suleja"
              width={1200}
              height={896}
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-6 sm:p-8 space-y-5">
            <div className="flex items-center gap-4">
              <div className="relative w-14 h-14 shrink-0">
                <Image
                  src="/brand-logo.png"
                  alt="School Emblem"
                  fill
                  sizes="56px"
                  className="object-contain"
                />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white uppercase">
                  Al-Mu’minun International Academy
                </h3>
                <p className="text-xs text-sky-600 dark:text-sky-400 font-semibold">
                  Suleja, Niger State • Federal Republic of Nigeria
                </p>
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400 font-medium">Founder &amp; Director:</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  Alhaji Yusuf Abdussalam Jabratah
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400 font-medium">Institutional Motto:</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  Knowledge is Light (العلم نور)
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400 font-medium">Tahfeez Milestone:</span>
                <span className="font-bold text-amber-600 dark:text-amber-400">
                  9 Huffaz Memorizers Graduated
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-400 font-medium">School District:</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  Kwamba, Suleja (910101)
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Vision & Mission Cards */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-8 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4 shadow-xs">
          <div className="h-10 w-10 rounded-xl bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 flex items-center justify-center font-bold">
            <Compass className="h-5 w-5" />
          </div>
          <h3 className="text-xl font-black text-slate-900 dark:text-white">Our Vision</h3>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            To be a leading center of Islamic and modern educational excellence in Nigeria, producing morally upright, intellectually outstanding, and God-conscious scholars who lead with conviction and humility.
          </p>
        </div>

        <div className="p-8 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4 shadow-xs">
          <div className="h-10 w-10 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 flex items-center justify-center font-bold">
            <Sparkles className="h-5 w-5" />
          </div>
          <h3 className="text-xl font-black text-slate-900 dark:text-white">Our Mission</h3>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            To provide an integrated, structured educational environment that instills the fear of Allah, rigorous scientific inquiry, fluency in Arabic and English, and discipline, equipping students for lifelong success in this world and the Hereafter.
          </p>
        </div>
      </section>

      {/* 5. Campus Overview & School Facilities */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <span className="text-xs font-extrabold uppercase tracking-widest text-sky-600 dark:text-sky-400">
            State-of-the-Art Infrastructure
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
            Purpose-Built for Holistic Development
          </h2>
        </div>

        {/* Aerial Campus Overview */}
        <div className="relative overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
          <Image
            src="/images/school/campus-aerial.webp"
            alt="Aerial overview of the Al-Mu'minun International Academy campus in Kwamba, Suleja"
            width={1376}
            height={768}
            sizes="(max-width: 1280px) 100vw, 1232px"
            className="w-full h-auto max-h-[420px] object-cover"
          />
          <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Kwamba Campus Panorama
              </h3>
              <p className="text-xs text-slate-500">
                Purpose-built academic blocks, central mosque, ICT labs, and supervised boarding halls.
              </p>
            </div>
          </div>
        </div>

        {/* Boarding & Hostel Highlight */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs">
          <div className="lg:col-span-6 overflow-hidden rounded-2xl">
            <Image
              src="/images/school/campus-hostel.webp"
              alt="Secure student boarding and hostel facilities at Al-Mu'minun International Academy"
              width={1376}
              height={768}
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="w-full h-auto object-cover"
            />
          </div>
          <div className="lg:col-span-6 space-y-3">
            <span className="text-xs font-extrabold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
              Boarding &amp; Welfare
            </span>
            <h3 className="text-xl font-black text-slate-900 dark:text-white">
              Safe, Disciplined Residential Hostels
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Separate, supervised hostels for male and female scholars with 24/7 welfare care, structured prep hours, and early-morning Tahfeez &amp; Muraja&apos;ah routines.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Science Laboratories
            </h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              Equipped for hands-on Physics, Chemistry, and Biology practicals preparing candidates for WAEC, NECO, and NBAIS.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              ICT & Computer Center
            </h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              Modern digital workstations providing digital literacy, coding, and CBT examination readiness.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              School Mosque & Tahfeez Arena
            </h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              Tranquil spiritual environment for daily congregational prayers and focused Qur&apos;anic memorization circles.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Secure Hostels & Boarding
            </h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              Disciplined, safe residential halls with 24/7 welfare supervision for boys and girls separately.
            </p>
          </div>
        </div>
      </section>

      {/* 6. School Location Card */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <CampusLocationCard />
      </section>

      {/* 7. CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 text-center">
        <div className="rounded-3xl bg-blue-950 text-white p-8 sm:p-12 space-y-4">
          <h3 className="text-xl sm:text-2xl font-black">
            Experience Al-Mu’minun Firsthand
          </h3>
          <p className="text-xs sm:text-sm text-slate-300 max-w-lg mx-auto">
            Schedule a visit to our Kwamba school or enroll your child for the 2026/2027 academic session today.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link href="/admissions">
              <Button className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs">
                Enroll Now
              </Button>
            </Link>
            <Link href="/contact">
              <Button className="border border-white/25 bg-white/10 hover:bg-white/20 text-white font-semibold text-xs py-2 px-4 backdrop-blur-xs transition-colors cursor-pointer">
                Contact School Office
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
