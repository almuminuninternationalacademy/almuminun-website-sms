import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type UserRole = Database["public"]["Enums"]["user_role"];

/**
 * Per-request memoised auth lookup so middleware/layout/page/action helpers
 * never issue duplicate supabase.auth.getUser() network round trips.
 */
export const getCurrentUser = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  return user;
});

/**
 * Per-request memoised profile lookup reusing the cached getCurrentUser().
 */
export const getCurrentProfile = cache(async (): Promise<Profile | null> => {
  const user = await getCurrentUser();
  if (!user) {
    return null;
  }

  const supabase = await createClient();
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (error || !profile) {
    return null;
  }

  // If the profile still carries the trigger's default placeholder name while
  // auth.users user_metadata has a real full_name, sync it automatically.
  const metaFullName =
    typeof user.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name.trim()
      : "";
  if (
    profile.full_name === "Initial Administrator" &&
    metaFullName.length > 0 &&
    metaFullName !== "Initial Administrator"
  ) {
    const { data: synced } = await supabase
      .from("profiles")
      .update({ full_name: metaFullName })
      .eq("id", user.id)
      .select("*")
      .single();
    if (synced) {
      return synced;
    }
    return { ...profile, full_name: metaFullName };
  }

  return profile;
});

export async function checkInitialSetupRequired(): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("is_initial_setup_required");

  if (error || data === null) {
    // Fallback: check profile count directly
    const { count } = await supabase
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("role", "admin");
    return (count ?? 0) === 0;
  }

  return Boolean(data);
}

export async function requireAuth() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/login");
  }

  return { user, profile };
}

export async function requireRole(allowedRoles: UserRole[]) {
  const { user, profile } = await requireAuth();

  if (!allowedRoles.includes(profile.role)) {
    // If user is teacher attempting to access admin route, redirect to teacher portal
    if (profile.role === "teacher") {
      redirect("/portal/teacher");
    }
    // If admin attempting to access restricted area
    if (profile.role === "admin") {
      redirect("/portal/admin");
    }
    redirect("/login");
  }

  return { user, profile };
}
