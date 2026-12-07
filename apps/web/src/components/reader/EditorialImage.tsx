"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface EditorialImageProps {
  src?: string | null;
  alt: string;
  fallbackGradient?: string;
  className?: string;
  imgClassName?: string;
  priority?: boolean;
  children?: React.ReactNode;
}

export function EditorialImage({
  src,
  alt,
  fallbackGradient = "from-[#0b192c] via-[#132e57] to-[#175a67]",
  className,
  imgClassName,
  priority = false,
  children,
}: EditorialImageProps) {
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    setFailed(false);
  }, [src]);

  const showImg = Boolean(src && src.trim() && !failed);

  return (
    <div
      className={cn(
        "relative overflow-hidden bg-gradient-to-br",
        fallbackGradient,
        className,
      )}
    >
      {showImg && (
        <img
          src={src!}
          alt={alt}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          onError={() => setFailed(true)}
          className={cn(
            "absolute inset-0 h-full w-full object-cover object-center",
            imgClassName,
          )}
        />
      )}
      {children}
    </div>
  );
}
