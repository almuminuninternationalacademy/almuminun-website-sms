"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Home,
  LayoutDashboard,
  LogIn,
  Mail,
  Settings,
  User,
  GraduationCap,
  Compass,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export type NotFoundVariant = "root" | "marketing" | "portal";

interface NotFoundViewProps {
  variant?: NotFoundVariant;
  title?: string;
  description?: string;
}

export function NotFoundView({
  variant = "root",
  title = "Page Not Found",
  description,
}: NotFoundViewProps) {
  const router = useRouter();

  const isPortal = variant === "portal";
  const resolvedDescription =
    description ??
    (isPortal
      ? "The portal page or record you requested could not be found, or you may not have access to view it."
      : "The page you are looking for may have been moved, renamed, or does not exist.");

  const wrapperClass =
    variant === "root"
      ? "min-h-screen flex flex-col bg-slate-50 dark:bg-zinc-950 text-foreground"
      : variant === "portal"
        ? "flex flex-1 items-center justify-center py-10 px-4"
        : "flex flex-1 items-center justify-center py-16 px-4 bg-slate-50/70";

  return (
    <div className={wrapperClass}>
      {variant === "root" && (
        <header className="border-b border-border/60 bg-background/95 backdrop-blur">
          <div className="max-w-5xl mx-auto flex h-16 items-center justify-between px-4 sm:px-6">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white border border-border/60 shadow-xs p-1">
                <Image
                  src="/brand-logo.png"
                  alt="Al-Mu'minun International Academy Logo"
                  width={36}
                  height={36}
                  className="h-7 w-7 object-contain"
                />
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-bold tracking-tight text-foreground leading-none">
                  Al-Mu&apos;minun International Academy
                </span>
                <span className="text-[11px] text-muted-foreground font-medium mt-0.5">
                  The Right Paths • الصراط المستقيم
                </span>
              </div>
            </Link>

            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A]/90 transition-colors"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Portal Login</span>
            </Link>
          </div>
        </header>
      )}

      <div
        className={
          variant === "root"
            ? "flex-1 flex items-center justify-center px-4 py-12 sm:py-16"
            : "w-full max-w-xl"
        }
      >
        <Card className="w-full max-w-xl border-border/70 shadow-sm overflow-hidden">
          <div className="h-1.5 w-full bg-gradient-to-r from-[#1E3A8A] via-[#0284C7] to-[#D97706]" />
          <CardContent className="p-6 sm:p-8 text-center space-y-6">
            {/* Crest & 404 Emblem */}
            <div className="flex flex-col items-center gap-3">
              <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-[#E0F2FE]/70 dark:bg-blue-950/40 ring-1 ring-[#1E3A8A]/15 shadow-xs">
                <Image
                  src="/brand-logo.png"
                  alt="Al-Mu'minun Crest"
                  width={44}
                  height={44}
                  className="h-11 w-11 object-contain"
                />
              </div>

              <div className="inline-flex items-center gap-2 rounded-full border border-[#1E3A8A]/20 bg-[#1E3A8A]/5 px-3 py-1 text-xs font-bold tracking-wider text-[#1E3A8A] dark:text-blue-400">
                <Compass className="h-3.5 w-3.5 text-[#D97706]" />
                <span>ERROR 404</span>
              </div>
            </div>

            {/* Bilingual Title & Message */}
            <div className="space-y-2">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                {title}
              </h1>
              <p
                dir="rtl"
                lang="ar"
                className="text-base font-semibold text-[#1E3A8A] dark:text-blue-400"
              >
                الصفحة غير موجودة
              </p>
              <p className="text-sm text-muted-foreground max-w-md mx-auto leading-relaxed pt-1">
                {resolvedDescription}
              </p>
            </div>

            {/* Primary Actions */}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.back()}
                className="h-9 gap-2 text-xs font-semibold cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Go Back</span>
              </Button>

              {isPortal ? (
                <Link
                  href="/portal"
                  className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-[#1E3A8A] px-4 text-xs font-semibold text-white hover:bg-[#1E3A8A]/90 transition-colors"
                >
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  <span>Back to Portal</span>
                </Link>
              ) : (
                <Link
                  href="/"
                  className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-[#1E3A8A] px-4 text-xs font-semibold text-white hover:bg-[#1E3A8A]/90 transition-colors"
                >
                  <Home className="h-3.5 w-3.5" />
                  <span>Back to Homepage</span>
                </Link>
              )}
            </div>

            {/* Secondary Quick Links */}
            <div className="pt-4 border-t border-border/60">
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-3">
                Helpful Destinations
              </p>
              {isPortal ? (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Link
                    href="/portal/profile"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-accent transition-colors"
                  >
                    <User className="h-3.5 w-3.5 text-[#0284C7]" />
                    <span>My Profile</span>
                  </Link>
                  <Link
                    href="/portal/settings"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-accent transition-colors"
                  >
                    <Settings className="h-3.5 w-3.5 text-[#0284C7]" />
                    <span>Account Settings</span>
                  </Link>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Link
                    href="/admissions"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-accent transition-colors"
                  >
                    <GraduationCap className="h-3.5 w-3.5 text-[#0284C7]" />
                    <span>Admissions</span>
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-accent transition-colors"
                  >
                    <LogIn className="h-3.5 w-3.5 text-[#0284C7]" />
                    <span>Staff &amp; Parent Portal</span>
                  </Link>
                  <Link
                    href="/contact"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-accent transition-colors"
                  >
                    <Mail className="h-3.5 w-3.5 text-[#0284C7]" />
                    <span>Contact School</span>
                  </Link>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {variant === "root" && (
        <footer className="border-t border-border/50 py-4 px-4 text-center text-[11px] text-muted-foreground">
          Al-Mu&apos;minun International Academy • Angwan Gwari New Site, Kwamba, Suleja, Niger State
        </footer>
      )}
    </div>
  );
}
