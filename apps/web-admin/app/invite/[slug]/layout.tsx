import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Golf Member Invitation",
  description: "Accept your exclusive Openclub Golf invitation and register to play.",
};

export default function InviteSlugLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
