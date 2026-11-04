"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

function getSafeDestination(next: string | null) {
  return next?.startsWith("/") && !next.startsWith("//")
    ? next
    : "/portal/parent";
}

export default function AuthCallbackPage() {
  const [message, setMessage] = useState("Completing your secure sign-in…");

  useEffect(() => {
    const supabase = createClient();
    const searchParams = new URLSearchParams(window.location.search);
    const destination = getSafeDestination(searchParams.get("next"));
    const code = searchParams.get("code");

    const finishSignIn = async () => {
      const { data, error } = code
        ? await supabase.auth.exchangeCodeForSession(code)
        : await supabase.auth.getSession();

      if (error) {
        setMessage("We could not complete this sign-in link. Please request a new one.");
        return;
      }

      if (data.session) {
        window.location.replace(destination);
      }
    };

    void finishSignIn();

    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN") {
        window.location.replace(destination);
      }
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  return (
    <main className="min-h-screen grid place-items-center bg-slate-950 px-6 text-center text-slate-100">
      <div className="space-y-4">
        <h1 className="text-xl font-bold">Parent Portal</h1>
        <p className="text-sm text-slate-300">{message}</p>
        {message.startsWith("We could") && (
          <Link className="text-sm font-medium text-sky-300 underline" href="/login/parent">
            Return to parent sign-in
          </Link>
        )}
      </div>
    </main>
  );
}
