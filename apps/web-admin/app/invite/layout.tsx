import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Join Openclub Golf",
  description: "View and accept your Openclub Golf tournament or club invitation.",
};

export default function InviteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
