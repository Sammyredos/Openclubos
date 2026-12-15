import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Details",
  description: "Administer tournament entrants, flights, tee times, cut rules, and live scoring.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
