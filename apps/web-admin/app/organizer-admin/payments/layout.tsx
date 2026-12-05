import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Payments & Wallet",
  description: "Manage tournament entry fee collections, escrow purse balances, and organizer payouts.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
