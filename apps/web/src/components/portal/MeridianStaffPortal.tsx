"use client";

import * as React from "react";
import Link from "next/link";
import { KeyRound, ShieldCheck } from "lucide-react";

export interface MeridianStaffPortalProps {
  defaultRole?: "auditor" | "admin";
}

const VIDEO_SRC =
  "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260928_144832_2b6b23aa-4416-4fcb-9df4-132349c59edc.mp4";

const MERIDIAN_CSS = `
.meridian-portal {
  --paper: #ebeee7;
  --ink: #2b3a30;
  --ink-soft: #3d4a41;
  --muted: #6b746c;
  --serif: var(--font-serif), "Fraunces", Georgia, "Times New Roman", serif;
  --sans: var(--font-sans), "Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  color-scheme: light;
  position: relative;
  width: 100%;
  height: 100vh;
  height: 100svh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--paper);
  color: var(--ink);
  font-family: var(--sans);
  -webkit-font-smoothing: antialiased;
  isolation: isolate;
}
.meridian-portal *, .meridian-portal *::before, .meridian-portal *::after {
  box-sizing: border-box;
}
.meridian-video {
  order: 2;
  flex: 1 1 0;
  min-height: 0;
  display: block;
  width: 100%;
  height: auto;
  margin-top: -12vh;
  margin-top: -12svh;
  object-fit: cover;
  object-position: 50% 35%;
  mix-blend-mode: multiply;
  position: relative;
  z-index: 0;
  pointer-events: none;
  user-select: none;
}
.meridian-content {
  order: 1;
  flex: none;
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: clamp(22px, 2.6vw, 34px) 16px 0;
}
.meridian-mark {
  width: clamp(42px, 4vw, 54px);
  height: auto;
  color: var(--ink);
  display: block;
}
.meridian-brand {
  margin: clamp(6px, .9vw, 12px) 0 0;
  font-family: var(--serif);
  font-weight: 600;
  font-variation-settings: "opsz" 72;
  font-size: clamp(34px, 3.6vw, 48px);
  line-height: 1;
  letter-spacing: -0.015em;
  color: var(--ink);
}
.meridian-brand a {
  color: inherit;
  text-decoration: none;
}
.meridian-tagline {
  margin: clamp(12px, 1.3vw, 16px) 0 0;
  font-size: clamp(13px, 1.1vw, 15px);
  line-height: 1.5;
  color: var(--ink-soft);
  max-width: 44em;
}
.meridian-actions {
  margin-top: clamp(18px, 2vw, 26px);
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: 12px;
}
.meridian-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 40px;
  padding: 0 22px;
  border-radius: 999px;
  font-size: 13.5px;
  font-weight: 500;
  letter-spacing: 0.01em;
  text-decoration: none;
  cursor: pointer;
  transition: background-color .22s ease, color .22s ease, border-color .22s ease, transform .15s ease;
}
.meridian-btn:active {
  transform: scale(0.985);
}
.meridian-btn:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: 3px;
}
.meridian-btn-primary {
  background: var(--ink);
  color: var(--paper);
  border: 1.5px solid var(--ink);
  box-shadow: 0 10px 24px -12px rgba(43, 58, 48, 0.5);
}
.meridian-btn-primary:hover {
  background: #1f2b23;
  border-color: #1f2b23;
}
.meridian-btn-outline {
  background: rgba(235, 238, 231, 0.72);
  color: var(--ink);
  border: 1.5px solid var(--ink);
}
.meridian-btn-outline:hover {
  background: var(--ink);
  color: var(--paper);
}
.meridian-nav {
  margin-top: clamp(18px, 2.2vw, 28px);
}
.meridian-nav ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  row-gap: 8px;
}
.meridian-nav li {
  display: flex;
  align-items: center;
}
.meridian-nav li + li::before {
  content: "";
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--ink);
  margin: 0 clamp(14px, 1.6vw, 22px);
  flex: none;
}
.meridian-nav a {
  position: relative;
  color: var(--ink);
  text-decoration: none;
  font-size: clamp(13.5px, 1.05vw, 15px);
  font-weight: 400;
  padding: 4px 0;
  transition: color .2s ease;
}
.meridian-nav a::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 1px;
  background: currentColor;
  transform: scaleX(0);
  transform-origin: left;
  transition: transform .3s ease;
}
.meridian-nav a:hover::after,
.meridian-nav a:focus-visible::after {
  transform: scaleX(1);
}
.meridian-nav a:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: 4px;
  border-radius: 2px;
}
.meridian-copy {
  margin: clamp(14px, 1.8vw, 22px) 0 0;
  font-size: 11.5px;
  color: var(--muted);
  letter-spacing: .01em;
}
@media (max-width: 900px) {
  .meridian-nav ul {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    column-gap: 16px;
    row-gap: 4px;
    max-width: 520px;
    margin: 0 auto;
  }
  .meridian-nav li {
    justify-content: center;
  }
  .meridian-nav li + li::before {
    display: none;
  }
  .meridian-nav a {
    padding: 8px 4px;
    font-size: 14.5px;
  }
}
@media (max-width: 600px) {
  .meridian-content {
    padding: 28px 16px 0;
  }
  .meridian-nav ul {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    max-width: 340px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .meridian-nav a::after,
  .meridian-btn {
    transition: none;
  }
}
`;

