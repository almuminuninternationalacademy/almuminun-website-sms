"use client";

import * as React from "react";
import { ErrorStateView } from "@/components/shared/error-state-view";

export default function MarketingError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error("Marketing route error:", error);
  }, [error]);

  return <ErrorStateView variant="marketing" error={error} reset={reset} />;
}
