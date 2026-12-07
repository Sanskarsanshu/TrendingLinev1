"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Check, KeyRound, ShieldCheck, X } from "lucide-react";
import { apiClient, ApiClientError } from "@/lib/api-client";

export type PortalSignupRole = "auditor" | "admin";

export interface MeridianStaffPortalProps {
  defaultRole?: PortalSignupRole;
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
  padding: 0 20px;
  border-radius: 999px;
  font-size: 13.5px;
  font-weight: 500;
  letter-spacing: 0.01em;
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
    grid-template-columns: repeat(4, minmax(0, 1fr));
    column-gap: 16px;
    row-gap: 4px;
    max-width: 560px;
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
  const [modalRole, setModalRole] = React.useState<PortalSignupRole | null>(
    null,
  );
  const [year, setYear] = React.useState(2026);

  // Onboarding Sign-Up Form State
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [credentialCode, setCredentialCode] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [completedRole, setCompletedRole] =
    React.useState<PortalSignupRole | null>(null);

  React.useEffect(() => {
    setYear(new Date().getFullYear());
  }, []);

  // Reduced motion & viewport visibility video controller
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

  React.useEffect(() => {
    if (!modalRole) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalRole(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modalRole]);

  const openModal = (role: PortalSignupRole) => {
    setModalRole(role);
    setErrorMsg(null);
    setCompletedRole(null);
  };

  const switchModalRole = (role: PortalSignupRole) => {
    setModalRole(role);
    setErrorMsg(null);
    setCompletedRole(null);
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalRole) return;
    setErrorMsg(null);

    if (!fullName.trim() || !email.trim()) {
      setErrorMsg("Enter your full name and official email address.");
      return;
    }
    if (password.length < 12) {
      setErrorMsg("Password must be at least 12 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg("Password confirmation does not match.");
      return;
    }

    setSubmitting(true);
    try {
      if (modalRole === "auditor" && credentialCode.trim().length >= 16) {
        await apiClient.auth.acceptAuditorInvite({
          token: credentialCode.trim(),
          name: fullName.trim(),
          password,
        });
      }
      setCompletedRole(modalRole);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : "Unable to complete onboarding verification.",
      );
    } finally {
      setSubmitting(false);
    }
  };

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
            Editorial stewardship and platform governance. Select your desk below
            to create your Auditor or Super Admin credentials.
          </p>

          {/* Strictly TWO Sign Up Options — Zero Login Options */}
          <div
            className="meridian-actions"
            role="group"
            aria-label="Staff sign up options"
          >
            <button
              type="button"
              onClick={() => openModal("auditor")}
              className="meridian-btn meridian-btn-primary"
            >
              <KeyRound size={15} aria-hidden="true" />
              Auditor Sign Up
            </button>

            <button
              type="button"
              onClick={() => openModal("admin")}
              className="meridian-btn meridian-btn-outline"
            >
              <ShieldCheck size={15} aria-hidden="true" />
              Admin Sign Up
            </button>
          </div>

          {/* Engraved Dot-Separated Desk Links (No Login links) */}
          <nav className="meridian-nav" aria-label="Desk portals">
            <ul>
              <li>
                <Link href="/auditor/dashboard">Auditor Studio</Link>
              </li>
              <li>
                <Link href="/admin/dashboard">Admin Console</Link>
              </li>
              <li>
                <Link href="/auditor/accept-invite">Activate Invite</Link>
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