export function MeridianStaffPortal({
  defaultRole = "auditor",
}: MeridianStaffPortalProps) {
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const [year, setYear] = React.useState(2026);

  React.useEffect(() => {
    setYear(new Date().getFullYear());
  }, []);

  React.useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      video.removeAttribute("autoplay");
      video.pause();
      return;
    }

    if (typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            video.play().catch(() => {});
          } else {
            video.pause();
          }
        }
      },
      { threshold: 0.15 },
    );
    io.observe(video);
    return () => io.disconnect();
  }, []);

  return (
    <div className="meridian-portal" data-default-role={defaultRole}>
      <style>{MERIDIAN_CSS}</style>

      {/* FULL-VIEWPORT ENGRAVED GATEWAY (Meridian pattern: video first in DOM, reordered below text) */}
      <footer className="contents">
        <video
          ref={videoRef}
          className="meridian-video"
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          aria-hidden="true"
          tabIndex={-1}
          disablePictureInPicture
        >
          <source src={VIDEO_SRC} type="video/mp4" />
        </video>

        <div className="meridian-content">
          {/* 8-Point Engraved Compass Rose */}
          <svg
            className="meridian-mark"
            viewBox="0 0 64 64"
            role="img"
            aria-label="TrendingLines compass emblem"
          >
            <circle
              cx="32"
              cy="32"
              r="30"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
            />
            <circle
              cx="32"
              cy="32"
              r="25.5"
              fill="none"
              stroke="currentColor"
              strokeWidth=".8"
              opacity=".5"
            />
            <g fill="currentColor" opacity=".85">
              <path d="M32 32 L46 18 L35.2 34.4 Z" />
              <path d="M32 32 L46 46 L29.6 35.2 Z" />
              <path d="M32 32 L18 46 L28.8 29.6 Z" />
              <path d="M32 32 L18 18 L34.4 28.8 Z" />
            </g>
            <g stroke="currentColor" strokeWidth="1" strokeLinejoin="round">
              <path d="M32 8 L35.5 28.5 L32 32 Z" fill="currentColor" />
              <path d="M32 8 L28.5 28.5 L32 32 Z" fill="none" />
              <path d="M56 32 L35.5 35.5 L32 32 Z" fill="currentColor" />
              <path d="M56 32 L35.5 28.5 L32 32 Z" fill="none" />
              <path d="M32 56 L28.5 35.5 L32 32 Z" fill="currentColor" />
              <path d="M32 56 L35.5 35.5 L32 32 Z" fill="none" />
              <path d="M8 32 L28.5 28.5 L32 32 Z" fill="currentColor" />
              <path d="M8 32 L28.5 35.5 L32 32 Z" fill="none" />
            </g>
            <circle
              cx="32"
              cy="32"
              r="1.8"
              fill="var(--paper)"
              stroke="currentColor"
              strokeWidth="1"
            />
          </svg>

          <p className="meridian-brand">
            <Link href="/portal" aria-label="TrendingLines Staff Portal">
              trendinglines
            </Link>
          </p>

          <p className="meridian-tagline">
            Editorial stewardship and platform governance. Choose your desk to
            proceed directly to authentication.
          </p>

          {/* Direct Links to Dedicated Admin & Auditor Login Portals */}
          <div
            className="meridian-actions"
            role="group"
            aria-label="Portal login destinations"
          >
            <Link
              href="/admin/login"
              className="meridian-btn meridian-btn-primary"
            >
              <ShieldCheck size={15} aria-hidden="true" />
              Admin Login
            </Link>

            <Link
              href="/auditor/login"
              className="meridian-btn meridian-btn-outline"
            >
              <KeyRound size={15} aria-hidden="true" />
              Auditor Login
            </Link>
          </div>

          <nav className="meridian-nav" aria-label="Portal destinations">
            <ul>
              <li>
                <Link href="/auditor/dashboard">Auditor Studio</Link>
              </li>
              <li>
                <Link href="/admin/dashboard">Admin Console</Link>
              </li>
              <li>
                <Link href="/">Public Edition</Link>
              </li>
            </ul>
          </nav>

          <p className="meridian-copy">
            &copy; <span>{year}</span> TrendingLines Editorial &amp; Governance.
          </p>
        </div>
      </footer>
    </div>
  );
}
