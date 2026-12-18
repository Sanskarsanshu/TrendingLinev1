import type { Metadata } from "next";
import { GovtNoticeDetailClient } from "@/components/reader/GovtNoticeDetailClient";

export const metadata: Metadata = {
  title: "Government Recruitment & Exam Notice",
  description:
    "Verified Indian central and state recruitment details, important dates, admit cards, answer keys, and result links.",
};

export default function GovtNoticeDetailPage() {
  return <GovtNoticeDetailClient />;
}
