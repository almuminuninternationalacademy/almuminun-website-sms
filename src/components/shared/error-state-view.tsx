"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Home,
  LayoutDashboard,
  LogIn,
  Phone,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export type ErrorStateVariant = "root" | "marketing" | "portal";

interface ErrorStateViewProps {
  variant?: ErrorStateVariant;
  error?: Error & { digest?: string };
  reset?: () => void;
  title?: string;
  description?: string;
}

export function ErrorStateView({
  variant = "root",
  error,
  reset,
  title = "This Page Couldn't Load",
  description,
}: ErrorStateViewProps) {
  const router = useRouter();
  const isPortal = variant === "portal";

  const resolvedDescription =
    description ??
    (isPortal
      ? "Something went wrong while loading this portal page. This is usually temporary — please try again, or go back to your dashboard."
      : "We ran into a temporary problem loading this page. Please try again in a moment, or return to the homepage.");

  const wrapperClass =
    variant === "root"
      ? "min-h-screen flex flex-col bg-slate-50 dark:bg-zinc-950 text-foreground"
      : variant === "portal"
        ? "flex flex-1 items-center justify-center py-10 px-4"
        : "flex flex-1 items-center justify-center py-16 px-4 bg-slate-50/70";

  const handleRetry = () => {
    if (reset) {
      reset();
    } else {
      window.location.reload();
    }
  };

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
            {/* Crest & Status Badge */}
            <div className="flex flex-col items-center gap-3">
              <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 dark:bg-amber-950/30 ring-1 ring-amber-500/25 shadow-xs">
                <Image
                  src="/brand-logo.png"
                  alt="Al-Mu'minun Crest"
                  width={44}
                  height={44}
                  className="h-11 w-11 object-contain"
                />
              </div>

              <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-bold tracking-wider text-amber-800 dark:text-amber-300">
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>TEMPORARILY UNAVAILABLE</span>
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
                الصفحة غير متاحة حالياً
              </p>
              <p className="text-sm text-muted-foreground max-w-md mx-auto leading-relaxed pt-1">
                {resolvedDescription}
              </p>
              {error?.digest && (
                <p className="text-[11px] text-muted-foreground/80 font-mono pt-1">
                  Reference ID: {error.digest}
                </p>
              )}
            </div>

            {/* Primary Actions */}
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <Button
                type="button"
                onClick={handleRetry}
                className="h-9 gap-2 text-xs font-semibold bg-[#1E3A8A] hover:bg-[#1E3A8A]/90 text-white cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Try Again</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                onClick={() => window.location.reload()}
                className="h-9 gap-2 text-xs font-semibold cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Reload</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                onClick={() => router.back()}
                className="h-9 gap-2 text-xs font-semibold cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Go Back</span>
              </Button>
            </div>

            {/* Secondary Destination & Helpdesk */}
            <div className="pt-4 border-t border-border/60 flex flex-col sm:flex-row items-center justify-center gap-3 text-xs">
              {isPortal ? (
                <Link
                  href="/portal"
                  className="inline-flex items-center gap-1.5 font-semibold text-[#1E3A8A] dark:text-blue-400 hover:underline"
                >
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  <span>Back to Portal Dashboard</span>
                </Link>
              ) : (
                <Link
                  href="/"
                  className="inline-flex items-center gap-1.5 font-semibold text-[#1E3A8A] dark:text-blue-400 hover:underline"
                >
                  <Home className="h-3.5 w-3.5" />
                  <span>Back to Homepage</span>
                </Link>
              )}

              <span className="hidden sm:inline text-muted-foreground">•</span>

              <a
                href="tel:08102301860"
                className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors"
              >
                <Phone className="h-3.5 w-3.5 text-[#0284C7]" />
                <span>Helpdesk: 08102301860</span>
              </a>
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
