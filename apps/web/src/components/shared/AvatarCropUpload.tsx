"use client";

import * as React from "react";
import { Camera, Check, Trash2, UploadCloud, ZoomIn, ZoomOut } from "lucide-react";
import {
  Cropper,
  CropperCropArea,
  CropperDescription,
  CropperImage,
} from "@/components/ui/image-crop";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";

type CropArea = {
  x: number;
  y: number;
  width: number;
  height: number;
};

interface AvatarCropUploadProps {
  variant: "corbel" | "bjork";
  name: string;
  avatarUrl: string | null;
  onAvatarChange: (nextUrl: string | null) => void;
  onNotify: (msg: string) => void;
  isAuthenticated: boolean;
  onUploadToServer?: (payload: {
    filename: string;
    mimeType: "image/png" | "image/jpeg" | "image/webp" | "image/gif";
    dataBase64: string;
  }) => Promise<string | null>;
}

const SAMPLE_STOCK_AVATAR =
  "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=900&q=80";

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return (parts[0]?.slice(0, 2) ?? "?").toUpperCase();
  return `${parts[0]?.charAt(0) ?? ""}${parts[parts.length - 1]?.charAt(0) ?? ""}`.toUpperCase();
}

async function renderCroppedPngDataUrl(
  imageSrc: string,
  pixelCrop: CropArea | null,
): Promise<string> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = "anonymous";
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Could not decode image"));
    el.src = imageSrc;
  });

  const canvas = document.createElement("canvas");
  const size = 512;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");

  const minSide = Math.min(img.naturalWidth || 512, img.naturalHeight || 512);
  const crop: CropArea = pixelCrop ?? {
    x: Math.max(0, Math.round((img.naturalWidth - minSide) / 2)),
    y: Math.max(0, Math.round((img.naturalHeight - minSide) / 2)),
    width: minSide,
    height: minSide,
  };

  ctx.drawImage(
    img,
    crop.x,
    crop.y,
    Math.max(1, crop.width),
    Math.max(1, crop.height),
    0,
    0,
    size,
    size,
  );
  return canvas.toDataURL("image/png");
}

