import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Edit",
  description: "Update organization details, club branding, and administrator settings.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
