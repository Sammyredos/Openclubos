import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Live Leaderboard",
  description: "Real-time hole-by-hole tournament standings, gross and net scores, and division rankings.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
