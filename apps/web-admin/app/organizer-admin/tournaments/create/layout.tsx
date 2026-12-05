import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create Tournament",
  description: "Set up a new golf tournament with course tee boxes, divisions, eligibility, and tee times.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
