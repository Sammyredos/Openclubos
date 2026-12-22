import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pro Coaching & Bookings | Super Admin — Openclub Golf",
  description: "Manage verified club professionals, paid coaching bookings, and platform commission settings.",
};

export default function SuperAdminCoachingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
