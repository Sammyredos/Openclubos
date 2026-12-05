
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Edit",
  description: "Update golf course logo, specifications, amenities, division tee boxes, and hole details.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
