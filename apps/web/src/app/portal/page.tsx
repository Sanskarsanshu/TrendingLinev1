import type { Metadata } from "next";
import { MeridianStaffPortal } from "@/components/portal/MeridianStaffPortal";

export const metadata: Metadata = {
  title: "Editorial & Governance Portal",
  description:
    "Unified gateway to TrendingLines Super Admin Login and Auditor Studio Login.",
};

export default function StaffPortalPage() {
  return <MeridianStaffPortal defaultRole="auditor" />;
}
