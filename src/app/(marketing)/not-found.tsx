import type { Metadata } from "next";
import { NotFoundView } from "@/components/shared/not-found-view";

export const metadata: Metadata = {
  title: "404 — Page Not Found",
  description: "The requested page could not be found on Al-Mu'minun International Academy.",
};

export default function MarketingNotFound() {
  return <NotFoundView variant="marketing" />;
}
