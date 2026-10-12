import * as React from "react";
import Link from "next/link";
import { Calendar, User, ArrowRight, Tag } from "lucide-react";
import { format } from "date-fns";

export interface PostItem {
  id: string;
  title: string;
  slug: string;
  summary?: string;
  excerpt?: string;
  category: string;
  published_at: string;
  author_name?: string;
  cover_image?: string | null;
  cover_image_url?: string | null;
}

interface NewsCardProps {
  post: PostItem;
}

export function NewsCard({ post }: NewsCardProps) {
  const formattedDate = post.published_at
    ? format(new Date(post.published_at), "MMMM d, yyyy")
    : "Recent";

  return (
    <article className="group flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs hover:shadow-md transition-all duration-200 hover:-translate-y-0.5">
      {/* Category Badge Header */}
      <div className="p-6 pb-4 flex-1 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
              <Tag className="h-3 w-3" />
              {post.category}
            </span>

            <span className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 font-medium">
              <Calendar className="h-3 w-3" />
              {formattedDate}
            </span>
          </div>

          <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-sky-400 transition-colors line-clamp-2 leading-snug">
            <Link href={`/news/${post.slug}`}>
              {post.title}
            </Link>
          </h3>

          <p className="mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300 line-clamp-3 leading-relaxed">
            {post.summary || post.excerpt}
          </p>
        </div>

        {/* Footer Meta */}
        <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
          <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1 font-medium">
            <User className="h-3 w-3 text-slate-400" />
            {post.author_name || "Academic Media"}
          </span>

          <Link
            href={`/news/${post.slug}`}
            className="inline-flex items-center gap-1 font-bold text-blue-900 dark:text-sky-400 group-hover:translate-x-1 transition-transform"
          >
            <span>Read More</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
