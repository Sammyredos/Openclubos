import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Tournaments",
  description: "Oversee and manage all golf tournaments across every club on OpenClubOS.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
