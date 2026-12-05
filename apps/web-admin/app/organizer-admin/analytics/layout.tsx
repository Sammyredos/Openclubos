import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Analytics",
  description: "View club tournament performance, player participation trends, and revenue analytics.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
