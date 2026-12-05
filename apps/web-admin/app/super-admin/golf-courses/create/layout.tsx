import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create Golf Course",
  description: "Add a new golf course with specifications, amenities, division tee boxes, and hole details.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
