import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Notifications",
  description: "Stay up to date with tournament registrations, payouts, and system alerts.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
