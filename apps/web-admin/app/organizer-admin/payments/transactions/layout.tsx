import { Metadata } from "next";

export const metadata: Metadata = {
  title: "All Transactions",
  description: "Review detailed tournament entry fee and payment transaction history.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
