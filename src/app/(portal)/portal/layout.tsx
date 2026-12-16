import * as React from "react";
import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/auth/session";
import { getWorkspaceContext } from "@/lib/portal/workspaces.server";
import { PortalHeader } from "@/components/portal/portal-header";
import { PortalSidebar } from "@/components/portal/portal-sidebar";
import { WorkspaceTracker } from "@/components/portal/workspace-tracker";
import { Toaster } from "@/components/ui/sonner";

export default async function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [{ user, profile }, { workspaces, lastActiveWorkspace }] = await Promise.all([
    requireAuth(),
    getWorkspaceContext(),
  ]);

  const mustChangePassword = Boolean(
    profile.must_change_password ||
      (user.app_metadata?.must_change_password === true &&
        profile.must_change_password !== false)
  );

  if (mustChangePassword) {
    redirect("/change-password");
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50/50 dark:bg-zinc-950 text-foreground print:bg-white print:min-h-0">
      <WorkspaceTracker workspaces={workspaces} />
      <PortalHeader
        profile={profile}
        userEmail={user.email ?? ""}
        workspaces={workspaces}
        lastActiveWorkspace={lastActiveWorkspace}
      />

      <div className="flex-1 flex max-w-7xl w-full mx-auto print:block print:max-w-none">
        <PortalSidebar
          profile={profile}
          workspaces={workspaces}
          lastActiveWorkspace={lastActiveWorkspace}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 min-w-0 overflow-y-auto print:p-0 print:overflow-visible">
          {children}
        </main>
      </div>

      <footer className="print:hidden border-t border-border/40 py-3 px-4 sm:px-8 text-center text-[11px] text-muted-foreground/80 bg-background/50">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>Al-Mu’minun International Academy SMS</span>
          <span>
            Powered by{" "}
            <span className="font-semibold text-foreground/80">Edgetechnical Solutions Limited</span> • Helpdesk:{" "}
            <a href="tel:08102301860" className="text-blue-600 dark:text-blue-400 hover:underline">
              08102301860
            </a>
          </span>
        </div>
      </footer>
      <Toaster
        richColors
        closeButton
        duration={4000}
        offset={{ top: 72, right: 16 }}
        mobileOffset={{ top: 72, left: 12, right: 12 }}
      />
    </div>
  );
}
