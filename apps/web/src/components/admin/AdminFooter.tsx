"use client";

import * as React from "react";
import Link from "next/link";

const ADMIN_COLS = [
  {
    title: "Governance",
    stagger: "0.16s",
    links: [
      { label: "Dashboard", href: "/admin/dashboard" },
      { label: "Auditors", href: "/admin/auditors" },
      { label: "Readers", href: "/admin/readers" },
      { label: "Moderation Queue", href: "/admin/moderation" },
      { label: "Audit Logs", href: "/admin/audit-logs" },
    ],
  },
  {
    title: "Publishing",
    stagger: "0.24s",
    links: [
      { label: "All Articles", href: "/admin/dashboard#recent" },
      { label: "Categories", href: "/admin/dashboard#categories" },
      { label: "Auditor Studio", href: "/auditor/dashboard" },
      { label: "Reader Portal", href: "/" },
    ],
  },
  {
    title: "Monetization",
    stagger: "0.32s",
    links: [
      { label: "Ad Campaigns", href: "/admin/advertisements" },
      { label: "Placements", href: "/admin/advertisements#placements" },
      { label: "Activity Heatmap", href: "/admin/dashboard#heatmap" },
      { label: "MFA & Security", href: "/admin/login" },
    ],
  },
] as const;

/**
 * Signature Heritage-Grove-Inspired Governance Footer (adapted from UserSideFooter.md)
 * Strictly scoped to the Super Admin Console (/admin/*) ONLY.
 */
