import * as React from "react";
import type { Metadata } from "next";
import { MarketingNavbar } from "@/components/marketing/marketing-navbar";
import { MarketingFooter } from "@/components/marketing/marketing-footer";
import { getSchoolJsonLd } from "@/lib/marketing/seo";

export const metadata: Metadata = {
  metadataBase: new URL("https://almuminun.sch.ng"),
  title: {
    default: "Al-Mu’minun International Academy — Suleja, Niger State",
    template: "%s | Al-Mu’minun International Academy",
  },
  description:
    "Premier Islamic and Western dual-curriculum academy in Suleja, Niger State. Nursery, Primary, JSS, and SSS integrated with Tahfeez al-Qur’an and STEM education.",
  keywords: [
    "Al-Mu'minun International Academy",
    "Al-Muminun School Suleja",
    "Islamic school in Suleja",
    "Schools in Kwamba Suleja",
    "Tahfeez school Niger State",
    "Dual curriculum Islamic school Nigeria",
    "Best secondary school in Suleja",
    "Alhaji Yusuf Abdussalam Jabratah",
  ],
  authors: [{ name: "Al-Mu’minun International Academy" }],
  creator: "Al-Mu’minun International Academy",
  openGraph: {
    type: "website",
    locale: "en_NG",
    url: "https://almuminun.sch.ng",
    siteName: "Al-Mu’minun International Academy",
    title: "Al-Mu’minun International Academy — Excellence in Faith & Learning",
    description:
      "Integrated Islamic and Western curriculum in Suleja, Niger State. Nursery, Primary, JSS, SSS, and Tahfeez.",
    images: [
      {
        url: "/brand-logo.png",
        width: 512,
        height: 512,
        alt: "Al-Mu’minun International Academy Crest",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Al-Mu’minun International Academy",
    description:
      "Integrated Islamic and Western curriculum in Suleja, Niger State.",
    images: ["/brand-logo.png"],
  },
  alternates: {
    canonical: "https://almuminun.sch.ng",
  },
};

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const schoolJsonLd = getSchoolJsonLd();

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 selection:bg-amber-400 selection:text-slate-950">
      {/* Schema.org School & EducationalOrganization JSON-LD */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schoolJsonLd) }}
      />

      <MarketingNavbar />
      <main className="flex-1">{children}</main>
      <MarketingFooter />
    </div>
  );
}
