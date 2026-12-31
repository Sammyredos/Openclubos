import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Tournament Markers | Club Admin — OpenClubOS",
  description:
    "Assign official flight markers, generate and print Starter's Tent QR cards, monitor live hole scoring, and manage your club marker directory.",
};

export default function OrganizerAdminMarkersLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
