import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  href?: string;
  surface?: "light" | "dark";
  size?: "sm" | "md" | "lg";
  className?: string;
}

/**
 * Renders the verified TrendingLines brand logo (`739x337` transparent PNG)
 * preserving its exact aspect ratio (`~2.19:1`). On dark surfaces it wraps the
 * mark in a crisp white editorial plaque so the navy/teal wordmark stays sharp.
 */
export function BrandLogo({
  href = "/",
  surface = "light",
  size = "md",
  className,
}: BrandLogoProps) {
  const heightClass =
    size === "sm" ? "h-8" : size === "lg" ? "h-12" : "h-10";

  const img = (
    <span
      className={cn(
        "inline-flex items-center shrink-0",
        surface === "dark" &&
          "rounded-lg bg-white/95 px-2.5 py-1 shadow-sm ring-1 ring-white/20",
        className,
      )}
    >
      <Image
        src="/assets/brand/logo.png"
        alt="TrendingLines"
        width={739}
        height={337}
        priority
        className={cn(heightClass, "w-auto object-contain select-none")}
      />
    </span>
  );

  if (!href) return img;
  return (
    <Link
      href={href}
      aria-label="TrendingLines home"
      className="inline-flex items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)]"
    >
      {img}
    </Link>
  );
}
