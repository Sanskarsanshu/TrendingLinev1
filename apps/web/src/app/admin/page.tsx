import type { Metadata } from "next";
import { MeridianStaffPortal } from "@/components/portal/MeridianStaffPortal";

export const metadata: Metadata = {
  title: "Admin & Auditor Onboarding",
  description:
    "Unified staff onboarding portal with Admin Sign Up and Auditor Sign Up.",
};

export default function AdminLandingPage() {
  return <MeridianStaffPortal defaultRole="admin" />;
}
