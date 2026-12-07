"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  [
    "inline-flex items-center justify-center whitespace-nowrap rounded-lg text-sm font-medium",
    "transition-all duration-150 cursor-pointer select-none",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)]",
    "disabled:pointer-events-none disabled:opacity-50",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0",
  ],
  {
    variants: {
      variant: {
        primary:
          "bg-[var(--brand-primary)] text-white shadow-sm hover:opacity-92 active:scale-[0.99]",
        crimson:
          "bg-[var(--brand-crimson)] text-white shadow-sm hover:opacity-92 active:scale-[0.99]",
        teal:
          "bg-[var(--brand-teal)] text-white shadow-sm hover:opacity-92 active:scale-[0.99]",
        gradient:
          "bg-gradient-to-r from-[#132e57] via-[#175a67] to-[#c81e2b] tl-animate-gradient-x text-white shadow-md hover:shadow-lg active:scale-[0.99]",
        outline:
          "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]",
        ghost:
          "bg-transparent text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]",
        destructive:
          "bg-[var(--status-danger)] text-white shadow-sm hover:opacity-92",
      },
      size: {
        sm: "h-8 px-3 text-xs gap-1.5 [&_svg]:size-3.5",
        md: "h-10 px-4 text-sm gap-2 [&_svg]:size-4",
        lg: "h-11 px-6 text-sm font-semibold gap-2.5 [&_svg]:size-4",
        icon: "h-9 w-9 [&_svg]:size-4",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  loading?: boolean;
  iconLeft?: React.ReactNode;
  iconRight?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      loading = false,
      iconLeft,
      iconRight,
      disabled,
      children,
      type = "button",
      ...props
    },
    ref,
  ) => {
    const isDisabled = disabled || loading;
    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={loading}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      >
        {loading ? <Loader2 className="animate-spin" aria-hidden="true" /> : iconLeft}
        {children}
        {!loading && iconRight}
      </button>
    );
  },
);
Button.displayName = "Button";
