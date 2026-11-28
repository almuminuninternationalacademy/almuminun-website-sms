"use client";

import * as React from "react";
import Image from "next/image";
import { Expand, X, ChevronLeft, ChevronRight } from "lucide-react";

interface GalleryPhoto {
  src: string;
  alt: string;
  caption: string;
  width: number;
  height: number;
}

const GALLERY_PHOTOS: GalleryPhoto[] = [
  {
    src: "/images/school/gallery-assembly-front.webp",
    alt: "Students of Al-Mu'minun International Academy lined up during morning assembly in Kwamba, Suleja",
    caption: "Morning Assembly — Student Formation",
    width: 1600,
    height: 739,
  },
  {
    src: "/images/school/gallery-assembly-side.webp",
    alt: "Side view of disciplined students gathered at morning assembly on the Al-Mu'minun school grounds",
    caption: "Morning Assembly — Campus Courtyard",
    width: 1600,
    height: 891,
  },
  {
    src: "/images/school/gallery-assembly-staff.webp",
    alt: "Teaching staff and administrators addressing students at Al-Mu'minun International Academy assembly",
    caption: "Faculty & Morning Devotion",
    width: 1600,
    height: 902,
  },
  {
    src: "/images/school/gallery-recreation-court.webp",
    alt: "Outdoor recreation and table tennis court for student sports at Al-Mu'minun International Academy",
    caption: "Student Recreation & Table Tennis Court",
    width: 1600,
    height: 1204,
  },
];

export function CampusGallery() {
  const [activeIndex, setActiveIndex] = React.useState<number | null>(null);

  React.useEffect(() => {
    if (activeIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveIndex(null);
      } else if (e.key === "ArrowRight") {
        setActiveIndex((prev) =>
          prev === null ? 0 : (prev + 1) % GALLERY_PHOTOS.length
        );
      } else if (e.key === "ArrowLeft") {
        setActiveIndex((prev) =>
          prev === null
            ? 0
            : (prev - 1 + GALLERY_PHOTOS.length) % GALLERY_PHOTOS.length
        );
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex]);

  const activePhoto = activeIndex !== null ? GALLERY_PHOTOS[activeIndex] : null;

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {GALLERY_PHOTOS.map((photo, idx) => (
          <button
            key={photo.src}
            type="button"
            onClick={() => setActiveIndex(idx)}
            className="group relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 text-left shadow-xs hover:shadow-md transition-all focus:outline-hidden focus:ring-2 focus:ring-blue-600 cursor-pointer"
          >
            <div className="relative aspect-[4/3] w-full overflow-hidden">
              <Image
                src={photo.src}
                alt={photo.alt}
                fill
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                className="object-cover transition-transform duration-300 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/10 to-transparent opacity-80 group-hover:opacity-95 transition-opacity" />
              <span className="absolute top-3 right-3 inline-flex h-7 w-7 items-center justify-center rounded-full bg-slate-950/60 text-white opacity-0 group-hover:opacity-100 transition-opacity backdrop-blur-xs">
                <Expand className="h-3.5 w-3.5" />
              </span>
              <div className="absolute bottom-3 left-3 right-3">
                <p className="text-xs font-bold text-white leading-snug">
                  {photo.caption}
                </p>
              </div>
            </div>
          </button>
        ))}
      </div>

      {activePhoto && activeIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activePhoto.caption}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 backdrop-blur-xs p-4"
          onClick={() => setActiveIndex(null)}
        >
          <div
            className="relative max-w-5xl w-full space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between text-white">
              <p className="text-xs sm:text-sm font-bold">{activePhoto.caption}</p>
              <button
                type="button"
                onClick={() => setActiveIndex(null)}
                aria-label="Close gallery preview"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-slate-900">
              <Image
                src={activePhoto.src}
                alt={activePhoto.alt}
                width={activePhoto.width}
                height={activePhoto.height}
                sizes="100vw"
                className="w-full h-auto max-h-[78vh] object-contain mx-auto"
              />

              <button
                type="button"
                aria-label="Previous photo"
                onClick={() =>
                  setActiveIndex(
                    (activeIndex - 1 + GALLERY_PHOTOS.length) % GALLERY_PHOTOS.length
                  )
                }
                className="absolute left-3 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-full bg-slate-950/70 hover:bg-slate-950 text-white border border-white/15 cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>

              <button
                type="button"
                aria-label="Next photo"
                onClick={() =>
                  setActiveIndex((activeIndex + 1) % GALLERY_PHOTOS.length)
                }
                className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-full bg-slate-950/70 hover:bg-slate-950 text-white border border-white/15 cursor-pointer"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
