import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Open in App",
  description: "Redirecting you to the OpenClubOS mobile application.",
};

export default function AppRedirectLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
