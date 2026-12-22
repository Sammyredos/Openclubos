import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Signup Organisation",
  description: "Create your golf club or tournament organizer account on Openclub Golf.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
