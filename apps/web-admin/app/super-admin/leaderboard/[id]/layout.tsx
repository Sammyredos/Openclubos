import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Tournament Leaderboard",
  description: "Live hole-by-hole standings, WHS net scores, and division leaderboards.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
