"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import {
  WORKSPACE_COOKIE,
  getWorkspaceForPath,
  listWorkspaces,
  type UserWorkspaces,
} from "@/lib/portal/workspaces";

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

/**
 * Remembers the workspace the user last actually worked in, so the next visit
 * lands there. Written client-side because Server Components cannot set
 * cookies; recorded only on real navigations (not link prefetches) and only
 * for workspaces the user holds. The server re-validates it on every read.
 */
export function WorkspaceTracker({ workspaces }: { workspaces: UserWorkspaces }) {
  const pathname = usePathname();
  const heldKey = listWorkspaces(workspaces).join(",");

  React.useEffect(() => {
    const workspace = getWorkspaceForPath(pathname);
    if (!workspace || !heldKey.split(",").includes(workspace)) {
      return;
    }
    document.cookie = `${WORKSPACE_COOKIE}=${workspace}; path=/; max-age=${ONE_YEAR_SECONDS}; samesite=lax`;
  }, [pathname, heldKey]);

  return null;
}

