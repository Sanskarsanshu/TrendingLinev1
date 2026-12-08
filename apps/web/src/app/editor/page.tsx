import type { Metadata } from "next";
import { MeridianStaffPortal } from "@/components/portal/MeridianStaffPortal";

export const metadata: Metadata = {
  title: "Editor & Admin Portal Gateway",
  description:
    "Unified staff portal linking to Editor Login and Super Admin Login.",
};

export default function EditorLandingPage() {
  return <MeridianStaffPortal defaultRole="editor" />;
}
