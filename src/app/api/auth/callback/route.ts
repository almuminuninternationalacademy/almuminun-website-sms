import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Auth callback route — exchanges the Supabase PKCE `code` query parameter
 * for a session, then redirects the user to the appropriate dashboard.
 *
 * Supabase magic-link / OTP emails append `?code=<value>` to the redirect URL.
 * Without this handler the code is never exchanged and the user sees the
 * landing page instead of their dashboard.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/portal";

  if (code) {
    const cookieStore = await cookies();
    const supabase = createServerClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll(cookiesToSet) {
            try {
              cookiesToSet.forEach(({ name, value, options }) =>
                cookieStore.set(name, value, options)
              );
            } catch {
              // Ignored — cookie write may fail in edge cases but
              // the middleware will handle token refresh on subsequent requests.
            }
          },
        },
      }
    );

    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && data.user) {
      // Preserve explicit password-reset redirect after PKCE code exchange
      if (next === "/reset-password") {
        const forwardedHost = request.headers.get("x-forwarded-host");
        const isLocalEnv = process.env.NODE_ENV === "development";
        if (!isLocalEnv && forwardedHost) {
          return NextResponse.redirect(`https://${forwardedHost}/reset-password`);
        }
        return NextResponse.redirect(`${origin}/reset-password`);
      }

      // Determine the correct dashboard based on the user's role
      const role = data.user.app_metadata?.role as string | undefined;

      let redirectTo = next;
      if (role === "parent") {
        redirectTo = "/portal/parent";
      } else if (role === "admin" || role === "teacher") {
        redirectTo = "/portal";
      }

      const forwardedHost = request.headers.get("x-forwarded-host");
      const isLocalEnv = process.env.NODE_ENV === "development";

      if (isLocalEnv) {
        // In development, avoid double redirects behind a proxy
        return NextResponse.redirect(`${origin}${redirectTo}`);
      } else if (forwardedHost) {
        return NextResponse.redirect(
          `https://${forwardedHost}${redirectTo}`
        );
      } else {
        return NextResponse.redirect(`${origin}${redirectTo}`);
      }
    }
  }

  // If no code or exchange failed, redirect to login with an error hint
  return NextResponse.redirect(
    `${request.nextUrl.origin}/login?error=auth_callback_failed`
  );
}
