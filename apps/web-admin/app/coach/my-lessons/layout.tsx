import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "My Lessons | OpenClub Golf",
  description:
    "Manage your upcoming and completed golf coaching bookings, reschedule or cancel sessions, download PDF/PNG receipts, read coach notes, rate your coach, and redeem lesson packs.",
};

export default function WebMyLessonsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
