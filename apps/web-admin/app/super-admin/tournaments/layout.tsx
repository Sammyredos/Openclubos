import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Tournaments",
  description: "Oversee and manage all golf tournaments across every club on Openclub Golf.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
