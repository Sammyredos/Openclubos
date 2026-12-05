import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Users Directory",
  description: "Manage platform administrators, club organizers, and registered golfers.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
