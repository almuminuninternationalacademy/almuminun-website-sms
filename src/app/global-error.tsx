"use client";

import * as React from "react";

/**
 * Root-level fallback rendered when an error escapes app/layout.tsx.
 * Intentionally self-contained with inline styles so it renders cleanly
 * even if global CSS or fonts fail to load.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error("Global application error:", error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
          background: "#f8fafc",
          color: "#0f172a",
          fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
          boxSizing: "border-box",
        }}
      >
        <div
          style={{
            width: "100%",
            maxWidth: "520px",
            background: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: "14px",
            overflow: "hidden",
            boxShadow: "0 4px 24px rgba(15, 23, 42, 0.06)",
            textAlign: "center",
          }}
        >
          <div
            style={{
              height: "6px",
              background: "linear-gradient(90deg, #1E3A8A 0%, #0284C7 55%, #D97706 100%)",
            }}
          />
          <div style={{ padding: "32px 28px" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand-logo.png"
              alt="Al-Mu'minun International Academy"
              style={{
                width: "56px",
                height: "56px",
                objectFit: "contain",
                borderRadius: "12px",
                background: "#eff6ff",
                padding: "6px",
                margin: "0 auto 14px auto",
                display: "block",
              }}
            />

            <div
              style={{
                display: "inline-block",
                padding: "4px 12px",
                borderRadius: "999px",
                background: "#fef3c7",
                border: "1px solid #fcd34d",
                color: "#92400e",
                fontSize: "11px",
                fontWeight: 700,
                letterSpacing: "0.06em",
                marginBottom: "14px",
              }}
            >
              TEMPORARILY UNAVAILABLE
            </div>

            <h1 style={{ fontSize: "24px", fontWeight: 800, margin: "0 0 6px 0" }}>
              This Page Couldn&apos;t Load
            </h1>
            <p
              dir="rtl"
              lang="ar"
              style={{
                fontSize: "16px",
                fontWeight: 600,
                color: "#1E3A8A",
                margin: "0 0 12px 0",
              }}
            >
              الصفحة غير متاحة حالياً
            </p>
            <p
              style={{
                fontSize: "14px",
                color: "#475569",
                lineHeight: 1.55,
                margin: "0 auto 20px auto",
                maxWidth: "380px",
              }}
            >
              Al-Mu&apos;minun SMS hit a temporary problem loading this page. Please
              reload to try again, or go back.
            </p>

            {error?.digest && (
              <p
                style={{
                  fontSize: "11px",
                  color: "#64748b",
                  fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                  margin: "0 0 18px 0",
                }}
              >
                Reference ID: {error.digest}
              </p>
            )}

            <div style={{ display: "flex", gap: "10px", justifyContent: "center", flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => reset()}
                style={{
                  background: "#1E3A8A",
                  color: "#ffffff",
                  border: "none",
                  borderRadius: "8px",
                  padding: "9px 18px",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Try Again
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                style={{
                  background: "#ffffff",
                  color: "#0f172a",
                  border: "1px solid #cbd5e1",
                  borderRadius: "8px",
                  padding: "9px 18px",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Reload
              </button>
              <button
                type="button"
                onClick={() => window.history.back()}
                style={{
                  background: "#ffffff",
                  color: "#0f172a",
                  border: "1px solid #cbd5e1",
                  borderRadius: "8px",
                  padding: "9px 18px",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Go Back
              </button>
            </div>

            <div
              style={{
                marginTop: "22px",
                paddingTop: "14px",
                borderTop: "1px solid #e2e8f0",
                fontSize: "12px",
                color: "#64748b",
              }}
            >
              Need help? Call Helpdesk:{" "}
              <a
                href="tel:08102301860"
                style={{ color: "#1E3A8A", fontWeight: 600, textDecoration: "none" }}
              >
                08102301860
              </a>
            </div>
          </div>
        </div>
      </body>
    </html>
  );
}
