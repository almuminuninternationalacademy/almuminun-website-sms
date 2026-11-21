import type { Metadata } from "next";
import { requireAuth } from "@/lib/auth/session";
import { SettingsPanel } from "@/components/portal/settings-panel";

export const metadata: Metadata = {
  title: "Account Settings | Al-Mu'minun Portal",
  description: "Manage your profile summary and update your portal password.",
};

export default async function PortalSettingsPage() {
  const { user, profile } = await requireAuth();

  return <SettingsPanel profile={profile} userEmail={user.email ?? ""} />;
}
