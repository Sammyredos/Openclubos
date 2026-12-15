import { Metadata } from "next";

export const metadata: Metadata = {
  title: "System Architecture",
  description: "Interactive system architecture and service topology for OpenClubOS",
};

export default function ArchitectureLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}

