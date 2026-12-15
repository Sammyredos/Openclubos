import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Users",
  description: "View and manage registered golfers and club members in your organization.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
