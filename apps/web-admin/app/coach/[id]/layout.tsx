import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Book a Verified Golf Coach | OpenClubOS",
  description:
    "View verified club pro profiles, browse golf coaching services, check live lesson availability, and book sessions online with OpenClubOS.",
};

export default function PublicCoachLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
