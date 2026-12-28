import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pro Payouts",
  description: "Review, verify, and disburse verified Club Pro coaching payout requests.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
