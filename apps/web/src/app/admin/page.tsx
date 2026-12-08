import type { Metadata } from "next";
import { MeridianStaffPortal } from "@/components/portal/MeridianStaffPortal";

export const metadata: Metadata = {
  title: "Admin & Editor Portal Gateway",
  description:
    "Unified staff portal linking to Super Admin Login and Editor Login.",
};

export default function AdminLandingPage() {
  return <MeridianStaffPortal defaultRole="admin" />;
}
