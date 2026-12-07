-- Enforces the invariant that at most one non-deleted SUPER_ADMIN exists.
-- Apply right after initial Prisma schema migration in PostgreSQL.

CREATE UNIQUE INDEX IF NOT EXISTS "users_single_active_super_admin_idx"
ON "users" ("role")
WHERE "role" = 'SUPER_ADMIN' AND "deleted_at" IS NULL;
