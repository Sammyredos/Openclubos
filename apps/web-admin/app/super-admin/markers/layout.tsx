import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Tournament Markers | Super Admin — OpenClubOS",
  description:
    "Assign official flight markers, generate and print Marker QR cards, monitor live hole scoring, and manage club marker rosters.",
};

export default function SuperAdminMarkersLayout({ children }: { children: React.ReactNode }) {
  return children;
}
