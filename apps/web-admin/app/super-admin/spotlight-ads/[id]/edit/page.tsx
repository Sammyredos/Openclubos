import type { Metadata } from "next";
import { SpotlightAdWizard } from "@/components/spotlight-ads/SpotlightAdWizard";

export const metadata: Metadata = {
  title: "Edit Spotlight Ad | Openclub Golf Admin",
  description:
    "Update copy, schedule, targeting, or destination for an existing Home Spotlight Ad.",
};

export default async function EditSpotlightAdPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <SpotlightAdWizard adId={id} redirectPath="/super-admin/spotlight-ads" />;
}
