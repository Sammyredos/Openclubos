import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Club Players | Openclub Golf Organizer",
  description:
    "View and manage Golf Club members categorized by Pro, Amateur, and All with handicap and membership controls.",
};

export default function OrganizerClubPlayersLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
