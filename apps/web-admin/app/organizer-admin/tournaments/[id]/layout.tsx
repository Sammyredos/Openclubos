import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Details",
  description: "Manage tournament registrations, flights, tee times, live scoring, and leaderboard settings.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
