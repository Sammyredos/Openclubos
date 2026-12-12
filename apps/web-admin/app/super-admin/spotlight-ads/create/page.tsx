import type { Metadata } from "next";
import { SpotlightAdWizard } from "@/components/spotlight-ads/SpotlightAdWizard";

export const metadata: Metadata = {
  title: "Create Spotlight Ad | OpenClubOS Admin",
  description:
    "Create and schedule a featured tournament or sponsor Spotlight Ad for the mobile Home screen.",
};

export default function CreateSpotlightAdPage() {
  return <SpotlightAdWizard redirectPath="/super-admin/spotlight-ads" />;
}
