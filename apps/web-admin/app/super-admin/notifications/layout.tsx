import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Notifications",
  description: "Review platform alerts, pending payout approvals, and organization notifications.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
