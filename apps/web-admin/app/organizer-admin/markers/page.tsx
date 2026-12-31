"use client";

import { MarkersAdminWorkspace } from "@/components/markers/MarkersAdminWorkspace";

export default function OrganizerAdminMarkersPage() {
  return <MarkersAdminWorkspace isSuperAdmin={false} />;
}
