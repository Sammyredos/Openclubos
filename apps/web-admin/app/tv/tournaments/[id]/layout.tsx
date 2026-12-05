import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "TV Tournament Display",
  description: "Clubhouse TV broadcast view for live tournament standings, flights, and sponsors.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
