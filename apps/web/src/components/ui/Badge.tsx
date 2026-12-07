import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide uppercase",
  {
    variants: {
      tone: {
        neutral: "bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]",
        navy: "bg-[#132e57]/10 text-[#132e57] dark:bg-blue-500/15 dark:text-blue-300",
        crimson: "bg-[#c81e2b]/12 text-[#c81e2b] dark:bg-red-500/20 dark:text-red-300",
        teal: "bg-[#175a67]/12 text-[#175a67] dark:bg-teal-500/20 dark:text-teal-300",
        success: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
        warning: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
        danger: "bg-red-500/15 text-red-700 dark:text-red-300",
      },
    },
    defaultVariants: {
      tone: "neutral",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
