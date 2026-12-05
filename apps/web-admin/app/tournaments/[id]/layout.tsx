import { Metadata } from "next";

export const metadata: Metadata = {
  title: {
    absolute: "Tournament Details | Openclub",
  },
  description: "View official tournament details, schedule, venue, divisions, and registration information.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
