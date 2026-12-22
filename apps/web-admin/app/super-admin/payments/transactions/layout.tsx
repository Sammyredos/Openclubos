import { Metadata } from "next";

export const metadata: Metadata = {
  title: "All Transactions",
  description: "Audit all tournament payment transactions across Openclub Golf.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
