import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Edit",
  description: "Update golfer profile, WHS handicap index, home club, and account status.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
