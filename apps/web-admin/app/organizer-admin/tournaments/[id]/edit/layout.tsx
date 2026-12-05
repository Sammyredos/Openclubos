import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Edit",
  description: "Update tournament schedule, divisions, assigned tee boxes, eligibility, and publication settings.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
