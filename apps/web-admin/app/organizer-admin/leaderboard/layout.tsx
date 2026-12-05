import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Leaderboard",
  description: "Browse live and completed tournament leaderboards for your organization.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
