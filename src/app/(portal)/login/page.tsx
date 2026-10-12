import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { checkInitialSetupRequired } from "@/lib/auth/session";
import { LoginForm } from "@/components/auth/login-form";
import { ArrowLeft, BookOpen, Compass } from "lucide-react";

export const metadata: Metadata = {
  title: "Staff & Admin Portal Login",
  description:
    "Institutional access for Al-Muminun International Academy teachers, administrators, and staff.",
};

export default async function LoginPage() {
  const initialSetupRequired = await checkInitialSetupRequired();

  return (
    <div className="min-h-screen flex flex-col justify-between bg-gradient-to-br from-slate-900 via-blue-950 to-slate-950 text-slate-100 relative overflow-hidden">
      {/* Decorative background glows */}
      <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] rounded-full bg-blue-600/15 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] rounded-full bg-indigo-600/15 blur-[120px] pointer-events-none" />

      {/* Top Header Navigation */}
      <header className="relative z-10 w-full px-6 py-6 max-w-7xl mx-auto flex items-center justify-between">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-xs font-medium text-slate-300 hover:text-white transition-colors group"
        >
          <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
          <span>Back to Al-Muminun Public Website</span>
        </Link>

        <div className="flex items-center gap-2 text-xs text-amber-400/90 font-medium">
          <BookOpen className="h-4 w-4 text-amber-400" />
          <span>Al-Mu&apos;minun International Academy</span>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 py-8 sm:px-6">
        <div className="w-full max-w-md space-y-6">
          {/* School Badge / Branding Header */}
          <div className="text-center space-y-2">
            <div className="inline-flex items-center justify-center p-2 rounded-2xl bg-white/5 border border-white/10 shadow-inner backdrop-blur-sm mb-1">
              <Image
                src="/brand-logo.png"
                alt="Al-Muminun International Academy Logo"
                width={72}
                height={72}
                className="h-16 w-16 object-contain"
                priority
              />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Al-Muminun Portal
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 max-w-sm mx-auto">
              School Management System for Nursery, Primary & Secondary Sections
            </p>
          </div>

          {/* Form */}
          <LoginForm initialSetupRequired={initialSetupRequired} />
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 w-full px-6 py-6 text-center text-xs text-slate-500">
        <div className="flex items-center justify-center gap-4 text-[11px]">
          <span>© {new Date().getFullYear()} Al-Muminun International Academy</span>
          <span>•</span>
          <span>Suleja, Niger State</span>
          <span>•</span>
          <span className="flex items-center gap-1">
            <Compass className="h-3 w-3" />
            Empowering Modern & Islamic Excellence
          </span>
        </div>
      </footer>
    </div>
  );
}
