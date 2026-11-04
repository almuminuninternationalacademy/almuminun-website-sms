"use client";

import * as React from "react";
import {
  MapPin,
  ExternalLink,
  Copy,
  Check,
  Compass,
  Car,
  Clock,
  Phone,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export function CampusLocationCard() {
  const [copied, setCopied] = React.useState(false);

  const copyPlusCode = () => {
    navigator.clipboard.writeText("65M8+2R Kwamba, Suleja");
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg overflow-hidden">
      {/* Header Accent */}
      <div className="bg-gradient-to-r from-blue-900 via-blue-950 to-slate-900 text-white p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-500/20 text-sky-300 text-xs font-semibold">
              <Compass className="h-3.5 w-3.5" />
              Verified Geodata & Directions
            </span>
            <h3 className="text-xl sm:text-2xl font-black tracking-tight text-white">
              Visiting Our School
            </h3>
            <p className="text-xs sm:text-sm text-slate-300">
              Angwan Gwari New Site, Kwamba, Suleja, Niger State
            </p>
          </div>

          <a
            href="https://maps.app.goo.gl/C5fkoy8V7buoxUvL9"
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button
              size="sm"
              className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold gap-1.5 shadow-sm"
            >
              <span>Get Directions</span>
              <ExternalLink className="h-4 w-4" />
            </Button>
          </a>
        </div>
      </div>

      {/* Details Grid */}
      <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Postal & Nav Data */}
        <div className="space-y-3 bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200/60 dark:border-slate-800">
          <div className="flex items-center gap-2 text-blue-900 dark:text-blue-400 font-bold text-xs uppercase tracking-wide">
            <MapPin className="h-4 w-4 text-sky-500" />
            <span>Digital Coordinates</span>
          </div>

          <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-bold">
                Google Plus Code
              </span>
              <div className="flex items-center justify-between gap-2 mt-0.5">
                <code className="text-xs font-bold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 px-2 py-1 rounded border border-slate-200 dark:border-slate-700">
                  65M8+2R Kwamba
                </code>
                <button
                  onClick={copyPlusCode}
                  className="p-1 rounded text-slate-500 hover:text-blue-600 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                  title="Copy Plus Code"
                >
                  {copied ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-bold">
                NIPOST Dispatch District
              </span>
              <code className="text-xs font-bold text-slate-800 dark:text-slate-100">
                NI 23 A31 CC
              </code>
            </div>

            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-bold">
                Nigerian Postal Code
              </span>
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                910101 (Kwamba District)
              </span>
            </div>
          </div>
        </div>

        {/* Transit & Commute Info */}
        <div className="space-y-3 bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200/60 dark:border-slate-800">
          <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-400 font-bold text-xs uppercase tracking-wide">
            <Car className="h-4 w-4 text-emerald-500" />
            <span>Transit & Access Notes</span>
          </div>

          <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <p>
              <strong className="text-slate-800 dark:text-slate-200">From Suleja Town Center / Market:</strong> Take the Kwamba road toward Angwan Gwari New Site. Landmark points include local community junctions with direct signposting.
            </p>
            <p>
              <strong className="text-slate-800 dark:text-slate-200">From Abuja / Niger Corridor:</strong> Accessible via the Abuja-Suleja expressway turning into Kwamba corridor. Please note that official school bus transit services are not available yet; parents and guardians arrange private or community commute.
            </p>
          </div>
        </div>

        {/* Visiting Hours & Contact */}
        <div className="space-y-3 bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200/60 dark:border-slate-800">
          <div className="flex items-center gap-2 text-amber-800 dark:text-amber-400 font-bold text-xs uppercase tracking-wide">
            <Clock className="h-4 w-4 text-amber-500" />
            <span>Visiting & Inquiries</span>
          </div>

          <div className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-bold">
                Administrative Hours
              </span>
              <p className="font-semibold text-slate-800 dark:text-slate-100">
                Monday – Saturday: 8:00 AM – 4:00 PM
              </p>
              <p className="text-[11px] text-slate-500">
                Admissions screening conducted on scheduled weekdays.
              </p>
            </div>

            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-bold">
                School Front Desk Phones
              </span>
              <div className="flex flex-col gap-0.5 font-semibold text-blue-900 dark:text-blue-300">
                <a href="tel:+2347066650238" className="hover:underline flex items-center gap-1.5">
                  <Phone className="h-3 w-3 text-emerald-500" />
                  07066650238
                </a>
                <a href="tel:+2348162235304" className="hover:underline flex items-center gap-1.5">
                  <Phone className="h-3 w-3 text-emerald-500" />
                  08162235304 / 08036236906
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