      {/* Engraved Sign-Up Modal (Auditor or Admin) */}
      {modalRole && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            modalRole === "auditor" ? "Auditor Sign Up" : "Admin Sign Up"
          }
          onClick={() => setModalRole(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 50,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
            background: "rgba(43, 58, 48, 0.42)",
            backdropFilter: "blur(4px)",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 460,
              background: "var(--paper)",
              color: "var(--ink)",
              border: "1.5px solid var(--ink)",
              borderRadius: 20,
              padding: "24px 26px",
              boxShadow: "0 28px 64px -20px rgba(24, 34, 27, 0.45)",
              textAlign: "left",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "flex-start",
                justifyContent: "space-between",
                gap: 12,
                borderBottom: "1px solid rgba(43, 58, 48, 0.16)",
                paddingBottom: 14,
              }}
            >
              <div>
                <p
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    color: "var(--muted)",
                  }}
                >
                  {modalRole === "auditor"
                    ? "Scoped Editorial Desk"
                    : "Single Super Admin Policy"}
                </p>
                <h2
                  style={{
                    margin: "4px 0 0",
                    fontFamily: "var(--serif)",
                    fontSize: 26,
                    fontWeight: 600,
                    lineHeight: 1.15,
                  }}
                >
                  {modalRole === "auditor"
                    ? "Auditor Sign Up"
                    : "Admin Sign Up"}
                </h2>
              </div>

              <button
                type="button"
                aria-label="Close sign up dialog"
                onClick={() => setModalRole(null)}
                style={{
                  display: "grid",
                  placeItems: "center",
                  width: 32,
                  height: 32,
                  borderRadius: 999,
                  border: "1px solid rgba(43, 58, 48, 0.2)",
                  background: "transparent",
                  color: "var(--ink)",
                  cursor: "pointer",
                }}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            {/* Role Toggle Inside Modal (Strictly between the 2 Sign Up options) */}
            <div
              role="group"
              aria-label="Switch sign up role"
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 6,
                marginTop: 14,
                padding: 4,
                borderRadius: 999,
                background: "rgba(43, 58, 48, 0.08)",
              }}
            >
              {(["auditor", "admin"] as const).map((r) => {
                const active = modalRole === r;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => switchModalRole(r)}
                    style={{
                      height: 32,
                      borderRadius: 999,
                      border: 0,
                      cursor: "pointer",
                      fontSize: 12.5,
                      fontWeight: 600,
                      background: active ? "var(--ink)" : "transparent",
                      color: active ? "var(--paper)" : "var(--ink-soft)",
                      transition: "background-color .2s, color .2s",
                    }}
                  >
                    {r === "auditor" ? "Auditor Sign Up" : "Admin Sign Up"}
                  </button>
                );
              })}
            </div>

            {completedRole ? (
              <div style={{ marginTop: 18, display: "grid", gap: 14 }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 10,
                    padding: 14,
                    borderRadius: 12,
                    background: "rgba(43, 58, 48, 0.09)",
                    border: "1px solid rgba(43, 58, 48, 0.2)",
                    fontSize: 13,
                    lineHeight: 1.5,
                  }}
                >
                  <Check
                    size={18}
                    style={{ marginTop: 2, flexShrink: 0 }}
                    aria-hidden="true"
                  />
                  <div>
                    <strong style={{ display: "block" }}>
                      {completedRole === "auditor"
                        ? "Auditor Studio Onboarding Ready"
                        : "Super Admin Onboarding Ready"}
                    </strong>
                    <span style={{ color: "var(--ink-soft)" }}>
                      {completedRole === "auditor"
                        ? `Profile prepared for ${fullName}. Proceed to the Auditor Studio dashboard or customize your profile picture.`
                        : `Governance profile prepared for ${fullName}. Enroll mandatory TOTP MFA before managing platform resources.`}
                    </span>
                  </div>
                </div>

                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 8,
                    justifyContent: "flex-end",
                  }}
                >
                  <Link
                    href={
                      completedRole === "auditor"
                        ? "/auditor/profile"
                        : "/admin/security"
                    }
                    className="meridian-btn meridian-btn-outline"
                    style={{ textDecoration: "none" }}
                  >
                    {completedRole === "auditor"
                      ? "Customize Profile"
                      : "Enroll TOTP MFA"}
                  </Link>
                  <Link
                    href={
                      completedRole === "auditor"
                        ? "/auditor/dashboard"
                        : "/admin/dashboard"
                    }
                    className="meridian-btn meridian-btn-primary"
                    style={{ textDecoration: "none" }}
                  >
                    Enter{" "}
                    {completedRole === "auditor"
                      ? "Auditor Studio"
                      : "Admin Console"}
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            ) : (
              <form
                onSubmit={(e) => void handleSignup(e)}
                style={{ marginTop: 16, display: "grid", gap: 12 }}
              >
                {errorMsg && (
                  <div
                    role="alert"
                    style={{
                      padding: "10px 12px",
                      borderRadius: 10,
                      border: "1px solid rgba(177, 65, 42, 0.45)",
                      background: "rgba(177, 65, 42, 0.1)",
                      color: "#8f3220",
                      fontSize: 12.5,
                    }}
                  >
                    {errorMsg}
                  </div>
                )}

                <label style={{ display: "grid", gap: 5, fontSize: 12 }}>
                  <span style={{ fontWeight: 600, color: "var(--ink-soft)" }}>
                    Full Name
                  </span>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={
                      modalRole === "auditor" ? "Tech by Sanskar" : "Sanskriti"
                    }
                    style={{
                      height: 38,
                      padding: "0 12px",
                      borderRadius: 10,
                      border: "1px solid rgba(43, 58, 48, 0.28)",
                      background: "rgba(255, 255, 255, 0.65)",
                      color: "var(--ink)",
                      fontSize: 13.5,
                    }}
                  />
                </label>

                <label style={{ display: "grid", gap: 5, fontSize: 12 }}>
                  <span style={{ fontWeight: 600, color: "var(--ink-soft)" }}>
                    {modalRole === "auditor"
                      ? "Invited Editorial Email"
                      : "Super Admin Email"}
                  </span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={
                      modalRole === "auditor"
                        ? "auditor@trendinglines.com"
                        : "Sanskriti81029@gmail.com"
                    }
                    style={{
                      height: 38,
                      padding: "0 12px",
                      borderRadius: 10,
                      border: "1px solid rgba(43, 58, 48, 0.28)",
                      background: "rgba(255, 255, 255, 0.65)",
                      color: "var(--ink)",
                      fontSize: 13.5,
                    }}
                  />
                </label>

                <label style={{ display: "grid", gap: 5, fontSize: 12 }}>
                  <span style={{ fontWeight: 600, color: "var(--ink-soft)" }}>
                    {modalRole === "auditor"
                      ? "Invitation Token (from Super Admin)"
                      : "Bootstrap Provisioning Secret"}
                  </span>
                  <input
                    type="text"
                    value={credentialCode}
                    onChange={(e) => setCredentialCode(e.target.value)}
                    placeholder={
                      modalRole === "auditor"
                        ? "Paste single-use invite token (optional in preview)"
                        : "Platform provisioning key (optional in preview)"
                    }
                    style={{
                      height: 38,
                      padding: "0 12px",
                      borderRadius: 10,
                      border: "1px solid rgba(43, 58, 48, 0.28)",
                      background: "rgba(255, 255, 255, 0.65)",
                      color: "var(--ink)",
                      fontSize: 13,
                    }}
                  />
                </label>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 10,
                  }}
                >
                  <label style={{ display: "grid", gap: 5, fontSize: 12 }}>
                    <span style={{ fontWeight: 600, color: "var(--ink-soft)" }}>
                      Password (12+ chars)
                    </span>
                    <input
                      type="password"
                      required
                      minLength={12}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••••"
                      style={{
                        height: 38,
                        padding: "0 12px",
                        borderRadius: 10,
                        border: "1px solid rgba(43, 58, 48, 0.28)",
                        background: "rgba(255, 255, 255, 0.65)",
                        color: "var(--ink)",
                        fontSize: 13.5,
                      }}
                    />
                  </label>

                  <label style={{ display: "grid", gap: 5, fontSize: 12 }}>
                    <span style={{ fontWeight: 600, color: "var(--ink-soft)" }}>
                      Confirm Password
                    </span>
                    <input
                      type="password"
                      required
                      minLength={12}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••••••"
                      style={{
                        height: 38,
                        padding: "0 12px",
                        borderRadius: 10,
                        border: "1px solid rgba(43, 58, 48, 0.28)",
                        background: "rgba(255, 255, 255, 0.65)",
                        color: "var(--ink)",
                        fontSize: 13.5,
                      }}
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="meridian-btn meridian-btn-primary"
                  style={{ width: "100%", marginTop: 4 }}
                >
                  {submitting
                    ? "Provisioning Desk..."
                    : modalRole === "auditor"
                      ? "Complete Auditor Sign Up"
                      : "Complete Admin Sign Up"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
