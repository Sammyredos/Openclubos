import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Organizers",
  description: "Manage golf club organizations, club administrators, and verification status.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
