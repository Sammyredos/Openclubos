import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Join OpenclubOS",
  description: "View and accept your OpenClubOS tournament or club invitation.",
};

export default function InviteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