export function AdminFooter() {
  const [dispatchNote, setDispatchNote] = React.useState("");
  const [sent, setSent] = React.useState(false);

  const handleDispatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dispatchNote.trim()) return;
    setSent(true);
    setDispatchNote("");
  };

  return (
    <footer className="admin-grove-footer relative overflow-hidden border-t border-[var(--command-ink)]/15 bg-[var(--command-paper)] text-[var(--command-ink)] isolate">
      <style>{`
        .admin-grove-footer {
          --fs-nav: clamp(0.88rem, 0.45vw + 0.72rem, 0.98rem);
          padding: clamp(2.25rem, 4vw, 3.75rem)
            max(clamp(1.25rem, 3.5vw, 3.75rem), env(safe-area-inset-right))
            max(clamp(1.5rem, 2.8vw, 2.5rem), env(safe-area-inset-bottom))
            max(clamp(1.25rem, 3.5vw, 3.75rem), env(safe-area-inset-left));
        }
        .admin-grove-media {
          position: absolute;
          inset: 0;
          z-index: -1;
          pointer-events: none;
          opacity: 0.24;
        }
        .admin-grove-inner {
          position: relative;
          width: 100%;
          max-width: 1440px;
          margin: 0 auto;
          display: flex;
          flex-direction: column;
        }
        .admin-grove-grid {
          display: grid;
          align-items: start;
          gap: clamp(1.5rem, 2.8vw, 3rem);
          grid-template-columns: minmax(220px, 1.45fr) repeat(3, minmax(120px, 0.85fr)) minmax(240px, 1.25fr);
        }
        .admin-grove-lockup {
          display: flex;
          align-items: center;
          gap: clamp(0.65rem, 1vw, 1rem);
        }
        .admin-grove-mark {
          width: clamp(46px, 4vw, 64px);
          height: auto;
          flex: none;
        }
        .admin-grove-name {
          font-family: var(--font-display), Georgia, serif;
          font-weight: 500;
          font-size: clamp(1.65rem, 2.1vw, 2.45rem);
          line-height: 1;
          margin: 0;
        }
        .admin-grove-blurb {
          margin-top: clamp(1rem, 2vh, 1.5rem);
          max-width: 26ch;
          font-size: 0.9rem;
          line-height: 1.62;
        }
        .admin-grove-contacts {
          list-style: none;
          padding: 0;
          margin-top: clamp(1rem, 2vh, 1.5rem);
          display: flex;
          flex-direction: column;
          gap: 0.55rem;
          font-size: var(--fs-nav);
        }
        .admin-grove-contacts li {
          display: flex;
          align-items: center;
          gap: 0.75rem;
        }
        .admin-grove-contacts a {
          color: inherit;
          text-decoration: none;
        }
        .admin-grove-contacts a:hover {
          text-decoration: underline;
          text-underline-offset: 3px;
        }
        .admin-grove-col-title {
          margin: 0 0 clamp(1rem, 2vh, 1.5rem);
          font-size: clamp(0.88rem, 0.45vw + 0.76rem, 1.04rem);
          font-weight: 600;
          letter-spacing: 0.055em;
          text-transform: uppercase;
        }
        .admin-grove-links {
          list-style: none;
          padding: 0;
          margin: 0;
          display: flex;
          flex-direction: column;
          gap: 0.65rem;
          font-size: var(--fs-nav);
        }
        .admin-grove-links a {
          display: inline-block;
          color: inherit;
          text-decoration: none;
          transition: opacity 0.2s ease, transform 0.2s ease;
        }
        .admin-grove-links a:hover {
          opacity: 0.65;
          transform: translateX(2px);
        }
        .admin-grove-dispatch p {
          margin: 0 0 1rem;
          max-width: 32ch;
          font-size: 0.9rem;
          line-height: 1.62;
        }
        .admin-grove-form {
          display: flex;
          width: 100%;
          max-width: 380px;
          border: 1px solid var(--command-ink);
          background: rgba(255, 255, 255, 0.42);
        }
        .dark .admin-grove-form {
          background: rgba(255, 255, 255, 0.06);
        }
        .admin-grove-form input {
          flex: 1;
          min-width: 0;
          border: 0;
          outline: 0;
          background: transparent;
          padding: 0.85rem 1rem;
          font-family: inherit;
          font-size: var(--fs-nav);
          color: var(--command-ink);
        }
        .admin-grove-form input::placeholder {
          color: var(--command-ink-soft);
          opacity: 0.85;
        }
        .admin-grove-form input:focus-visible {
          box-shadow: inset 0 0 0 2px rgba(23, 90, 103, 0.35);
        }
        .admin-grove-form button {
          width: clamp(52px, 4vw, 62px);
          border: 0;
          background: var(--command-ink);
          color: var(--command-paper);
          display: grid;
          place-items: center;
          cursor: pointer;
          transition: background 0.2s ease;
        }
        .admin-grove-form button:hover {
          background: var(--command-ink-hover);
        }
        .admin-grove-bottom {
          margin-top: clamp(2.25rem, 5vh, 3.75rem);
          padding-top: 1.5rem;
          border-top: 1px solid currentColor;
          border-top-color: color-mix(in srgb, var(--command-ink) 18%, transparent);
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 1.25rem 2rem;
          flex-wrap: wrap;
        }
        .admin-grove-socials {
          display: flex;
          gap: clamp(0.85rem, 1.4vw, 1.35rem);
        }
        .admin-grove-socials a {
          color: inherit;
          transition: opacity 0.2s ease, transform 0.2s ease;
        }
        .admin-grove-socials a:hover {
          opacity: 0.65;
          transform: translateY(-2px);
        }
        .admin-grove-legal {
          display: flex;
          flex-wrap: wrap;
          gap: 1rem 2rem;
          font-size: var(--fs-nav);
        }
        .admin-grove-legal a {
          color: inherit;
          text-decoration: none;
        }
        .admin-grove-legal a:hover {
          text-decoration: underline;
          text-underline-offset: 3px;
        }
        @media (max-width: 1100px) {
          .admin-grove-grid {
            grid-template-columns: 1fr 1fr 1fr;
            row-gap: clamp(1.75rem, 3.5vh, 2.5rem);
          }
          .admin-grove-brand,
          .admin-grove-dispatch {
            grid-column: 1 / -1;
          }
          .admin-grove-blurb {
            max-width: 42ch;
          }
          .admin-grove-media {
            position: relative;
            inset: auto;
            width: 100%;
            margin-top: 1.5rem;
            opacity: 0.42;
          }
          .admin-grove-media::after {
            content: "";
            position: absolute;
            left: 0;
            right: 0;
            top: 0;
            height: clamp(44px, 12vw, 96px);
            pointer-events: none;
            background: linear-gradient(
              to bottom,
              var(--command-paper) 0%,
              transparent 100%
            );
          }
        }
        @media (max-width: 720px) {
          .admin-grove-grid {
            grid-template-columns: 1fr 1fr;
          }
          .admin-grove-links {
            gap: 0.2rem;
          }
          .admin-grove-links a {
            padding: 0.45rem 0;
          }
          .admin-grove-form input {
            font-size: 16px;
          }
          .admin-grove-bottom {
            flex-direction: column;
            align-items: flex-start;
          }
        }
        @media (max-width: 359px) {
          .admin-grove-grid {
            grid-template-columns: 1fr;
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .admin-grove-links a:hover,
          .admin-grove-socials a:hover {
            transform: none;
          }
        }
      `}</style>

      <div className="admin-grove-inner">
        <div className="admin-grove-grid">
          {/* Brand & Verified Platform Contacts */}
          <div className="admin-grove-brand">
            <div className="admin-grove-lockup tl-rise-in" style={{ animationDelay: "0.04s" }}>
              <svg
                className="admin-grove-mark"
                viewBox="0 0 96 120"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <ellipse cx="48" cy="60" rx="45" ry="57" />
                <path d="M48 88V46" strokeLinecap="round" />
                <path d="M48 58c-8-2-14-8-16-16 9 0 15 5 16 16Zm0 0c8-2 14-8 16-16-9 0-15 5-16 16Z" />
                <path d="M48 74c-9-2-15-8-17-17 10 0 16 6 17 17Zm0 0c9-2 15-8 17-17-10 0-16 6-17 17Z" />
                <path d="M48 46c-6-3-9-9-8-16 6 3 9 9 8 16Zm0 0c6-3 9-9 8-16-6 3-9 9-8 16Z" />
                <path d="M30 44c-5 1-9-1-12-5 5-2 9-1 12 5Zm36 0c5 1 9-1 12-5-5-2-9-1-12 5Z" />
              </svg>
              <p className="admin-grove-name">TrendingLines</p>
            </div>

            <p
              className="admin-grove-blurb tl-rise-in"
              style={{ animationDelay: "0.12s" }}
            >
              Super Admin governance console — single-authority security, auditor scoping, and platform reliability.
            </p>

            <ul className="admin-grove-contacts">
              <li className="tl-rise-in" style={{ animationDelay: "0.2s" }}>
                <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm0 2v.2l8 5 8-5V7H4Zm16 10V9.5l-7.5 4.7a1 1 0 0 1-1 0L4 9.5V17h16Z" />
                </svg>
                <a href="mailto:contact@trendinglines.com">contact@trendinglines.com</a>
              </li>
              <li className="tl-rise-in" style={{ animationDelay: "0.28s" }}>
                <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25c1.1.36 2.3.55 3.6.55a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.6 21 3 13.4 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.3.2 2.5.55 3.6a1 1 0 0 1-.25 1l-2.2 2.2Z" />
                </svg>
                <a href="tel:+919852943905">+91 9852943905</a>
              </li>
              <li className="tl-rise-in" style={{ animationDelay: "0.36s" }}>
                <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12 2a7 7 0 0 1 7 7c0 5.2-7 13-7 13S5 14.2 5 9a7 7 0 0 1 7-7Zm0 4.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z" />
                </svg>
                <span>India · Single Super Admin Node</span>
              </li>
            </ul>
          </div>

          {/* 3 Governance / Publishing / Monetization Columns */}
          {ADMIN_COLS.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <h2
                className="admin-grove-col-title tl-rise-in"
                style={{ animationDelay: col.stagger }}
              >
                {col.title}
              </h2>
              <ul className="admin-grove-links">
                {col.links.map((link, idx) => (
                  <li
                    key={link.label}
                    className="tl-rise-in"
                    style={{
                      animationDelay: `calc(${col.stagger} + ${(idx + 1) * 0.08}s)`,
                    }}
                  >
                    <Link href={link.href}>{link.label}</Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}

          {/* System Dispatch / Broadcast Form */}
          <div className="admin-grove-dispatch">
            <h2
              className="admin-grove-col-title tl-rise-in"
              style={{ animationDelay: "0.4s" }}
            >
              System Dispatch
            </h2>
            <p className="tl-rise-in" style={{ animationDelay: "0.48s" }}>
              Queue an internal platform announcement or digest audit report to your verified admin inbox.
            </p>
            <form
              onSubmit={handleDispatch}
              className="admin-grove-form tl-rise-in"
              style={{ animationDelay: "0.56s" }}
            >
              <label htmlFor="admin-dispatch-input" className="sr-only">
                Platform notice or email
              </label>
              <input
                id="admin-dispatch-input"
                type="text"
                value={dispatchNote}
                onChange={(e) => setDispatchNote(e.target.value)}
                placeholder="Send platform notice..."
                required
              />
              <button type="submit" aria-label="Send dispatch">
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M4 12h15M13 6l6 6-6 6" />
                </svg>
              </button>
            </form>
            {sent && (
              <p className="mt-2 text-xs font-semibold">
                Announcement queued to audit trail.
              </p>
            )}
          </div>
        </div>

        {/* Bottom Socials & Legal Bar */}
        <div className="admin-grove-bottom">
          <div className="admin-grove-socials">
            <a
              href="https://www.facebook.com/share/1BfRZteSrW/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="TrendingLines on Facebook"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.33-.04-1.56-.14-2.86-.14-2.72 0-4.64 1.66-4.64 4.7v2.8H7v4h3V22h4v-8.5Z" />
              </svg>
            </a>
            <a
              href="https://x.com/TrendingLinenew"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="TrendingLines on X"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.66l-5.21-6.82-5.97 6.82H1.67l7.73-8.84L1.25 2.25h6.83l4.71 6.23 5.45-6.23Zm-1.16 17.52h1.83L7.08 4.13H5.11l11.97 15.64Z" />
              </svg>
            </a>
            <a
              href="https://www.instagram.com/trendinglinesnews/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="TrendingLines on Instagram"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M7.5 2h9A5.5 5.5 0 0 1 22 7.5v9a5.5 5.5 0 0 1-5.5 5.5h-9A5.5 5.5 0 0 1 2 16.5v-9A5.5 5.5 0 0 1 7.5 2Zm0 2A3.5 3.5 0 0 0 4 7.5v9A3.5 3.5 0 0 0 7.5 20h9a3.5 3.5 0 0 0 3.5-3.5v-9A3.5 3.5 0 0 0 16.5 4h-9Zm9.75 1.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5ZM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z" />
              </svg>
            </a>
            <a
              href="https://www.linkedin.com/company/trending-lines/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="TrendingLines on LinkedIn"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M6.94 5a2 2 0 1 1-4-.01 2 2 0 0 1 4 .01ZM3 8.5h4V21H3V8.5Zm6.5 0h3.8v1.7h.05a4.18 4.18 0 0 1 3.76-2.06c4.02 0 4.76 2.65 4.76 6.09V21h-4v-5.73c0-1.37-.03-3.13-1.91-3.13-1.91 0-2.2 1.49-2.2 3.03V21h-4V8.5Z" />
              </svg>
            </a>
          </div>

          <nav className="admin-grove-legal" aria-label="Governance & Legal">
            <Link href="/admin/audit-logs">Immutable Audit Policy</Link>
            <Link href="/admin/moderation">Moderation &amp; Appeals</Link>
            <Link href="/admin/readers">DPDPA Retention Notice</Link>
          </nav>
        </div>
      </div>

      {/* Misty Layered Mountains, Lake & Gliding Cranes Ink Landscape Backdrop */}
      <div className="admin-grove-media" aria-hidden="true">
        <svg
          viewBox="0 0 1440 320"
          className="h-full w-full block"
          preserveAspectRatio="xMidYMax slice"
        >
          {/* Gliding Cranes */}
          <path
            d="M390 76 Q410 60 432 76 Q448 64 468 74 M495 92 Q512 78 530 90 Q544 82 560 90"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          {/* Distant Misty Ridge */}
          <path
            d="M0 240 L180 155 L340 205 L530 120 L740 210 L960 135 L1180 198 L1340 145 L1440 190 L1440 320 L0 320 Z"
            fill="currentColor"
            opacity="0.22"
          />
          {/* Closer Pine-Covered Outcrops */}
          <path
            d="M0 285 L140 215 L290 265 L490 245 L720 278 L940 240 L1180 268 L1360 208 L1440 245 L1440 320 L0 320 Z"
            fill="currentColor"
            opacity="0.38"
          />
          {/* Still Lake Reflections */}
          <line x1="220" y1="286" x2="620" y2="286" stroke="currentColor" strokeWidth="1.4" opacity="0.5" />
          <line x1="760" y1="296" x2="1180" y2="296" stroke="currentColor" strokeWidth="1.4" opacity="0.5" />
        </svg>
      </div>
    </footer>
  );
}
