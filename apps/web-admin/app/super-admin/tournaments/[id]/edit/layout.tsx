import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Edit",
  description: "Modify tournament configuration, divisions, tee boxes, and publication settings.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
