import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create Organizer",
  description: "Add a new administrator, organizer, or golfer account to OpenClubOS.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
