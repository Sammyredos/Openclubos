import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "System Health & Module Monitor | Openclub Golf Super Admin",
  description:
    "Live diagnostics, latency metrics, and automated incident alerts across all Openclub Golf platform modules.",
};

export default function SuperAdminSystemHealthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
