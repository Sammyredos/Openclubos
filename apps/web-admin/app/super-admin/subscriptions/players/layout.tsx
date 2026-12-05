import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Players",
  description: "Manage golfer subscription memberships and billing statuses across the platform.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
