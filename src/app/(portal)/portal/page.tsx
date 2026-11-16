import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/auth/session";
import { resolveLandingPath } from "@/lib/portal/workspaces";
import { getWorkspaceContext } from "@/lib/portal/workspaces.server";

export default async function PortalRedirectPage() {
  const [{ profile }, { workspaces, lastActiveWorkspace }] = await Promise.all([
    requireAuth(),
    getWorkspaceContext(),
  ]);

  redirect(resolveLandingPath(profile.role, workspaces, lastActiveWorkspace));
}
