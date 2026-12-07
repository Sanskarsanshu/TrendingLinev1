import { AuditorShell } from "@/components/auditor/AuditorShell";
import { RoleAuthGuard } from "@/components/auth/RoleAuthGuard";

export default function AuditorStudioLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <RoleAuthGuard
      allowedRoles={["AUDITOR", "SUPER_ADMIN"]}
      loginPath="/auditor/login"
      portalLabel="Auditor Studio"
      requirePasswordChangePath="/auditor/profile"
    >
      <AuditorShell>{children}</AuditorShell>
    </RoleAuthGuard>
  );
}
