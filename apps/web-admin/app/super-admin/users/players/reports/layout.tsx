import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Player Reports",
  description: "Review player moderation reports and score attestation disputes.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
