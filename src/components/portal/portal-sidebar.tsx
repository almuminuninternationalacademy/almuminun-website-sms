"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Profile } from "@/lib/auth/session";
import {
  getSidebarNav,
  resolveActiveWorkspace,
  type NavIconKey,
  type UserWorkspaces,
  type WorkspaceId,
} from "@/lib/portal/workspaces";
import {
  LayoutDashboard,
  BookMarked,
  School,
  Users,
  GraduationCap,
  FileCheck2,
  CalendarCheck,
  PenTool,
  MessageSquare,
  ListChecks,
  Sparkles,
  ClipboardList,
  HeartHandshake,
  Home,
  BookOpen,
  Settings,
  User,
} from "lucide-react";

const NAV_ICONS: Record<NavIconKey, React.ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  applications: ClipboardList,
  sessions: CalendarCheck,
  subjects: BookMarked,
  classes: School,
  teachers: Users,
  admissions: GraduationCap,
  reports: FileCheck2,
  homeroom: Home,
  attendance: CalendarCheck,
  enrollments: ListChecks,
  remarks: MessageSquare,
  assignedSubjects: BookOpen,
  scoresheets: PenTool,
  children: HeartHandshake,
};

interface PortalSidebarProps {
  profile: Profile;
  workspaces: UserWorkspaces;
  lastActiveWorkspace: WorkspaceId | null;
}

export function PortalSidebar({ profile, workspaces, lastActiveWorkspace }: PortalSidebarProps) {
  const pathname = usePathname();
  const activeWorkspace = resolveActiveWorkspace(pathname, workspaces, lastActiveWorkspace);
  const { heading, links } = getSidebarNav(profile.role, activeWorkspace);

  return (
    <aside className="w-64 shrink-0 border-r border-border/60 bg-card/60 backdrop-blur-xs flex flex-col justify-between p-4 hidden md:flex min-h-[calc(100vh-4rem)]">
      <div className="space-y-6">
        <div>
          <div className="px-3 mb-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground/80 flex items-center justify-between">
            <span>{heading}</span>
            <span className="text-[10px] text-blue-600 font-semibold lowercase">v0.2-shell</span>
          </div>

          <nav className="space-y-1" data-testid="workspace-sidebar">
            {links.map((item) => {
              const Icon = NAV_ICONS[item.icon];
              const isActive = pathname === item.href;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg transition-all ${
                    isActive
                      ? "bg-blue-600 text-white shadow-xs font-semibold"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground"
                  }`}
                >
                  <Icon className={`h-4 w-4 ${isActive ? "text-white" : "text-muted-foreground"}`} />
                  <span>{item.title}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-border/50">
          <div className="px-3 mb-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/70">
            Account
          </div>
          <div className="space-y-1">
            <Link
              href="/portal/profile"
              className={`flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg transition-all ${
                pathname === "/portal/profile"
                  ? "bg-blue-600 text-white shadow-xs font-semibold"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground"
              }`}
            >
              <User className={`h-4 w-4 ${pathname === "/portal/profile" ? "text-white" : "text-muted-foreground"}`} />
              <span>My Profile</span>
            </Link>
            <Link
              href="/portal/settings"
              className={`flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg transition-all ${
                pathname === "/portal/settings"
                  ? "bg-blue-600 text-white shadow-xs font-semibold"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground"
              }`}
            >
              <Settings className={`h-4 w-4 ${pathname === "/portal/settings" ? "text-white" : "text-muted-foreground"}`} />
              <span>Settings</span>
            </Link>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-blue-500/20 bg-blue-50/50 dark:bg-blue-950/20 p-3 space-y-1.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-blue-300">
          <Sparkles className="h-3.5 w-3.5" />
          <span>Active Session</span>
        </div>
        <p className="text-[11px] text-blue-600/80 dark:text-blue-400 leading-snug">
          2026/2027 Academic Session • 1st Term
        </p>
      </div>
    </aside>
  );
}
