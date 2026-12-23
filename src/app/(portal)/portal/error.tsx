"use client";

import * as React from "react";
import { ErrorStateView } from "@/components/shared/error-state-view";

export default function PortalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error("Portal route error:", error);
  }, [error]);

  return <ErrorStateView variant="portal" error={error} reset={reset} />;
}
