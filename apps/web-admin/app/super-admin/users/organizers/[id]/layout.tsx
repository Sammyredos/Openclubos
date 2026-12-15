import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Details",
  description: "View organization profile, hosted tournaments, payouts, and club members.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
