"use client";

import * as React from "react";
import { useAuth } from "@/components/shared/AuthProvider";
import {
  CorbelPalettePicker,
  CorbelSegmented,
  CorbelSwitch,
  type CorbelTheme,
} from "@/components/ui/corbel-sales-dashboard";
import { useAuditorStudio } from "@/components/auditor/AuditorStudioContext";

export default function AuditorSettingsPage() {
  const { permissions, assignedCategories } = useAuth();
  const { theme, setThemeTo, palette, setPalette, scopeLabel, toast } =
    useAuditorStudio();

  const [notifyPrefs, setNotifyPrefs] = React.useState({
    comments: true,
    publishOutbox: true,
    weeklyDigest: true,
  });
  const [savedNotifyPrefs, setSavedNotifyPrefs] = React.useState({
    comments: true,
    publishOutbox: true,
    weeklyDigest: true,
  });

  const dirtyNotify =
    JSON.stringify(notifyPrefs) !== JSON.stringify(savedNotifyPrefs);

  const effectivePerms =
    permissions.length > 0
      ? permissions
      : [
          "article:create",
          "article:edit_own",
          "article:publish",
          "comment:moderate_assigned",
          "moderation_case:create",
        ];

  const categories =
    assignedCategories.length > 0
      ? assignedCategories.map((c) => c.name)
      : ["Technology", "Science"];

  return (
    <div className="grid gap-4 pb-2">
      <section className="cb-pane grid gap-4 p-5 max-sm:p-4">
        <div>
          <h2 className="text-[17px] font-semibold">Appearance</h2>
          <p className="cb-faint text-[13px]">
            Switch theme or Corbel colour palette across every Studio screen.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--cb-line)] pt-4">
          <div>
            <b className="font-semibold">Theme</b>
            <p className="cb-faint text-xs">
              Light editorial desk or dark focus mode.
            </p>
          </div>
          <CorbelSegmented<CorbelTheme>
            label="Theme"
            items={[
              { id: "light", label: "Light" },
              { id: "dark", label: "Dark" },
            ]}
            value={theme}
            onChange={(t) =>
              setThemeTo(
                t,
                document.activeElement instanceof HTMLElement
                  ? document.activeElement
                  : null,
              )
            }
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--cb-line)] pt-4">
          <div>
            <b id="cb-set-pal" className="font-semibold">
              Colour Palette
            </b>
            <p className="cb-faint text-xs">
              Choose Pastel, Mono, Ocean, or Sage.
            </p>
          </div>
          <CorbelPalettePicker value={palette} onChange={setPalette} />
        </div>
      </section>

      <section className="cb-pane grid gap-4 p-5 max-sm:p-4">
        <div>
          <h2 className="text-[17px] font-semibold">
            Assigned Scope &amp; RBAC Permissions
          </h2>
          <p className="cb-faint text-[13px]">
            Active desk scope: <strong>{scopeLabel}</strong>. Enforced on the
            server by Super Admin policy.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 border-t border-[var(--cb-line)] pt-3">
          {categories.map((cat) => (
            <span
              key={cat}
              className="rounded-full bg-[var(--cb-primary-soft)] px-3 py-1 text-xs font-semibold text-[var(--cb-primary-ink)]"
            >
              {cat} Scope
            </span>
          ))}
          {effectivePerms.map((perm) => (
            <span
              key={perm}
              className="cb-well rounded-full px-3 py-1 font-mono text-xs"
            >
              {perm}
            </span>
          ))}
        </div>
      </section>

      <section className="cb-pane grid gap-4 p-5 max-sm:p-4">
        <div>
          <h2 className="text-[17px] font-semibold">Studio Alerts</h2>
          <p className="cb-faint text-[13px]">
            Notification rules for comments and scheduled releases.
          </p>
        </div>

        <div className="grid gap-3 border-t border-[var(--cb-line)] pt-3">
          <div className="flex items-center justify-between gap-4">
            <span>New comments on my articles</span>
            <CorbelSwitch
              label="New comments on my articles"
              on={notifyPrefs.comments}
              onChange={(v) =>
                setNotifyPrefs((p) => ({ ...p, comments: v }))
              }
            />
          </div>
          <div className="flex items-center justify-between gap-4">
            <span>Outbox email dispatch confirmation</span>
            <CorbelSwitch
              label="Outbox email dispatch confirmation"
              on={notifyPrefs.publishOutbox}
              onChange={(v) =>
                setNotifyPrefs((p) => ({ ...p, publishOutbox: v }))
              }
            />
          </div>
          <div className="flex items-center justify-between gap-4">
            <span>Weekly scoped readership digest</span>
            <CorbelSwitch
              label="Weekly scoped readership digest"
              on={notifyPrefs.weeklyDigest}
              onChange={(v) =>
                setNotifyPrefs((p) => ({ ...p, weeklyDigest: v }))
              }
            />
          </div>
        </div>
      </section>

      {dirtyNotify && (
        <div className="cb-float sticky bottom-4 z-20 flex items-center gap-2 rounded-full p-2 pl-4">
          <span className="flex-1 text-sm font-semibold">
            Unsaved preference changes
          </span>
          <button
            type="button"
            className="cb-btn cb-btn-ghost cb-btn-sm"
            onClick={() => setNotifyPrefs(savedNotifyPrefs)}
          >
            Discard
          </button>
          <button
            type="button"
            className="cb-btn cb-btn-ink cb-btn-sm"
            onClick={() => {
              setSavedNotifyPrefs(notifyPrefs);
              toast("Studio settings saved");
            }}
          >
            Save
          </button>
        </div>
      )}
    </div>
  );
}
