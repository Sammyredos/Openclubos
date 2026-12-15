import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Leaderboard",
  description: "Monitor live and completed tournament leaderboards across all organizations.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
