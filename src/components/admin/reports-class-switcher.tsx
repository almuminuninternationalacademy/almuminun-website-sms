"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

export interface ReportClassOption {
  id: string;
  name: string;
  academic_section: string;
}

interface ReportsClassSwitcherProps {
  classes: ReportClassOption[];
  selectedClassId: string;
}

/**
 * Class switcher pills for `/portal/admin/reports` with instant `useTransition`
 * loading feedback (spinner on the clicked pill + compact loading bar) so
 * admins immediately see their click took effect while the server loads.
 */
export function ReportsClassSwitcher({
  classes,
  selectedClassId,
}: ReportsClassSwitcherProps) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const [pendingClassId, setPendingClassId] = React.useState<string | null>(null);

  const handleSelect = (classId: string) => {
    if (classId === selectedClassId && !isPending) return;
    setPendingClassId(classId);
    startTransition(() => {
      router.push(`?classId=${classId}`);
    });
  };

  const pendingClass = isPending
    ? classes.find((c) => c.id === pendingClassId) ?? null
    : null;

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {classes.map((cls) => {
          const isCurrent = cls.id === selectedClassId;
          const isLoadingThis = isPending && pendingClassId === cls.id;
          const isActiveVisual = isLoadingThis || (!isPending && isCurrent);

          return (
            <button
              key={cls.id}
              type="button"
              onClick={() => handleSelect(cls.id)}
              disabled={isPending}
              aria-busy={isLoadingThis}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-all border flex items-center gap-1.5 cursor-pointer disabled:cursor-wait ${
                isActiveVisual
                  ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                  : isPending
                    ? "bg-card text-muted-foreground/60 border-border/50 opacity-70"
                    : "bg-card hover:bg-muted text-muted-foreground border-border/70"
              }`}
            >
              {isLoadingThis && <Loader2 className="h-3 w-3 animate-spin shrink-0" />}
              <span>{cls.name}</span>
              <span className="text-[10px] uppercase opacity-75 font-normal">
                ({cls.academic_section})
              </span>
            </button>
          );
        })}
      </div>

      {pendingClass && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-lg border border-blue-500/30 bg-blue-50/80 dark:bg-blue-950/30 px-3 py-2 text-xs text-blue-800 dark:text-blue-200 flex items-center gap-2"
        >
          <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
          <span>
            Loading <strong>{pendingClass.name}</strong> report status, broadsheet &amp; remarks...
          </span>
        </div>
      )}
    </div>
  );
}
