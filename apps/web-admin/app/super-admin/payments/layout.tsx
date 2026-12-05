import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Payments & Payouts",
  description: "Oversee platform payment volume, tournament escrow balances, and organizer payouts.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
