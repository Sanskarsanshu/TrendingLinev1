"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export type AppBlockTheme = "auto" | "light" | "dark";

export const blockRoot =
  "@container flex min-h-0 w-full overflow-hidden bg-[var(--bjork-bg)] text-[color:var(--bjork-text)] antialiased";

export const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--bjork-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--bjork-ring-offset)]";

const LIGHT_VARS: Record<string, string> = {
  "--bjork-bg": "#f7f3ea",
  "--bjork-surface": "#fffcf6",
  "--bjork-surface-muted": "rgba(250, 246, 237, 0.94)",
  "--bjork-surface-hover": "#f5efe3",
  "--bjork-surface-active": "#efe7d8",
  "--bjork-panel": "#f8f2e7",
  "--bjork-menu": "rgba(255, 252, 246, 0.98)",
  "--bjork-field": "rgba(255, 252, 246, 0.96)",
  "--bjork-field-muted": "rgba(248, 242, 231, 0.82)",
  "--bjork-field-inset": "rgba(239, 231, 216, 0.72)",
  "--bjork-error-bg": "#fff0e8",
  "--bjork-text": "#171717",
  "--bjork-text-strong": "rgba(23, 23, 23, 0.9)",
  "--bjork-text-medium": "rgba(23, 23, 23, 0.72)",
  "--bjork-text-muted": "rgba(23, 23, 23, 0.56)",
  "--bjork-text-soft": "rgba(23, 23, 23, 0.46)",
  "--bjork-text-faint": "rgba(23, 23, 23, 0.22)",
  "--bjork-inverted-text": "#fff8f0",
  "--bjork-border": "#eee6db",
  "--bjork-border-muted": "#f5ede2",
  "--bjork-border-strong": "#e1d7c8",
  "--bjork-thumb": "#a49b8e",
  "--bjork-track": "#ded6ca",
  "--bjork-accent": "#ec7d43",
  "--bjork-accent-hover": "#f0935f",
  "--bjork-accent-soft": "rgba(236, 125, 67, 0.1)",
  "--bjork-accent-muted": "rgba(236, 125, 67, 0.2)",
  "--bjork-accent-foreground": "#3f2112",
  "--bjork-shadow-surface":
    "inset 0 7px 14px rgba(88, 72, 49, 0.045), inset 0 0.5px 0.5px rgba(255, 255, 255, 0.92), inset 1px 0 0 rgba(88, 72, 49, 0.026), inset -1px 0 0 rgba(255, 255, 255, 0.68), 0 14px 22px -9px rgba(66, 52, 33, 0.11)",
  "--bjork-shadow-soft":
    "inset 0 1px 0 rgba(88, 72, 49, 0.045), inset 0 0.5px 0.5px rgba(255, 255, 255, 0.86)",
  "--bjork-shadow-panel":
    "inset 0 1px 0 rgba(88, 72, 49, 0.04), inset 1px 0 0 rgba(88, 72, 49, 0.024), inset -1px 0 0 rgba(255, 255, 255, 0.64), 0 18px 38px -30px rgba(66, 52, 33, 0.2)",
  "--bjork-shadow-menu":
    "inset 0 1px 0 rgba(88, 72, 49, 0.04), inset 0 12px 24px rgba(88, 72, 49, 0.022), inset 1px 0 0 rgba(88, 72, 49, 0.024), inset -1px 0 0 rgba(255, 255, 255, 0.62), 0 22px 44px -26px rgba(66, 52, 33, 0.22)",
  "--bjork-shadow-inset":
    "inset 0 1px 10px rgba(88, 72, 49, 0.12), inset 0 0.5px 0.5px rgba(255, 255, 255, 0.72)",
  "--bjork-ring-offset": "#f7f3ea",
  "--blk-accent-ink": "#b94a14",
  "--blk-accent-fill": "#ec7d43",
  "--blk-accent-fill-ink": "#fffaf5",
  "--blk-success": "#166534",
  "--blk-success-soft": "rgba(22, 101, 52, 0.11)",
  "--blk-warning": "#a16207",
  "--blk-warning-soft": "rgba(161, 98, 7, 0.12)",
  "--blk-error": "#b91c1c",
  "--blk-error-soft": "rgba(185, 28, 28, 0.11)",
  "--blk-chart-ghost": "rgba(23, 23, 23, 0.28)",
};

