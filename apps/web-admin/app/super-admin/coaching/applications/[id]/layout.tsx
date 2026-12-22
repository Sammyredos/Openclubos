import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pro Coaching Application Review · Openclub Golf Super Admin",
  description:
    "Inspect applicant credentials, Means of Identification, and Golf Professional Certificate to approve or decline Verified Club Pro status.",
};

export default function SuperAdminCoachingApplicationLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
