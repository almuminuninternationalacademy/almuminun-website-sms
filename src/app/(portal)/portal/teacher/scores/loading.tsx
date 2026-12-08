import { Card, CardContent, CardHeader } from "@/components/ui/card";

export default function TeacherScoresLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* Page Header Skeleton */}
      <div className="space-y-2">
        <div className="h-7 w-56 rounded-md bg-muted" />
        <div className="h-3.5 w-80 max-w-full rounded-md bg-muted/70" />
      </div>

      {/* Subject Switcher Pills Skeleton */}
      <div className="flex items-center gap-2 overflow-hidden pb-1">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="h-8 w-36 shrink-0 rounded-lg bg-muted border border-border/50"
          />
        ))}
      </div>

      {/* Scoresheet Card Skeleton */}
      <Card className="border-border/70 shadow-xs">
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-2">
              <div className="h-5 w-64 rounded-md bg-muted" />
              <div className="h-3.5 w-80 max-w-full rounded-md bg-muted/70" />
            </div>
            <div className="flex items-center gap-2">
              <div className="h-8 w-24 rounded-md bg-muted" />
              <div className="h-8 w-28 rounded-md bg-muted" />
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="rounded-lg border border-border/70 overflow-hidden">
            <div className="h-9 bg-muted/40 border-b border-border/70" />
            <div className="divide-y divide-border/50">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 px-3 py-2.5">
                  <div className="h-4 w-6 rounded bg-muted/70" />
                  <div className="h-4 w-28 rounded bg-muted" />
                  <div className="h-4 flex-1 max-w-[200px] rounded bg-muted" />
                  <div className="h-7 w-16 rounded bg-muted/60 ml-auto" />
                  <div className="h-7 w-16 rounded bg-muted/60" />
                  <div className="h-7 w-16 rounded bg-muted/60" />
                  <div className="h-4 w-12 rounded bg-muted/70" />
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
