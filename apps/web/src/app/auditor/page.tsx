import type { Metadata } from "next";
import { MeridianStaffPortal } from "@/components/portal/MeridianStaffPortal";

export const metadata: Metadata = {
  title: "Auditor & Admin Portal Gateway",
  description:
    "Unified staff portal linking to Auditor Login and Super Admin Login.",
};

export default function AuditorLandingPage() {
  return <MeridianStaffPortal defaultRole="auditor" />;
}
