import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Spotlight Ads | OpenClubOS Admin",
  description:
    "Create, schedule, and track featured tournament and sponsor spotlight ads displayed on the mobile Home screen.",
};

export default function SpotlightAdsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
