import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Central operations console for OpenClubOS platform health, live tournaments, and payouts.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