const DARK_VARS: Record<string, string> = {
  "--bjork-bg": "#111111",
  "--bjork-surface": "#121212",
  "--bjork-surface-muted": "rgba(22, 22, 22, 0.92)",
  "--bjork-surface-hover": "#161616",
  "--bjork-surface-active": "#202020",
  "--bjork-panel": "#0d0d0d",
  "--bjork-menu": "rgba(18, 18, 18, 0.98)",
  "--bjork-field": "rgba(18, 18, 18, 0.95)",
  "--bjork-field-muted": "rgba(18, 18, 18, 0.55)",
  "--bjork-field-inset": "rgba(9, 9, 9, 0.75)",
  "--bjork-error-bg": "#130d0a",
  "--bjork-text": "#ededed",
  "--bjork-text-strong": "rgba(237, 237, 237, 0.9)",
  "--bjork-text-medium": "rgba(237, 237, 237, 0.72)",
  "--bjork-text-muted": "rgba(237, 237, 237, 0.6)",
  "--bjork-text-soft": "rgba(237, 237, 237, 0.4)",
  "--bjork-text-faint": "rgba(237, 237, 237, 0.22)",
  "--bjork-inverted-text": "#080808",
  "--bjork-border": "#232323",
  "--bjork-border-muted": "#1c1c1c",
  "--bjork-border-strong": "#343434",
  "--bjork-thumb": "#626262",
  "--bjork-track": "#090909",
  "--bjork-accent": "#ec5c13",
  "--bjork-accent-hover": "#f07832",
  "--bjork-accent-soft": "rgba(236, 92, 19, 0.12)",
  "--bjork-accent-muted": "rgba(236, 92, 19, 0.24)",
  "--bjork-accent-foreground": "#fff2ea",
  "--bjork-shadow-surface":
    "inset 0 7px 14px rgba(255, 255, 255, 0.03), inset 0 0.5px 0.5px rgba(255, 255, 255, 0.06), 0 14px 20px -6px rgba(0, 0, 0, 0.45)",
  "--bjork-shadow-soft": "inset 0 1px 0 rgba(255, 255, 255, 0.045)",
  "--bjork-shadow-panel":
    "inset 0 1px 0 rgba(255, 255, 255, 0.035), 0 18px 36px -28px rgba(0, 0, 0, 0.9)",
  "--bjork-shadow-menu":
    "inset 0 1px 0 rgba(255, 255, 255, 0.055), inset 0 12px 24px rgba(255, 255, 255, 0.018), inset 0 -18px 26px rgba(0, 0, 0, 0.24), 0 22px 42px -22px rgba(0, 0, 0, 0.9)",
  "--bjork-shadow-inset": "inset 0 1px 10px rgba(0, 0, 0, 0.45)",
  "--bjork-ring-offset": "#080808",
  "--blk-accent-ink": "#f3955d",
  "--blk-accent-fill": "#ec5c13",
  "--blk-accent-fill-ink": "#fff7f2",
  "--blk-success": "#4ade80",
  "--blk-success-soft": "rgba(74, 222, 128, 0.14)",
  "--blk-warning": "#fbbf24",
  "--blk-warning-soft": "rgba(251, 191, 36, 0.14)",
  "--blk-error": "#f87171",
  "--blk-error-soft": "rgba(248, 113, 113, 0.14)",
  "--blk-chart-ghost": "rgba(237, 237, 237, 0.28)",
};

export function useAppBlockTheme(theme: AppBlockTheme = "auto") {
  const [domDark, setDomDark] = React.useState(false);

  React.useEffect(() => {
    const html = document.documentElement;
    const sync = () => setDomDark(html.classList.contains("dark"));
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(html, { attributes: true, attributeFilter: ["class"] });
    return () => mo.disconnect();
  }, []);

  const isDark = theme === "auto" ? domDark : theme === "dark";
  const style: React.CSSProperties =
    theme === "auto"
      ? {}
      : ((theme === "dark" ? DARK_VARS : LIGHT_VARS) as React.CSSProperties);

  return { isDark, style };
}

export function useBlockReducedMotion(): boolean {
  const [reduced, setReduced] = React.useState(false);

  React.useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  return reduced;
}

export function useElementWidth(
  ref: React.RefObject<HTMLElement | null>,
): number {
  const [width, setWidth] = React.useState(0);

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.getBoundingClientRect().width);
    const ro = new ResizeObserver(([entry]) => {
      if (entry) {
        setWidth(entry.contentRect.width);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);

  return width;
}

export function useAnnouncer() {
  const [message, setMessage] = React.useState("");

  const announce = React.useCallback((next: string) => {
    setMessage("");
    window.requestAnimationFrame(() => setMessage(next));
  }, []);

  const region = (
    <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
      {message}
    </span>
  );

  return { announce, region };
}

export interface BlockButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "destructive";
  size?: "sm" | "md";
  loading?: boolean;
}

