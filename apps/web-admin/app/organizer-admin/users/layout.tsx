import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Administrators",
  description: "Manage club administrators and tournament managers in your organization.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
