"use client";

import * as React from "react";
import {
  AUDITOR_PERMISSIONS,
  type AuditorPermissionKey,
} from "@trendinglines/shared-types";
import { Plus, ShieldCheck } from "lucide-react";
import { useAuth } from "@/components/shared/AuthProvider";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { apiClient } from "@/lib/api-client";
import {
  AUDITOR_ACCOUNTS,
  CATEGORIES,
  type AuditorAccountFixture,
} from "@/lib/mock-data";

export default function AdminAuditorsPage() {
  const { isAuthenticated } = useAuth();
  const [auditors, setAuditors] =
    React.useState<AuditorAccountFixture[]>(AUDITOR_ACCOUNTS);
  const [categories, setCategories] = React.useState<
    Array<{ id: string; name: string }>
  >(CATEGORIES.map((c) => ({ id: c.id, name: c.name })));
  const [showCreate, setShowCreate] = React.useState(false);
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [designation, setDesignation] = React.useState("Staff Correspondent");
  const [selectedCats, setSelectedCats] = React.useState<string[]>(["Technology"]);
  const [selectedPerms, setSelectedPerms] = React.useState<
    AuditorPermissionKey[]
  >(["article:create", "article:edit_own", "article:publish", "analytics:view_own"]);

  React.useEffect(() => {
    apiClient.categories
      .list()
      .then((cats) => {
        if (cats.length > 0) {
          setCategories(cats.map((c) => ({ id: c.id, name: c.name })));
        }
      })
      .catch(() => undefined);

    if (!isAuthenticated) return;
    apiClient.admin
      .listAuditors()
      .then((list) => {
        if (list.length > 0) {
          setAuditors(
            list.map((a) => ({
              id: a.id,
              name: a.name,
              email: a.email,
              designation: a.designation ?? "Editorial Auditor",
              status: a.status as AuditorAccountFixture["status"],
              assignedCategories: a.auditorCategoryAssignments.map(
                (c) => c.category.name,
              ),
              permissions: a.auditorPermissions.map((p) => p.permission),
              publishedCount: 0,
              lastLogin: a.lastLoginAt
                ? new Date(a.lastLoginAt).toLocaleString()
                : "Invite pending",
            })),
          );
        }
      })
      .catch(() => undefined);
  }, [isAuthenticated]);

  const toggleCat = (catName: string) => {
    setSelectedCats((prev) =>
      prev.includes(catName)
        ? prev.filter((c) => c !== catName)
        : [...prev, catName],
    );
  };

  const togglePerm = (perm: AuditorPermissionKey) => {
    setSelectedPerms((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm],
    );
  };

  const handleProvision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;

    const categoryIds = categories
      .filter((c) => selectedCats.includes(c.name))
      .map((c) => c.id);

    if (isAuthenticated && categoryIds.length > 0) {
      try {
        const res = await apiClient.admin.createAuditor({
          name: name.trim(),
          email: email.trim(),
          designation,
          categoryIds,
          permissions: selectedPerms,
        });
        setAuditors((prev) => [
          {
            id: res.auditor.id,
            name: res.auditor.name,
            email: res.auditor.email,
            designation,
            status: "PENDING_VERIFICATION",
            assignedCategories: selectedCats,
            permissions: selectedPerms,
            publishedCount: 0,
            lastLogin: "Invite sent (single-use)",
          },
          ...prev,
        ]);
        setName("");
        setEmail("");
        setShowCreate(false);
        return;
      } catch {
        // fallback below if API call fails in preview
      }
    }

    setAuditors((prev) => [
      {
        id: `aud-${Date.now()}`,
        name: name.trim(),
        email: email.trim(),
        designation,
        status: "PENDING_VERIFICATION",
        assignedCategories: selectedCats,
        permissions: selectedPerms,
        publishedCount: 0,
        lastLogin: "Invite sent (single-use)",
      },
      ...prev,
    ]);
    setName("");
    setEmail("");
    setShowCreate(false);
  };

  const toggleSuspend = (id: string) => {
    setAuditors((prev) =>
      prev.map((a) =>
        a.id === id
          ? { ...a, status: a.status === "SUSPENDED" ? "ACTIVE" : "SUSPENDED" }
          : a,
      ),
    );
    if (isAuthenticated && !id.startsWith("aud-")) {
      void apiClient.admin.suspendAuditor(id).catch(() => undefined);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-serif text-2xl font-semibold text-[var(--text-primary)]">
            Auditor Management &amp; Scoping
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Auditors cannot self-register. Provision accounts with category assignments, granular permissions, and single-use invitation links.
          </p>
        </div>
        <Button
          variant="crimson"
          iconLeft={<Plus />}
          onClick={() => setShowCreate((v) => !v)}
        >
          Provision Auditor
        </Button>
      </div>

      {showCreate && (
        <form
          onSubmit={handleProvision}
          className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-5"
        >
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[var(--brand-crimson)]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Invite New Scoped Auditor
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <input
              type="text"
              required
              placeholder="Full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-10 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm"
            />
            <input
              type="email"
              required
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-10 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm"
            />
            <input
              type="text"
              placeholder="Designation"
              value={designation}
              onChange={(e) => setDesignation(e.target.value)}
              className="h-10 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm"
            />
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Assigned Categories
              </p>
              <div className="flex flex-wrap gap-2">
                {categories.map((c) => {
                  const active = selectedCats.includes(c.name);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => toggleCat(c.name)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold border ${
                        active
                          ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                          : "border-[var(--border-subtle)] text-[var(--text-secondary)]"
                      }`}
                    >
                      {c.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Granular Permissions
              </p>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {AUDITOR_PERMISSIONS.map((perm) => (
                  <label
                    key={perm}
                    className="flex cursor-pointer items-center gap-2 text-xs font-mono text-[var(--text-secondary)]"
                  >
                    <input
                      type="checkbox"
                      checked={selectedPerms.includes(perm)}
                      onChange={() => togglePerm(perm)}
                    />
                    {perm}
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowCreate(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="crimson">
              Create &amp; Send Invite Link
            </Button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <table className="w-full min-w-[780px] text-left text-sm">
          <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-[11px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
            <tr>
              <th className="px-5 py-3.5">Auditor</th>
              <th className="px-4 py-3.5">Assigned Categories</th>
              <th className="px-4 py-3.5">Permissions</th>
              <th className="px-4 py-3.5">Status</th>
              <th className="px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {auditors.map((aud) => (
              <tr key={aud.id}>
                <td className="px-5 py-4">
                  <p className="font-bold text-[var(--text-primary)]">{aud.name}</p>
                  <p className="text-xs text-[var(--text-muted)]">{aud.email}</p>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    {aud.designation} · {aud.lastLogin}
                  </p>
                </td>
                <td className="px-4 py-4">
                  <div className="flex flex-wrap gap-1.5">
                    {aud.assignedCategories.map((c) => (
                      <Badge key={c} tone="navy">
                        {c}
                      </Badge>
                    ))}
                  </div>
                </td>
                <td className="px-4 py-4 font-mono text-xs text-[var(--text-secondary)]">
                  {aud.permissions.length} granted
                </td>
                <td className="px-4 py-4">
                  <Badge
                    tone={
                      aud.status === "ACTIVE"
                        ? "success"
                        : aud.status === "SUSPENDED"
                          ? "danger"
                          : "warning"
                    }
                  >
                    {aud.status}
                  </Badge>
                </td>
                <td className="px-5 py-4 text-right">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => toggleSuspend(aud.id)}
                  >
                    {aud.status === "SUSPENDED" ? "Reactivate" : "Suspend"}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
