import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Payouts",
  description: "Request and track organizer purse withdrawals and bank disbursements.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
