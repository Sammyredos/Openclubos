import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Login",
  description: "Sign in to the Openclub Golf administration portal to manage tournaments, clubs, and live leaderboards.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
