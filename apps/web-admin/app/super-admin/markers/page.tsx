"use client";

import { MarkersAdminWorkspace } from "@/components/markers/MarkersAdminWorkspace";

export default function SuperAdminMarkersPage() {
  return <MarkersAdminWorkspace isSuperAdmin={true} />;
}
