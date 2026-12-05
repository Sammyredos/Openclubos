import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Golf Courses",
  description: "Manage verified golf courses, tee boxes, course ratings, slopes, and hole configurations.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
