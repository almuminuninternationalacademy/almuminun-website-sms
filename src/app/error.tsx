"use client";

import * as React from "react";
import { ErrorStateView } from "@/components/shared/error-state-view";

export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error("Root route error:", error);
  }, [error]);

  return <ErrorStateView variant="root" error={error} reset={reset} />;
}
