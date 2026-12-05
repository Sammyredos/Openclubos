import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Forgot Password",
  description: "Reset your OpenClubOS account password via email verification.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
