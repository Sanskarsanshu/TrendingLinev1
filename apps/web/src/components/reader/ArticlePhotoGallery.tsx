"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Images,
  LayoutGrid,
  Maximize2,
  X,
} from "lucide-react";
import type { ArticleImageItem } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

export interface EditorialLightboxProps {
  images: ArticleImageItem[];
  activeIndex: number | null;
  onClose: () => void;
  onSelect: (index: number) => void;
}

export function EditorialLightbox({
  images,
  activeIndex,
  onClose,
  onSelect,
}: EditorialLightboxProps) {
  const shouldReduceMotion = useReducedMotion();

  React.useEffect(() => {
    if (activeIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowLeft") {
        onSelect((activeIndex - 1 + images.length) % images.length);
      } else if (e.key === "ArrowRight") {
        onSelect((activeIndex + 1) % images.length);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [activeIndex, images.length, onClose, onSelect]);

  if (activeIndex === null || images.length === 0) return null;
  const current = images[activeIndex] ?? images[0];
  if (!current) return null;

  const goPrev = () => onSelect((activeIndex - 1 + images.length) % images.length);
  const goNext = () => onSelect((activeIndex + 1) % images.length);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Article photograph viewer"
      className="fixed inset-0 z-[100] flex flex-col justify-between bg-slate-950/95 p-4 text-white backdrop-blur-md sm:p-6"
      onClick={onClose}
    >
      {/* Top Bar */}
      <div
        className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 font-mono text-xs font-semibold">
            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
            {String(activeIndex + 1).padStart(2, "0")} /{" "}
            {String(images.length).padStart(2, "0")}
          </span>
          {current.label && (
            <span className="hidden sm:inline text-xs font-medium text-slate-300">
              {current.label}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close photograph viewer"
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white hover:bg-white/20 transition-colors"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Main Stage */}
      <div
        className="relative mx-auto my-4 flex w-full max-w-5xl flex-1 items-center justify-center min-h-0"
        onClick={(e) => e.stopPropagation()}
      >
        {images.length > 1 && (
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous photograph"
            className="absolute left-2 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/55 text-white backdrop-blur-sm hover:bg-black/80 transition-colors sm:left-4"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>
        )}

        <AnimatePresence mode="wait">
          <motion.img
            key={`${activeIndex}-${current.url}`}
            src={current.url}
            alt={current.caption}
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.985 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.985 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.22 }}
            className="max-h-[72vh] w-auto max-w-full rounded-xl object-contain shadow-2xl"
          />
        </AnimatePresence>

        {images.length > 1 && (
          <button
            type="button"
            onClick={goNext}
            aria-label="Next photograph"
            className="absolute right-2 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/55 text-white backdrop-blur-sm hover:bg-black/80 transition-colors sm:right-4"
          >
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Bottom Caption & Filmstrip */}
      <div
        className="mx-auto w-full max-w-5xl space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col justify-between gap-1 sm:flex-row sm:items-end">
          <p className="text-sm leading-relaxed text-slate-100">
            {current.caption}
          </p>
          {current.credit && (
            <p className="shrink-0 text-xs text-slate-400">
              Credit: {current.credit}
            </p>
          )}
        </div>

        {images.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {images.map((item, idx) => (
              <button
                key={`${idx}-${item.url}`}
                type="button"
                onClick={() => onSelect(idx)}
                aria-label={`View photo ${idx + 1}: ${item.caption}`}
                className={cn(
                  "relative h-14 w-20 shrink-0 overflow-hidden rounded-lg border-2 transition-all",
                  idx === activeIndex
                    ? "border-white ring-2 ring-white/40 opacity-100"
                    : "border-transparent opacity-55 hover:opacity-90",
                )}
              >
                <img
                  src={item.url}
                  alt={item.caption}
                  className="h-full w-full object-cover"
                />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export interface ArticlePhotoGalleryProps {
  images: ArticleImageItem[];
  title?: string;
  categoryName?: string;
  onOpenLightbox?: (index: number) => void;
}

const STRIPS_COUNT = 8;

export function ArticlePhotoGallery({
  images,
  title,
  categoryName,
  onOpenLightbox,
}: ArticlePhotoGalleryProps) {
  const shouldReduceMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [viewMode, setViewMode] = React.useState<"essay" | "sheet">("essay");
  const [stripKey, setStripKey] = React.useState(0);

  if (images.length === 0) return null;

  const safeIndex = activeIndex < images.length ? activeIndex : 0;
  const activePhoto = images[safeIndex] ?? images[0];
  if (!activePhoto) return null;

  const selectPhoto = (idx: number) => {
    if (idx === safeIndex) return;
    setActiveIndex(idx);
    setStripKey((k) => k + 1);
  };

  const handlePrev = () => {
    selectPhoto((safeIndex - 1 + images.length) % images.length);
  };

  const handleNext = () => {
    selectPhoto((safeIndex + 1) % images.length);
  };

  return (
    <section
      aria-label="Multi-picture article photo gallery"
      className="not-prose my-8 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-sm"
    >
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--bg-brand-navy)] text-white">
            <Images className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-bold tracking-wider text-[var(--text-primary)] uppercase">
              Visual Dossier · {categoryName ?? "Editorial"}
            </p>
            <p className="text-[11px] text-[var(--text-muted)]">
              {images.length} photographs{title ? ` · ${title}` : ""}
            </p>
          </div>
        </div>

        <div className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setViewMode("essay")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 transition-colors",
              viewMode === "essay"
                ? "bg-[var(--brand-primary)] text-white"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
            )}
          >
            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
            Slide Essay
          </button>
          <button
            type="button"
            onClick={() => setViewMode("sheet")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 transition-colors",
              viewMode === "sheet"
                ? "bg-[var(--brand-primary)] text-white"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
            )}
          >
            <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
            Contact Sheet
          </button>
        </div>
      </div>

      {viewMode === "essay" ? (
        <div className="p-4 sm:p-5 space-y-4">
          {/* Interactive Strip-Reveal Stage (ScrollGallery inspired) */}
          <div className="group relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-slate-900">
            <img
              key={`${stripKey}-${activePhoto.url}`}
              src={activePhoto.url}
              alt={activePhoto.caption}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
            />

            {/* Staggered Horizontal Strip Wipe Curtain on Transition */}
            {!shouldReduceMotion && stripKey > 0 && (
              <div
                key={`curtain-${stripKey}`}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex flex-col"
              >
                {Array.from({ length: STRIPS_COUNT }).map((_, i) => (
                  <motion.div
                    key={i}
                    initial={{ scaleY: 1 }}
                    animate={{ scaleY: 0 }}
                    transition={{
                      duration: 0.42,
                      delay: i * 0.03,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    style={{ transformOrigin: "top" }}
                    className="flex-1 bg-[var(--bg-brand-navy)]/85"
                  />
                ))}
              </div>
            )}

            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />

            {/* Top Counter & Fullscreen Button */}
            <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1 font-mono text-[11px] font-semibold text-white backdrop-blur-sm">
                {String(safeIndex + 1).padStart(2, "0")} /{" "}
                {String(images.length).padStart(2, "0")}
                {activePhoto.label ? ` · ${activePhoto.label}` : ""}
              </span>

              {onOpenLightbox && (
                <button
                  type="button"
                  onClick={() => onOpenLightbox(safeIndex)}
                  aria-label="Open photograph in fullscreen viewer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-sm hover:bg-black/80 transition-colors"
                >
                  <Maximize2 className="h-3 w-3" aria-hidden="true" />
                  Expand
                </button>
              )}
            </div>

            {/* Bottom Caption Overlay + Prev/Next */}
            <div className="absolute inset-x-3 bottom-3 flex items-end justify-between gap-4">
              <div className="min-w-0 text-white">
                <p className="text-xs sm:text-sm font-medium leading-snug text-white/95">
                  {activePhoto.caption}
                </p>
                {activePhoto.credit && (
                  <p className="mt-0.5 text-[11px] text-white/70">
                    Photo: {activePhoto.credit}
                  </p>
                )}
              </div>

              {images.length > 1 && (
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handlePrev}
                    aria-label="Previous gallery photograph"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow hover:bg-white transition-colors"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    aria-label="Next gallery photograph"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow hover:bg-white transition-colors"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Filmstrip Thumbnails */}
          {images.length > 1 && (
            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
              {images.map((item, idx) => {
                const isActive = idx === safeIndex;
                return (
                  <button
                    key={`${idx}-${item.url}`}
                    type="button"
                    onClick={() => selectPhoto(idx)}
                    className={cn(
                      "group relative aspect-[16/10] overflow-hidden rounded-lg border-2 text-left transition-all",
                      isActive
                        ? "border-[var(--brand-crimson)] ring-2 ring-[var(--brand-crimson)]/25"
                        : "border-transparent opacity-75 hover:opacity-100",
                    )}
                  >
                    <img
                      src={item.url}
                      alt={item.caption}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <span className="absolute bottom-1 left-1 rounded bg-black/65 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Contact Sheet Bento Grid */
        <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5">
          {images.map((item, idx) => (
            <button
              key={`${idx}-${item.url}`}
              type="button"
              onClick={() =>
                onOpenLightbox ? onOpenLightbox(idx) : selectPhoto(idx)
              }
              className={cn(
                "group relative overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-slate-900 text-left",
                idx === 0 && images.length % 2 === 1
                  ? "sm:col-span-2 aspect-[16/9]"
                  : "aspect-[16/10]",
              )}
            >
              <img
                src={item.url}
                alt={item.caption}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
              <div className="absolute inset-x-3 bottom-3 flex items-end justify-between gap-2 text-white">
                <div className="min-w-0">
                  <span className="inline-block rounded bg-[var(--brand-crimson)] px-1.5 py-0.5 font-mono text-[10px] font-bold">
                    {String(idx + 1).padStart(2, "0")}
                    {item.label ? ` · ${item.label}` : ""}
                  </span>
                  <p className="mt-1 line-clamp-2 text-xs font-medium text-white/95">
                    {item.caption}
                  </p>
                </div>
                <Maximize2
                  className="h-4 w-4 shrink-0 text-white/80 opacity-0 transition-opacity group-hover:opacity-100"
                  aria-hidden="true"
                />
              </div>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
