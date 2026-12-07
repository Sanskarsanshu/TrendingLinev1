import type { Metadata } from "next";
import { MeridianStaffPortal } from "@/components/portal/MeridianStaffPortal";

export const metadata: Metadata = {
  title: "Editorial & Governance Portal",
  description:
    "Unified onboarding portal for TrendingLines Auditors and Super Administrators.",
};

export default function StaffPortalPage() {
  return <MeridianStaffPortal defaultRole="auditor" />;
}
