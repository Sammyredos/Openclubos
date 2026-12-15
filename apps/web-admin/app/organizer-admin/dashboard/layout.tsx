import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Monitor live tournaments, registrations, purse balances, and recent club activity.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
