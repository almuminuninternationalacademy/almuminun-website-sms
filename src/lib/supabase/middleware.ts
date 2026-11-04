import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "./database.types";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // IMPORTANT: Refresh auth token by reading the user
  let user = null;
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error) {
      // If the session token is invalid/stale (e.g. user deleted in a data wipe),
      // purge the dead cookies so the browser stops sending them.
      if (error.code === "refresh_token_not_found" || error.status === 400) {
        request.cookies.getAll().forEach((cookie) => {
          if (cookie.name.startsWith("sb-")) {
            supabaseResponse.cookies.delete(cookie.name);
          }
        });
      }
    } else {
      user = data.user;
    }
  } catch {
    user = null;
  }

  const path = request.nextUrl.pathname;

  // Helper to carry cookies over on redirect
  const createRedirectResponse = (url: URL) => {
    const redirectResponse = NextResponse.redirect(url);
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie.name, cookie.value, cookie);
    });
    return redirectResponse;
  };

  // 0. Fallback: if a magic-link lands on "/" with a code param, forward to callback handler
  if (path === "/" && request.nextUrl.searchParams.has("code")) {
    const url = request.nextUrl.clone();
    url.pathname = "/api/auth/callback";
    // Preserve all existing query params (code, next, etc.)
    return createRedirectResponse(url);
  }

  // 1. Guard protected portal routes: redirect unauthenticated users to /login
  if (path.startsWith("/portal") && !user) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", path);
    return createRedirectResponse(url);
  }

  // 2. If authenticated user visits /login, redirect to their dashboard
  if (path === "/login" && user) {
    const role = user.app_metadata?.role as string | undefined;
    const url = request.nextUrl.clone();
    url.searchParams.delete("next");
    if (role === "admin") {
      url.pathname = "/portal/admin";
    } else if (role === "teacher") {
      url.pathname = "/portal/teacher";
    } else if (role === "parent") {
      url.pathname = "/portal/parent";
    } else {
      url.pathname = "/portal";
    }
    return createRedirectResponse(url);
  }

  // 3. Role-based guard: prevent non-admins from accessing /portal/admin
  if (user && path.startsWith("/portal/admin")) {
    const role = user.app_metadata?.role as string | undefined;
    if (role && role !== "admin") {
      const url = request.nextUrl.clone();
      url.pathname = role === "teacher" ? "/portal/teacher" : role === "parent" ? "/portal/parent" : "/portal";
      return createRedirectResponse(url);
    }
  }

  return supabaseResponse;
}
