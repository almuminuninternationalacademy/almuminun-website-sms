import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/auth/session";

export default async function PortalRedirectPage() {
  const { profile } = await requireAuth();

  if (profile.role === "admin") {
    redirect("/portal/admin");
  } else if (profile.role === "teacher") {
    redirect("/portal/teacher");
  } else if (profile.role === "parent") {
    redirect("/portal/parent");
  }

  // Fallback
  redirect("/login");
}
