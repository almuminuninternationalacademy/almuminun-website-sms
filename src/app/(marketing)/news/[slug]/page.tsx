import * as React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublishedPosts, getPostBySlug } from "@/lib/marketing/actions";
import { getBreadcrumbJsonLd } from "@/lib/marketing/seo";
import { Calendar, ArrowLeft, Tag } from "lucide-react";
import { format } from "date-fns";

export const revalidate = 3600; // ISR 1 hour

interface PostPageProps {
  params: Promise<{
    slug: string;
  }>;
}

export async function generateStaticParams() {
  const posts = await getPublishedPosts();
  return posts.map((post) => ({
    slug: post.slug,
  }));
}

export async function generateMetadata({
  params,
}: PostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPostBySlug(slug);

  if (!post) {
    return {
      title: "Article Not Found",
    };
  }

  return {
    title: post.title,
    description: post.summary,
    openGraph: {
      title: post.title,
      description: post.summary,
      type: "article",
      publishedTime: post.published_at,
    },
  };
}

export default async function SinglePostPage({ params }: PostPageProps) {
  const { slug } = await params;
  const post = await getPostBySlug(slug);

  if (!post) {
    notFound();
  }

  const breadcrumbJsonLd = getBreadcrumbJsonLd([
    { name: "Home", url: "/" },
    { name: "News", url: "/news" },
    { name: post.title, url: `/news/${post.slug}` },
  ]);

  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: post.title,
    description: post.summary,
    datePublished: post.published_at,
    author: {
      "@type": "Organization",
      name: "Al-Mu’minun International Academy",
    },
    publisher: {
      "@type": "EducationalOrganization",
      name: "Al-Mu’minun International Academy",
      logo: {
        "@type": "ImageObject",
        url: "https://almuminun.sch.ng/brand-logo.png",
      },
    },
  };

  const formattedDate = post.published_at
    ? format(new Date(post.published_at), "MMMM d, yyyy")
    : "Recent";

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 sm:py-20 space-y-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }}
      />

      {/* Back button */}
      <div>
        <Link
          href="/news"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-blue-900 dark:hover:text-sky-400 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to All News & Events</span>
        </Link>
      </div>

      {/* Article Header */}
      <header className="space-y-4 border-b border-slate-200 dark:border-slate-800 pb-8">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-blue-50 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
            <Tag className="h-3 w-3" />
            {post.category}
          </span>
          <span className="text-xs text-slate-500 flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5" />
            {formattedDate}
          </span>
        </div>

        <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black text-slate-900 dark:text-white leading-[1.2] tracking-tight">
          {post.title}
        </h1>

        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 font-medium leading-relaxed">
          {post.summary}
        </p>

        <div className="pt-2 flex items-center justify-between text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-full bg-blue-900 text-white flex items-center justify-center font-bold text-[10px]">
              AM
            </div>
            <span>Al-Mu’minun Academic Editorial</span>
          </div>
        </div>
      </header>

      {/* Article Content */}
      <article className="prose prose-slate dark:prose-invert max-w-none text-sm sm:text-base leading-relaxed space-y-6">
        {post.content.split("\n\n").map((paragraph, index) => (
          <p key={index} className="text-slate-700 dark:text-slate-300">
            {paragraph}
          </p>
        ))}
      </article>

      {/* Share / Back Footer */}
      <div className="pt-8 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
        <Link
          href="/news"
          className="inline-flex items-center gap-2 text-xs font-bold text-blue-900 dark:text-sky-400"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Explore More Articles</span>
        </Link>

        <Link
          href="/admissions"
          className="inline-flex items-center gap-2 text-xs font-bold px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors"
        >
          <span>Apply for 2026/2027 Admissions</span>
        </Link>
      </div>
    </div>
  );
}
