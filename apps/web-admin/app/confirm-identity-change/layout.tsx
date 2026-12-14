import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Confirm Profile Identity Change | OpenClubOS",
  description:
    "Confirm or reject your requested Date of Birth or Gender update on OpenClubOS.",
};

export default function ConfirmIdentityChangeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
