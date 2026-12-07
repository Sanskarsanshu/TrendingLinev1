"use client";

import * as React from "react";
import type { DashboardRange } from "@/components/ui/app-dashboard-shell";

export interface AdminConsoleContextValue {
  searchQuery: string;
  setSearchQuery: React.Dispatch<React.SetStateAction<string>>;
  range: DashboardRange;
  setRange: (next: DashboardRange) => void;
  openModerationCount: number;
  setOpenModerationCount: React.Dispatch<React.SetStateAction<number>>;
  auditorCount: number;
  setAuditorCount: React.Dispatch<React.SetStateAction<number>>;
  avatarUrl: string | null;
  setAvatarUrl: (url: string | null) => void;
  notify: (message: string) => void;
  registerExport: (fn: (() => void) | null) => void;
}

export const AdminConsoleContext =
  React.createContext<AdminConsoleContextValue | null>(null);

export function useAdminConsole(): AdminConsoleContextValue {
  const ctx = React.useContext(AdminConsoleContext);
  if (!ctx) {
    throw new Error("useAdminConsole must be used inside AdminShell.");
  }
  return ctx;
}
