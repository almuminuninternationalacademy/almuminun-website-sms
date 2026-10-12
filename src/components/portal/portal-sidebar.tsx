"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Profile } from "@/lib/auth/session";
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
} from "lucide-react";

interface PortalSidebarProps {
  profile: Profile;
}

interface NavItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  phase?: string;
}

export function PortalSidebar({ profile }: PortalSidebarProps) {
  const pathname = usePathname();

  const adminNavItems: NavItem[] = [
    {
      title: "Dashboard Overview",
      href: "/portal/admin",
      icon: LayoutDashboard,
    },
    {
      title: "Online Applications",
      href: "/portal/admin/applications",
      icon: ClipboardList,
    },
    {
      title: "Sessions & Terms",
      href: "/portal/admin/sessions",
      icon: CalendarCheck,
    },
    {
      title: "Subject Catalog",
      href: "/portal/admin/subjects",
      icon: BookMarked,
    },
    {
      title: "Classes & Sections",
      href: "/portal/admin/classes",
      icon: School,
    },
    {
      title: "Teacher Assignments",
      href: "/portal/admin/teachers",
      icon: Users,
    },
    {
      title: "Student Admissions",
      href: "/portal/admin/students",
      icon: GraduationCap,
    },
    {
      title: "Reports & Publishing",
      href: "/portal/admin/reports",
      icon: FileCheck2,
    },
  ];

  const teacherNavItems: NavItem[] = [
    {
      title: "Teacher Overview",
      href: "/portal/teacher",
      icon: LayoutDashboard,
    },
    {
      title: "Class Attendance",
      href: "/portal/teacher/attendance",
      icon: CalendarCheck,
    },
    {
      title: "Score Entry (CA & Exam)",
      href: "/portal/teacher/scores",
      icon: PenTool,
    },
    {
      title: "Subject Enrollments",
      href: "/portal/teacher/enrollments",
      icon: ListChecks,
    },
    {
      title: "Term Remarks",
      href: "/portal/teacher/remarks",
      icon: MessageSquare,
    },
  ];

  const parentNavItems: NavItem[] = [
    {
      title: "My Children",
      href: "/portal/parent",
      icon: HeartHandshake,
    },
  ];

  const navItems =
    profile.role === "admin"
      ? adminNavItems
      : profile.role === "parent"
      ? parentNavItems
      : teacherNavItems;

  return (
    <aside className="w-64 shrink-0 border-r border-border/60 bg-card/60 backdrop-blur-xs flex flex-col justify-between p-4 hidden md:flex min-h-[calc(100vh-4rem)]">
      <div className="space-y-6">
        {/* Navigation Category */}
        <div>
          <div className="px-3 mb-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground/80 flex items-center justify-between">
            <span>
              {profile.role === "admin"
                ? "Administration"
                : profile.role === "parent"
                ? "Parent Portal"
                : "Teacher Workspace"}
            </span>
            <span className="text-[10px] text-blue-600 font-semibold lowercase">
              v0.2-shell
            </span>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center justify-between px-3 py-2 text-xs font-medium rounded-lg transition-all ${
                    isActive
                      ? "bg-blue-600 text-white shadow-xs font-semibold"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className={`h-4 w-4 ${isActive ? "text-white" : "text-muted-foreground"}`} />
                    <span>{item.title}</span>
                  </div>

                  {item.phase && (
                    <span
                      className={`text-[9px] px-1.5 py-0.5 rounded font-medium ${
                        isActive
                          ? "bg-white/20 text-white"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {item.phase}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Footer Info Box */}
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
