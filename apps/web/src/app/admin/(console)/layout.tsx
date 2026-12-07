import { AdminShell } from "@/components/admin/AdminShell";
import { RoleAuthGuard } from "@/components/auth/RoleAuthGuard";

export default function AdminConsoleLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <RoleAuthGuard
      allowedRoles={["SUPER_ADMIN"]}
      loginPath="/admin/login"
      portalLabel="Super Admin Console"
    >
      <AdminShell>{children}</AdminShell>
    </RoleAuthGuard>
  );
}
