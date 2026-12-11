"use client";

import { CoachingAdminWorkspace } from "@/components/coaching/CoachingAdminWorkspace";

export default function SuperAdminCoachingPage() {
  return <CoachingAdminWorkspace isSuperAdmin={true} />;
}
