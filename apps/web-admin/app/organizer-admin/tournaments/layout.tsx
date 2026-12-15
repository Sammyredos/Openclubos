import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Tournaments",
  description: "Create, configure, and manage golf tournaments, flights, and scoring for your club.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
