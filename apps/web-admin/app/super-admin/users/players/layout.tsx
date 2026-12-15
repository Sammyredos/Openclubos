import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Players",
  description: "Browse and manage registered golfers, WHS handicaps, and home clubs.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
