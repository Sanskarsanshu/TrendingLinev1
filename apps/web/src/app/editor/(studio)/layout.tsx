import { EditorShell } from "@/components/editor/EditorShell";
import { RoleAuthGuard } from "@/components/auth/RoleAuthGuard";

export default function EditorStudioLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <RoleAuthGuard
      allowedRoles={["EDITOR", "SUPER_ADMIN"]}
      loginPath="/editor/login"
      portalLabel="Editor Studio"
      requirePasswordChangePath="/editor/profile"
    >
      <EditorShell>{children}</EditorShell>
    </RoleAuthGuard>
  );
}
