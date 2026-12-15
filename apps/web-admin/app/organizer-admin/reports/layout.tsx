import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Reports",
  description: "Review player reports, score attestation disputes, and tournament moderation logs.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
