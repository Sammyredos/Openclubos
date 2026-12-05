import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Organizers",
  description: "Manage organization subscription tiers, billing status, and platform entitlements.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
