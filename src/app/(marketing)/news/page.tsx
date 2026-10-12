import * as React from "react";
import type { Metadata } from "next";
import { NewsCard } from "@/components/marketing/news-card";
import { getPublishedPosts } from "@/lib/marketing/actions";
import { Newspaper, Bell } from "lucide-react";

export const revalidate = 3600; // ISR 1 hour

export const metadata: Metadata = {
  title: "School News, Milestones & Events",
  description:
    "Official news, announcements, Tahfeez graduations, and student achievements from Al-Mu’minun International Academy, Suleja.",
};

export default async function NewsPage() {
  const posts = await getPublishedPosts();

  return (
    <div className="space-y-12 sm:space-y-16 pb-20">
      {/* Header */}
      <section className="bg-gradient-to-b from-blue-950 via-slate-900 to-slate-950 text-white py-16 sm:py-24 px-4 sm:px-6 text-center">
        <div className="max-w-4xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-900/60 border border-blue-700/60 text-sky-200 text-xs font-semibold">
            <Newspaper className="h-3.5 w-3.5 text-amber-400" />
            <span>Institutional Journal & Updates</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white">
            News, Milestones & Announcements
          </h1>

          <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto leading-relaxed">
            Stay up to date with student celebrations, academic term dates, Tahfeez graduations, and community events at Al-Mu’minun International Academy.
          </p>
        </div>
      </section>

      {/* Posts Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        {posts.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {posts.map((post) => (
              <NewsCard key={post.id} post={post} />
            ))}
          </div>
        ) : (
          <div className="text-center py-20 p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 max-w-md mx-auto space-y-3">
            <Bell className="h-8 w-8 text-slate-400 mx-auto" />
            <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">
              No Articles Published Yet
            </h3>
            <p className="text-xs text-slate-500">
              Check back soon for new announcements and academic milestones.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
