import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Open in App",
  description: "Redirecting you to the Openclub Golf mobile application.",
};

export default function AppRedirectLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
