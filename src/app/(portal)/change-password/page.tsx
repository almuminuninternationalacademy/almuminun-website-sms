import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Image from "next/image";
import { requireAuth } from "@/lib/auth/session";
import { getSafeParentEmail } from "@/lib/parents/schema";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const metadata: Metadata = {
  title: "Set New Password | Al-Mu'minun Portal",
  description: "Replace your temporary password before accessing the portal.",
};

export default async function ForcedChangePasswordPage() {
  const { user, profile } = await requireAuth();

  const mustChangePassword = Boolean(
    profile.must_change_password ||
      (user.app_metadata?.must_change_password === true &&
        profile.must_change_password !== false)
  );

  if (!mustChangePassword) {
    redirect(profile.role === "parent" ? "/portal/parent" : "/portal");
  }

  return (
    <div className="min-h-screen flex flex-col justify-between bg-gradient-to-br from-slate-900 via-blue-950 to-slate-950 text-slate-100">
      <header className="w-full px-6 py-6 max-w-7xl mx-auto flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Image src="/brand-logo.png" alt="Al-Muminun" width={28} height={28} className="h-7 w-7 object-contain" />
          <span className="text-xs font-semibold text-amber-400">Al-Mu&apos;minun International Academy</span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-8">
        <ResetPasswordForm
          mode="forced"
          userEmail={
            profile.role === "parent"
              ? getSafeParentEmail(user.email, profile.login_email_is_placeholder) ?? undefined
              : user.email ?? undefined
          }
        />
      </main>

      <footer className="w-full px-6 py-4 text-center text-[11px] text-slate-500">
        © {new Date().getFullYear()} Al-Muminun International Academy
      </footer>
    </div>
  );
}
