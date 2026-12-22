import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Tournament Entry",
  description: "Register and submit your entry for this Openclub Golf golf tournament.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
