"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { signOutAction } from "@/lib/auth/actions";
import type { Profile } from "@/lib/auth/session";
import {
  WORKSPACE_META,
  resolveActiveWorkspace,
  resolveLandingPath,
  type UserWorkspaces,
  type WorkspaceId,
} from "@/lib/portal/workspaces";
import { formatParentEmailDisplay } from "@/lib/parents/schema";
import { WorkspaceSwitcher } from "@/components/portal/workspace-switcher";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  LogOut,
  User,
  Shield,
  BookOpen,
  Calendar,
  Layers,
  Settings,
  ChevronDown,
  LayoutDashboard,
} from "lucide-react";

interface PortalHeaderProps {
  profile: Profile;
  userEmail: string;
  workspaces: UserWorkspaces;
  lastActiveWorkspace: WorkspaceId | null;
}

export function PortalHeader({
  profile,
  userEmail,
  workspaces,
  lastActiveWorkspace,
}: PortalHeaderProps) {
  const pathname = usePathname();
  const [isSigningOut, startSignOut] = React.useTransition();

  const handleSignOut = () => {
    startSignOut(async () => {
      await signOutAction();
    });
  };

  const activeWorkspace = resolveActiveWorkspace(pathname, workspaces, lastActiveWorkspace);
  const homeHref = activeWorkspace
    ? WORKSPACE_META[activeWorkspace].homeHref
    : resolveLandingPath(profile.role, workspaces, lastActiveWorkspace);

  const roleLabel =
    profile.role === "admin"
      ? profile.job_title || "Administrator"
      : profile.role === "parent"
      ? "Parent"
      : activeWorkspace
      ? WORKSPACE_META[activeWorkspace].label
      : "Teacher";

  const scopeLabel =
    profile.section_scope === "primary"
      ? "Primary Section"
      : profile.section_scope === "secondary"
      ? "Secondary Section"
      : profile.section_scope === "daarul_quran"
      ? "Daarul-Qur'an Section"
      : "Full Access (All Sections)";

  return (
    <header className="print:hidden sticky top-0 z-40 w-full border-b border-border/60 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 shadow-xs">
      <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        {/* Brand & School Logo */}
        <div className="flex items-center gap-3">
          <Link
            href={homeHref}
            className="flex items-center gap-2.5 transition-opacity hover:opacity-90"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/5 border border-border/60 shadow-xs p-1">
              <Image
                src="/brand-logo.png"
                alt="Al-Muminun School Logo"
                width={36}
                height={36}
                className="h-7 w-7 object-contain"
                priority
              />
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-bold tracking-tight text-foreground leading-none">
                Al-Mu&apos;minun
              </span>
              <span className="text-[11px] text-muted-foreground font-medium mt-0.5">
                School Management System
              </span>
            </div>
          </Link>

          {/* Academic Context Badges (Desktop) */}
          <div className="hidden lg:flex items-center gap-2 ml-4 pl-4 border-l border-border/60">
            <Badge
              variant="outline"
              className="text-xs font-medium bg-blue-500/5 text-blue-700 dark:text-blue-400 border-blue-500/20 flex items-center gap-1.5 py-0.5"
            >
              <Calendar className="h-3 w-3" />
              <span>2026/2027 Session</span>
            </Badge>

            {profile.role === "admin" && activeWorkspace === "admin" && (
              <Badge
                variant="outline"
                className="text-xs font-medium bg-slate-500/5 text-slate-700 dark:text-slate-300 border-border/80 flex items-center gap-1.5 py-0.5"
              >
                <Layers className="h-3 w-3" />
                <span>{scopeLabel}</span>
              </Badge>
            )}
          </div>
        </div>

        {/* Multi-Role Workspace Switcher (renders only when user holds >= 2 workspaces) */}
        <div className="flex items-center">
          <WorkspaceSwitcher
            workspaces={workspaces}
            lastActiveWorkspace={lastActiveWorkspace}
          />
        </div>

        {/* User Profile & Actions */}
        <div className="flex items-center gap-2">
          <Link
            href="/portal/profile"
            aria-label="View my profile"
            title="View my profile"
            className="flex items-center gap-2.5 rounded-full py-0.5 pl-2 pr-0.5 transition-colors hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/40"
          >
            <div className="hidden sm:flex flex-col items-end text-right">
              <span className="text-xs font-semibold text-foreground leading-tight">
                {profile.full_name}
              </span>
              <span className="text-[11px] text-muted-foreground capitalize flex items-center gap-1">
                {profile.role === "admin" ? (
                  <Shield className="h-2.5 w-2.5 text-blue-600" />
                ) : (
                  <BookOpen className="h-2.5 w-2.5 text-emerald-600" />
                )}
                {roleLabel}
              </span>
            </div>

            <span className="relative h-9 w-9 rounded-full bg-blue-600/10 text-blue-700 dark:text-blue-400 hover:bg-blue-600/20 font-bold text-xs ring-1 ring-blue-600/20 flex items-center justify-center transition-colors">
              {profile.full_name.charAt(0).toUpperCase()}
            </span>
          </Link>

          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label="Account menu"
              className="h-8 w-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent flex items-center justify-center cursor-pointer transition-colors outline-none"
            >
              <ChevronDown className="h-4 w-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 mt-1">
              <DropdownMenuGroup>
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-semibold leading-none">{profile.full_name}</p>
                    <p className="text-xs leading-none text-muted-foreground">
                      {profile.role === "parent"
                        ? formatParentEmailDisplay(userEmail, profile.login_email_is_placeholder)
                        : userEmail}
                    </p>
                    <div className="pt-1.5 flex items-center gap-1.5">
                      <Badge variant="secondary" className="text-[10px] uppercase font-semibold">
                        {profile.role}
                      </Badge>
                      {profile.job_title && (
                        <span className="text-[11px] text-muted-foreground">
                          {profile.job_title}
                        </span>
                      )}
                    </div>
                  </div>
                </DropdownMenuLabel>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem>
                <Link
                  href="/portal/profile"
                  className="cursor-pointer flex items-center gap-2 w-full"
                >
                  <User className="h-4 w-4" />
                  <span>My Profile</span>
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Link
                  href={homeHref}
                  className="cursor-pointer flex items-center gap-2 w-full"
                >
                  <LayoutDashboard className="h-4 w-4" />
                  <span>Dashboard</span>
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Link
                  href="/portal/settings"
                  className="cursor-pointer flex items-center gap-2 w-full"
                >
                  <Settings className="h-4 w-4" />
                  <span>Settings</span>
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={handleSignOut}
                disabled={isSigningOut}
                className="cursor-pointer text-red-600 focus:text-red-600 focus:bg-red-50 dark:focus:bg-red-950/30 flex items-center gap-2"
              >
                <LogOut className="h-4 w-4" />
                <span>{isSigningOut ? "Signing out..." : "Sign Out"}</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
