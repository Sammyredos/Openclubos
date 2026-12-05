import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Details",
  description: "Inspect golf course specifications, division tee boxes, hole stroke indexes, and hosted tournaments.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
