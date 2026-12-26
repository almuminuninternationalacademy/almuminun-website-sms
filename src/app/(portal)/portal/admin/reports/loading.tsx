import { Card } from "@/components/ui/card";

export default function AdminReportsLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-2">
          <div className="h-7 w-72 rounded-md bg-muted" />
          <div className="h-3.5 w-96 max-w-full rounded bg-muted" />
        </div>
        <div className="h-7 w-48 rounded-lg bg-muted" />
      </div>

      <div className="flex items-center gap-1.5 overflow-hidden">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-8 w-24 rounded-lg bg-muted shrink-0" />
        ))}
      </div>

      <Card className="border-border/70 p-5 space-y-4">
        <div className="h-5 w-64 rounded bg-muted" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="h-20 rounded-lg bg-muted" />
          <div className="h-20 rounded-lg bg-muted" />
          <div className="h-10 rounded-lg bg-muted self-center" />
        </div>
      </Card>

      <Card className="border-border/70 p-5 space-y-3">
        <div className="h-5 w-52 rounded bg-muted" />
        <div className="h-44 rounded-lg bg-muted" />
      </Card>
    </div>
  );
}
