import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { ArrowLeft } from "lucide-react";

export const metadata: Metadata = {
  title: "Forgot Password | Al-Mu'minun Portal",
  description: "Request a password reset link for your Staff, Admin, or Parent portal account.",
};

export default function ForgotPasswordPage() {
  return (
    <div className="min-h-screen flex flex-col justify-between bg-gradient-to-br from-slate-900 via-blue-950 to-slate-950 text-slate-100">
      <header className="w-full px-6 py-6 max-w-7xl mx-auto flex items-center justify-between">
        <Link
          href="/login"
          className="flex items-center gap-2 text-xs font-medium text-slate-300 hover:text-white transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Sign In</span>
        </Link>
        <div className="flex items-center gap-2">
          <Image src="/brand-logo.png" alt="Al-Muminun" width={28} height={28} className="h-7 w-7 object-contain" />
          <span className="text-xs font-semibold text-amber-400">Al-Mu&apos;minun Academy</span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-8">
        <ForgotPasswordForm />
      </main>

      <footer className="w-full px-6 py-4 text-center text-[11px] text-slate-500">
        © {new Date().getFullYear()} Al-Muminun International Academy
      </footer>
    </div>
  );
}
