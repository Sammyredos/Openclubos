import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Analytics",
  description: "Platform-wide metrics across clubs, golfers, tournaments, and revenue growth.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