export function AvatarCropUpload({
  variant,
  name,
  avatarUrl,
  onAvatarChange,
  onNotify,
  isAuthenticated,
  onUploadToServer,
}: AvatarCropUploadProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [sourceUrl, setSourceUrl] = React.useState<string | null>(null);
  const [sourceFilename, setSourceFilename] = React.useState("avatar.png");
  const [zoom, setZoom] = React.useState(1);
  const [cropArea, setCropArea] = React.useState<CropArea | null>(null);
  const [dragging, setDragging] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const isCorbel = variant === "corbel";

  const loadFile = (file: File) => {
    const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!allowed.includes(file.type)) {
      onNotify("Only JPEG, PNG, WEBP, or GIF images are supported.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      onNotify("Profile photo must be 5 MB or smaller.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setSourceUrl(reader.result);
        setSourceFilename(file.name.replace(/\.[^.]+$/, "") + ".png");
        setZoom(1);
        setCropArea(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const applyCrop = async () => {
    if (!sourceUrl) return;
    setSaving(true);
    try {
      const pngDataUrl = await renderCroppedPngDataUrl(sourceUrl, cropArea);

      if (isAuthenticated && onUploadToServer) {
        try {
          const uploadedUrl = await onUploadToServer({
            filename: sourceFilename,
            mimeType: "image/png",
            dataBase64: pngDataUrl,
          });
          if (uploadedUrl) {
            onAvatarChange(uploadedUrl);
            setSourceUrl(null);
            onNotify("Profile picture cropped and saved");
            return;
          }
        } catch {
          // fallback cleanly to cropped Data URL if server offline or unauthorized
        }
      }

      onAvatarChange(pngDataUrl);
      setSourceUrl(null);
      onNotify(
        isAuthenticated
          ? "Profile picture saved"
          : "Profile picture cropped and applied (preview mode)",
      );
    } catch {
      onNotify("Unable to process cropped image.");
    } finally {
      setSaving(false);
    }
  };

  const primaryBtnCls = isCorbel
    ? "cb-btn cb-btn-ink cb-btn-sm"
    : "inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-[9px] bg-[var(--blk-accent-fill)] px-3 text-[12.5px] font-medium text-[color:var(--blk-accent-fill-ink)] shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] hover:bg-[var(--bjork-accent-hover)] disabled:opacity-50";

  const secondaryBtnCls = isCorbel
    ? "cb-btn cb-btn-sm"
    : "inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-[9px] border border-[color:var(--bjork-border)] bg-[var(--bjork-surface)] px-3 text-[12.5px] font-medium text-[color:var(--bjork-text)] shadow-[var(--bjork-shadow-soft)] hover:bg-[var(--bjork-surface-hover)]";

  return (
    <div className="space-y-4">
      {/* Current Avatar + Upload Controls */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const f = e.dataTransfer.files?.[0];
          if (f) loadFile(f);
        }}
        className={cn(
          "flex flex-wrap items-center gap-4 rounded-[16px] border border-dashed p-4 transition-colors",
          isCorbel
            ? dragging
              ? "border-[var(--cb-primary)] bg-[var(--cb-primary-soft)]"
              : "cb-well border-[var(--cb-line-2)]"
            : dragging
              ? "border-[color:var(--bjork-accent)] bg-[var(--bjork-accent-soft)]"
              : "border-[color:var(--bjork-border-strong)] bg-[var(--bjork-panel)]",
        )}
      >
        <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-white/60 shadow-md">
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={avatarUrl}
              alt={`${name} profile photo`}
              className="h-full w-full object-cover"
            />
          ) : (
            <div
              className={cn(
                "grid h-full w-full place-items-center text-lg font-bold tracking-tight",
                isCorbel
                  ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]"
                  : "bg-[var(--blk-accent-fill)] text-[color:var(--blk-accent-fill-ink)]",
              )}
            >
              {getInitials(name)}
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div>
            <p className="text-[14px] font-semibold">Profile Picture</p>
            <p
              className={cn(
                "text-xs",
                isCorbel ? "cb-faint" : "text-[color:var(--bjork-text-muted)]",
              )}
            >
              Upload and frame with the circular cropper (JPEG, PNG, WEBP, GIF
              up to 5 MB). Drag and drop supported.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className={primaryBtnCls}
            >
              <UploadCloud className="size-3.5" aria-hidden="true" />
              {avatarUrl ? "Change Photo" : "Upload Photo"}
            </button>

            <button
              type="button"
              onClick={() => {
                setSourceUrl(SAMPLE_STOCK_AVATAR);
                setSourceFilename("portrait-avatar.png");
                setZoom(1);
                setCropArea(null);
              }}
              className={secondaryBtnCls}
            >
              <Camera className="size-3.5" aria-hidden="true" />
              Use Portrait Sample
            </button>

            {avatarUrl && (
              <button
                type="button"
                onClick={() => {
                  onAvatarChange(null);
                  onNotify("Profile photo removed");
                }}
                className={secondaryBtnCls}
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
                Remove
              </button>
            )}

            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) loadFile(file);
                e.target.value = "";
              }}
              className="sr-only"
            />
          </div>
        </div>
      </div>

      {/* Interactive Circular Image Cropper (from ProfileImagesetupAuther,Admin.md) */}
      {sourceUrl && (
        <div
          className={cn(
            "space-y-4 rounded-[16px] border p-4",
            isCorbel
              ? "cb-pane border-[var(--cb-line)]"
              : "border-[color:var(--bjork-border)] bg-[var(--bjork-panel)] shadow-[var(--bjork-shadow-surface)]",
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[13.5px] font-semibold">
                Frame Circular Avatar
              </p>
              <p
                className={cn(
                  "text-xs",
                  isCorbel
                    ? "cb-faint"
                    : "text-[color:var(--bjork-text-muted)]",
                )}
              >
                Drag image to pan and use the slider or scroll wheel to zoom.
              </p>
            </div>
            <span className="font-mono text-xs tabular-nums opacity-75">
              {zoom.toFixed(2)}×
            </span>
          </div>

          <Cropper
            className="h-80 w-full rounded-[14px] bg-black/85"
            image={sourceUrl}
            aspectRatio={1}
            zoom={zoom}
            minZoom={1}
            maxZoom={3}
            onZoomChange={setZoom}
            onCropChange={setCropArea}
          >
            <CropperDescription>
              Crop your circular profile avatar
            </CropperDescription>
            <CropperImage />
            <CropperCropArea className="rounded-full" />
          </Cropper>

          <div className="flex flex-wrap items-center gap-3">
            <ZoomOut
              className="size-4 shrink-0 opacity-70"
              aria-hidden="true"
            />
            <div className="min-w-[140px] flex-1">
              <Slider
                aria-label="Zoom level"
                min={1}
                max={3}
                step={0.05}
                value={[zoom]}
                onValueChange={(vals) => setZoom(vals[0] ?? 1)}
              />
            </div>
            <ZoomIn
              className="size-4 shrink-0 opacity-70"
              aria-hidden="true"
            />

            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSourceUrl(null)}
                className={secondaryBtnCls}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void applyCrop()}
                className={primaryBtnCls}
              >
                <Check className="size-3.5" aria-hidden="true" />
                {saving ? "Saving..." : "Apply & Save Photo"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
