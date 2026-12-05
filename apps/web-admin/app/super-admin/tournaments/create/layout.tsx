import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create Tournament",
  description: "Create a new golf tournament for any organization with auto-synced division tee boxes.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
