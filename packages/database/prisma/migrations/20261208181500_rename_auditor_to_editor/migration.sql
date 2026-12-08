-- Rename UserRole enum value AUDITOR -> EDITOR
ALTER TYPE "UserRole" RENAME VALUE 'AUDITOR' TO 'EDITOR';

-- Rename auditor_category_assignments -> editor_category_assignments
ALTER TABLE "auditor_category_assignments" RENAME TO "editor_category_assignments";
ALTER TABLE "editor_category_assignments" RENAME COLUMN "auditor_id" TO "editor_id";
ALTER TABLE "editor_category_assignments" RENAME CONSTRAINT "auditor_category_assignments_pkey" TO "editor_category_assignments_pkey";
ALTER INDEX "auditor_category_assignments_auditor_id_category_id_key" RENAME TO "editor_category_assignments_editor_id_category_id_key";
ALTER TABLE "editor_category_assignments" RENAME CONSTRAINT "auditor_category_assignments_auditor_id_fkey" TO "editor_category_assignments_editor_id_fkey";
ALTER TABLE "editor_category_assignments" RENAME CONSTRAINT "auditor_category_assignments_category_id_fkey" TO "editor_category_assignments_category_id_fkey";

-- Rename auditor_permissions -> editor_permissions
ALTER TABLE "auditor_permissions" RENAME TO "editor_permissions";
ALTER TABLE "editor_permissions" RENAME COLUMN "auditor_id" TO "editor_id";
ALTER TABLE "editor_permissions" RENAME CONSTRAINT "auditor_permissions_pkey" TO "editor_permissions_pkey";
ALTER INDEX "auditor_permissions_auditor_id_permission_key" RENAME TO "editor_permissions_editor_id_permission_key";
ALTER TABLE "editor_permissions" RENAME CONSTRAINT "auditor_permissions_auditor_id_fkey" TO "editor_permissions_editor_id_fkey";
