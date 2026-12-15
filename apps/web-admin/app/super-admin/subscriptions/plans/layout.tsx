import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Plans",
  description: "Configure OpenClubOS pricing plans and feature entitlements for clubs and players.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
