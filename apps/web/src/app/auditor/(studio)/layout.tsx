import { AuditorShell } from "@/components/auditor/AuditorShell";

export default function AuditorStudioLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AuditorShell>{children}</AuditorShell>;
}
