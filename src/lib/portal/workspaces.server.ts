import { cache } from "react";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { requireAuth, type Profile } from "@/lib/auth/session";
import {
  WORKSPACE_COOKIE,
  isWorkspaceId,
  resolveUserWorkspaces,
  type AssignmentCounter,
  type UserWorkspaces,
  type WorkspaceId,
} from "./workspaces";

/**
 * Returns which workspaces (Admin / Form Master / Subject Teacher) a user holds
 * in the active term. Reads go through the caller's own session, so RLS
 * (`*_select_own` policies) scopes them to the user's own assignment rows.
 */
export async function getUserWorkspaces(
  userId: string,
  profile: Pick<Profile, "role">,
  activeTermId: string | null
): Promise<UserWorkspaces> {
  const supabase = await createClient();

  const countAssignments: AssignmentCounter = async (table, teacherId, termId) => {
    const { count, error } = await supabase
      .from(table)
      .select("id", { count: "exact", head: true })
      .eq("teacher_id", teacherId)
      .eq("term_id", termId);
    // Fail closed: a lookup error hides the workspace rather than showing a broken one.
    return error ? 0 : count ?? 0;
  };

  const countLinkedChildren = async (parentId: string) => {
    const { count, error } = await supabase
      .from("parent_students")
      .select("id", { count: "exact", head: true })
      .eq("parent_id", parentId);
    return error ? 0 : count ?? 0;
  };

  return resolveUserWorkspaces(
    profile.role,
    userId,
    activeTermId,
    countAssignments,
    countLinkedChildren
  );
}

export interface WorkspaceContext {
  workspaces: UserWorkspaces;
  lastActiveWorkspace: WorkspaceId | null;
  activeTermId: string | null;
}

/**
 * Per-request memoised workspace context. The portal layout and the page both
 * call this, but React's request-scoped cache() ensures the term + assignment
 * queries run only once per render.
 */
export const getWorkspaceContext = cache(async (): Promise<WorkspaceContext> => {
  const { user, profile } = await requireAuth();
  const supabase = await createClient();

  const { data: currentTerm } = await supabase
    .from("terms")
    .select("id")
    .eq("is_current", true)
    .maybeSingle();

  const activeTermId = currentTerm?.id ?? null;
  const workspaces = await getUserWorkspaces(user.id, profile, activeTermId);

  const cookieValue = (await cookies()).get(WORKSPACE_COOKIE)?.value;
  const lastActiveWorkspace = isWorkspaceId(cookieValue) ? cookieValue : null;

  return { workspaces, lastActiveWorkspace, activeTermId };
});

