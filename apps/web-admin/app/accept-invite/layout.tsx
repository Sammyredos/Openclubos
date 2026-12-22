import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Accept Invite",
  description: "Accept your Openclub Golf organization or tournament invitation and set up your account.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
