import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "TV Live Leaderboard",
  description: "Full-screen broadcast leaderboard display with real-time hole-by-hole golf scores.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
