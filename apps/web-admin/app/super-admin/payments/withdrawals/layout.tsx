import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Organizer Payouts",
  description: "Review, approve, and process organizer withdrawal and purse payout requests.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
