import type { Metadata } from "next";
import { MeridianStaffPortal } from "@/components/portal/MeridianStaffPortal";

export const metadata: Metadata = {
  title: "Auditor & Admin Onboarding",
  description:
    "Unified staff onboarding portal with Auditor Sign Up and Admin Sign Up.",
};

export default function AuditorLandingPage() {
  return <MeridianStaffPortal defaultRole="auditor" />;
}
