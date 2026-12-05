import { Metadata } from "next";

export const metadata: Metadata = {
  title: "All Transactions",
  description: "Audit all tournament payment transactions across OpenClubOS.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
