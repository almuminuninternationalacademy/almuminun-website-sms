import type { Metadata } from "next";
import { NotFoundView } from "@/components/shared/not-found-view";

export const metadata: Metadata = {
  title: "404 — Page Not Found | Al-Mu'minun Portal",
  description: "The requested portal page or record could not be found.",
};

export default function PortalNotFound() {
  return <NotFoundView variant="portal" />;
}