export const BlockButton = React.forwardRef<HTMLButtonElement, BlockButtonProps>(
  function BlockButton(
    {
      variant = "primary",
      size = "md",
      loading = false,
      disabled,
      type = "button",
      className,
      children,
      ...props
    },
    ref,
  ) {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        className={cn(
          "inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-[9px] font-medium whitespace-nowrap transition-[background-color,color,border-color,box-shadow,transform] duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:size-3.5 [&_svg]:shrink-0",
          size === "sm" ? "h-8 px-3 text-[12.5px]" : "h-9 px-3.5 text-[13px]",
          variant === "primary" &&
            "bg-[var(--blk-accent-fill)] text-[color:var(--blk-accent-fill-ink)] shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_1px_2px_rgba(0,0,0,0.12)] hover:bg-[var(--bjork-accent-hover)]",
          variant === "secondary" &&
            "border border-[color:var(--bjork-border)] bg-[var(--bjork-surface)] text-[color:var(--bjork-text)] shadow-[var(--bjork-shadow-soft)] hover:bg-[var(--bjork-surface-hover)]",
          variant === "ghost" &&
            "text-[color:var(--bjork-text-medium)] hover:bg-[var(--bjork-surface-hover)] hover:text-[color:var(--bjork-text)]",
          variant === "destructive" &&
            "border border-[color:var(--blk-error)]/25 bg-[var(--blk-error-soft)] text-[color:var(--blk-error)] hover:bg-[var(--blk-error)] hover:text-white",
          focusRing,
          className,
        )}
        {...props}
      >
        {children}
      </button>
    );
  },
);

export interface IconButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  size?: "sm" | "md";
  pressed?: boolean;
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  function IconButton(
    {
      label,
      size = "md",
      pressed,
      type = "button",
      className,
      children,
      ...props
    },
    ref,
  ) {
    return (
      <button
        ref={ref}
        type={type}
        aria-label={label}
        title={label}
        aria-pressed={pressed}
        className={cn(
          "inline-grid shrink-0 cursor-pointer place-items-center rounded-[9px] text-[color:var(--bjork-text-medium)] transition-colors duration-150 hover:bg-[var(--bjork-surface-hover)] hover:text-[color:var(--bjork-text)] disabled:cursor-not-allowed disabled:opacity-40 [&_svg]:size-4",
          size === "sm" ? "size-7" : "size-8",
          focusRing,
          className,
        )}
        {...props}
      >
        {children}
      </button>
    );
  },
);

export function InitialsAvatar({
  name,
  size = 28,
  className,
}: {
  name: string;
  size?: number;
  className?: string;
}) {
  const initials = React.useMemo(() => {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "?";
    if (parts.length === 1) return (parts[0]?.slice(0, 2) ?? "?").toUpperCase();
    return `${parts[0]?.charAt(0) ?? ""}${parts[parts.length - 1]?.charAt(0) ?? ""}`.toUpperCase();
  }, [name]);

  const hue = React.useMemo(() => {
    let hash = 0;
    for (let i = 0; i < name.length; i += 1) {
      hash = (hash * 31 + name.charCodeAt(i)) % 360;
    }
    return hash;
  }, [name]);

  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-grid shrink-0 place-items-center rounded-full border border-[color:var(--bjork-border)] font-mono text-[10.5px] font-semibold tracking-tight",
        className,
      )}
      style={{
        width: size,
        height: size,
        backgroundColor: `hsla(${hue}, 46%, 62%, 0.22)`,
        color: `var(--bjork-text)`,
      }}
    >
      {initials}
    </span>
  );
}

export function Kbd({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <kbd
      className={cn(
        "inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[5px] border border-[color:var(--bjork-border)] bg-[var(--bjork-surface)] px-1 font-mono text-[10.5px] leading-none text-[color:var(--bjork-text-soft)] shadow-[var(--bjork-shadow-soft)]",
        className,
      )}
    >
      {children}
    </kbd>
  );
}

export function BlockDrawer({
  open,
  onClose,
  label,
  side = "left",
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  side?: "left" | "right";
  children: React.ReactNode;
}) {
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={label}
      className={cn(
        "fixed inset-0 z-50 flex bg-black/50 backdrop-blur-[2px]",
        side === "right" ? "justify-end" : "justify-start",
      )}
      onClick={onClose}
    >
      <div
        className={cn(
          "flex h-full flex-col bg-[var(--bjork-panel)] text-[color:var(--bjork-text)] shadow-[var(--bjork-shadow-menu)]",
          side === "right"
            ? "w-full max-w-[460px] border-l border-[color:var(--bjork-border)]"
            : "w-[264px] border-r border-[color:var(--bjork-border)]",
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}
