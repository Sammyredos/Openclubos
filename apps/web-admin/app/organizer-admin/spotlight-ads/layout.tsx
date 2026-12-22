import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Spotlight Ads",
  description: "Sponsor your upcoming club tournaments on the Openclub Golf mobile app Spotlight carousel.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
