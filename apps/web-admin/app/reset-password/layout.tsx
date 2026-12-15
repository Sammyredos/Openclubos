import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Reset Password",
  description: "Create a new secure password for your OpenClubOS account.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
