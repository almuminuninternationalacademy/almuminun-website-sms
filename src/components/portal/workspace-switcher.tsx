"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Shield, School, BookOpen, HeartHandshake } from "lucide-react";
import {
  WORKSPACE_META,
  listWorkspaces,
  resolveActiveWorkspace,
  shouldShowWorkspaceSwitcher,
  type UserWorkspaces,
  type WorkspaceId,
} from "@/lib/portal/workspaces";

const WORKSPACE_ICONS: Record<WorkspaceId, React.ComponentType<{ className?: string }>> = {
  admin: Shield,
  form_master: School,
  subject_teacher: BookOpen,
  parent: HeartHandshake,
};

interface WorkspaceTabsProps {
  workspaces: UserWorkspaces;
  activeWorkspace: WorkspaceId | null;
}

/** Presentational tab strip; renders nothing for single-workspace users. */
export function WorkspaceTabs({ workspaces, activeWorkspace }: WorkspaceTabsProps) {
  if (!shouldShowWorkspaceSwitcher(workspaces)) {
    return null;
  }

  return (
    <nav
      aria-label="Workspace switcher"
      data-testid="workspace-switcher"
      className="flex items-center gap-1 rounded-xl border border-border/60 bg-muted/40 p-1"
    >
      {listWorkspaces(workspaces).map((id) => {
        const Icon = WORKSPACE_ICONS[id];
        const isActive = id === activeWorkspace;
        return (
          <Link
            key={id}
            href={WORKSPACE_META[id].homeHref}
            data-workspace={id}
            aria-current={isActive ? "page" : undefined}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
              isActive
                ? "bg-blue-600 text-white shadow-xs"
                : "text-muted-foreground hover:bg-accent hover:text-foreground"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{WORKSPACE_META[id].label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

interface WorkspaceSwitcherProps {
  workspaces: UserWorkspaces;
  lastActiveWorkspace: WorkspaceId | null;
}

export function WorkspaceSwitcher({ workspaces, lastActiveWorkspace }: WorkspaceSwitcherProps) {
  const pathname = usePathname();
  const activeWorkspace = resolveActiveWorkspace(pathname, workspaces, lastActiveWorkspace);
  return <WorkspaceTabs workspaces={workspaces} activeWorkspace={activeWorkspace} />;
}

