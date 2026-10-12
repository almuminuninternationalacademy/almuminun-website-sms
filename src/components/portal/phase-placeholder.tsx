import * as React from "react";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Clock } from "lucide-react";

interface PhasePlaceholderProps {
  title: string;
  phase: string;
  description: string;
  backHref: string;
  backLabel: string;
}

export function PhasePlaceholder({
  title,
  phase,
  description,
  backHref,
  backLabel,
}: PhasePlaceholderProps) {
  return (
    <div className="max-w-3xl mx-auto py-8 space-y-6">
      <Link
        href={backHref}
        className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back to {backLabel}</span>
      </Link>

      <Card className="border-dashed border-2 border-border/80">
        <CardHeader className="text-center py-12 space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-500/10 text-blue-600">
            <Clock className="h-6 w-6" />
          </div>
          <div className="flex items-center justify-center gap-2">
            <CardTitle className="text-xl font-bold">{title}</CardTitle>
            <Badge variant="secondary" className="text-xs font-semibold">
              {phase}
            </Badge>
          </div>
          <CardDescription className="max-w-md mx-auto text-xs leading-relaxed">
            {description}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex justify-center pb-12">
          <Link
            href={backHref}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Return to Dashboard
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
