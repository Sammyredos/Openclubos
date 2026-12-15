import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Edit",
  description: "Update user profile details, roles, handicap, and account status.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
