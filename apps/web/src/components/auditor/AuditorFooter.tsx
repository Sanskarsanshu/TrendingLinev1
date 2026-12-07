"use client";

import Link from "next/link";

const AUDITOR_LINKS = [
  { label: "Dashboard", href: "/auditor/dashboard" },
  { label: "Articles", href: "/auditor/articles" },
  { label: "New Draft", href: "/auditor/articles/new" },
  { label: "Scheduled", href: "/auditor/articles?status=SCHEDULED" },
  { label: "Comments", href: "/auditor/comments" },
  { label: "Escalations", href: "/auditor/comments?tab=escalations" },
  { label: "Analytics", href: "/auditor/dashboard#analytics" },
  { label: "Guidelines", href: "/auditor/dashboard#guidelines" },
] as const;

/**
 * Signature Meridian-Inspired Editorial Footer (adapted from UserSideheader.md)
 * Strictly scoped to the Auditor Editorial Studio (/auditor/*) ONLY.
 */
export function AuditorFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="auditor-meridian-footer relative w-full overflow-hidden border-t border-[var(--studio-ink)]/12 bg-[var(--studio-paper)] text-[var(--studio-ink)] isolate">
      <style>{`
        .auditor-meridian-content {
          position: relative;
          z-index: 2;
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          padding: clamp(28px, 3vw, 44px) 16px 0;
        }
        .auditor-meridian-mark {
          width: clamp(44px, 4.1vw, 54px);
          height: auto;
          color: var(--studio-ink);
          display: block;
        }
        .auditor-meridian-brand {
          margin: clamp(8px, 0.9vw, 12px) 0 0;
          font-family: var(--font-serif), Georgia, "Times New Roman", serif;
          font-weight: 600;
          font-variation-settings: "opsz" 72;
          font-size: clamp(32px, 3.3vw, 44px);
          line-height: 1;
          letter-spacing: -0.015em;
          color: var(--studio-ink);
        }
        .auditor-meridian-tagline {
          margin: clamp(12px, 1.3vw, 16px) 0 0;
          font-size: clamp(13.5px, 1.05vw, 15px);
          line-height: 1.5;
          color: var(--studio-ink-soft);
          max-width: 44em;
        }
        .auditor-meridian-nav {
          margin-top: clamp(22px, 2.6vw, 34px);
          width: 100%;
        }
        .auditor-meridian-nav ul {
          list-style: none;
          margin: 0;
          padding: 0;
          display: flex;
          flex-wrap: wrap;
          justify-content: center;
          align-items: center;
          row-gap: 10px;
        }
        .auditor-meridian-nav li {
          display: flex;
          align-items: center;
        }
        .auditor-meridian-nav li + li::before {
          content: "";
          width: 4px;
          height: 4px;
          border-radius: 50%;
          background: var(--studio-ink);
          margin: 0 clamp(14px, 1.6vw, 22px);
          flex: none;
          opacity: 0.7;
        }
        .auditor-meridian-nav a {
          position: relative;
          color: var(--studio-ink);
          text-decoration: none;
          font-size: clamp(13.5px, 1.05vw, 15px);
          font-weight: 500;
          padding: 4px 0;
          transition: color 0.2s ease;
        }
        .auditor-meridian-nav a::after {
          content: "";
          position: absolute;
          left: 0;
          right: 0;
          bottom: 0;
          height: 1px;
          background: currentColor;
          transform: scaleX(0);
          transform-origin: left;
          transition: transform 0.3s ease;
        }
        .auditor-meridian-nav a:hover::after,
        .auditor-meridian-nav a:focus-visible::after {
          transform: scaleX(1);
        }
        .auditor-meridian-nav a:focus-visible {
          outline: 2px solid var(--studio-ink);
          outline-offset: 4px;
          border-radius: 2px;
        }
        .auditor-meridian-copy {
          margin: clamp(18px, 2vw, 26px) 0 0;
          font-size: 11.5px;
          color: var(--studio-muted);
          letter-spacing: 0.01em;
        }
        .auditor-meridian-viaduct {
          position: relative;
          z-index: 1;
          margin-top: clamp(14px, 2vw, 26px);
          width: 100%;
          pointer-events: none;
          user-select: none;
          opacity: 0.86;
        }
        @keyframes auditor-coach-cross {
          0% {
            transform: translateX(-180px);
            opacity: 0;
          }
          8% {
            opacity: 1;
          }
          92% {
            opacity: 1;
          }
          100% {
            transform: translateX(1520px);
            opacity: 0;
          }
        }
        .auditor-coach-group {
          animation: auditor-coach-cross 22s linear infinite;
        }
        @media (max-width: 900px) {
          .auditor-meridian-nav ul {
            display: grid;
            grid-template-columns: repeat(4, minmax(0, 1fr));
            column-gap: 16px;
            row-gap: 4px;
            max-width: 560px;
            margin: 0 auto;
          }
          .auditor-meridian-nav li {
            justify-content: center;
          }
          .auditor-meridian-nav li + li::before {
            display: none;
          }
          .auditor-meridian-nav a {
            padding: 8px 4px;
            font-size: 14.5px;
          }
        }
        @media (max-width: 600px) {
          .auditor-meridian-nav ul {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            max-width: 320px;
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .auditor-meridian-nav a::after {
            transition: none;
          }
          .auditor-coach-group {
            animation: none;
            transform: translateX(620px);
            opacity: 1;
          }
        }
      `}</style>

      <div className="auditor-meridian-content">
        {/* Exact 8-point Double-Ring Compass Rose SVG */}
        <svg
          className="auditor-meridian-mark"
          viewBox="0 0 64 64"
          role="img"
          aria-label="TrendingLines Studio compass"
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
            strokeWidth="0.8"
            opacity="0.5"
          />
          <g fill="currentColor" opacity="0.85">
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
            fill="var(--studio-paper)"
            stroke="currentColor"
            strokeWidth="1"
          />
        </svg>

        <p className="auditor-meridian-brand">
          <Link href="/auditor/dashboard" aria-label="TrendingLines Auditor Studio">
            trendinglines
          </Link>
        </p>

        <p className="auditor-meridian-tagline">
          The scenic route to verified stories. Draft, review, and publish from desk to desk.
        </p>

        <nav className="auditor-meridian-nav" aria-label="Auditor studio footer">
          <ul>
            {AUDITOR_LINKS.map((item) => (
              <li key={item.label}>
                <Link href={item.href}>{item.label}</Link>
              </li>
            ))}
          </ul>
        </nav>

        <p className="auditor-meridian-copy">
          © {year} TrendingLines Editorial Studio · Scoped Auditor Workspace.
        </p>
      </div>

      {/* Engraved Stone Viaduct Bridge & Dispatch Coach Vector Illustration */}
      <div className="auditor-meridian-viaduct" aria-hidden="true">
        <svg
          viewBox="0 0 1440 175"
          className="block h-28 sm:h-36 w-full"
          preserveAspectRatio="xMidYMax slice"
        >
          {/* Animated / Static Dispatch Carriage */}
          <g className="auditor-coach-group" fill="currentColor" stroke="currentColor">
            {/* Carriage Body */}
            <rect x="0" y="34" width="38" height="20" rx="3" fill="none" strokeWidth="1.7" />
            <path d="M6 34 L10 26 H30 L34 34" fill="none" strokeWidth="1.4" />
            <line x1="15" y1="34" x2="15" y2="54" strokeWidth="1.1" />
            <line x1="25" y1="34" x2="25" y2="54" strokeWidth="1.1" />
            {/* Wheels */}
            <circle cx="9" cy="57" r="6" fill="var(--studio-paper)" strokeWidth="1.7" />
            <circle cx="30" cy="57" r="6" fill="var(--studio-paper)" strokeWidth="1.7" />
            {/* Harness & Trotting Horses */}
            <line x1="38" y1="49" x2="72" y2="49" strokeWidth="1.2" />
            <path d="M52 49 C56 41, 65 40, 70 46 L76 38 L80 42 L74 52 L77 62 M65 51 L63 62 M56 51 L52 62" fill="none" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M72 48 C76 40, 85 39, 90 45 L96 37 L100 41 L94 51 L97 62 M85 50 L83 62 M76 50 L72 62" fill="none" strokeWidth="1.6" strokeLinecap="round" />
            {/* Trailing Ink Dust */}
            <path d="M-6 61 Q-22 57 -34 61 M-14 56 Q-28 53 -40 57" fill="none" strokeWidth="1" opacity="0.45" />
          </g>

          {/* Viaduct Deck & Parapet */}
          <line x1="0" y1="64" x2="1440" y2="64" stroke="currentColor" strokeWidth="2.2" />
          <line x1="0" y1="71" x2="1440" y2="71" stroke="currentColor" strokeWidth="1.2" />
          <line x1="0" y1="76" x2="1440" y2="76" stroke="currentColor" strokeWidth="0.9" strokeDasharray="6 6" opacity="0.7" />

          {/* Arched Viaduct Spans & Engraved Masonry Piers */}
          {Array.from({ length: 9 }).map((_, i) => {
            const x = i * 160;
            return (
              <g key={i} stroke="currentColor" fill="none">
                <path
                  d={`M ${x + 14} 175 V 118 A 66 44 0 0 1 ${x + 146} 118 V 175`}
                  strokeWidth="1.8"
                />
                <path
                  d={`M ${x + 22} 175 V 120 A 58 38 0 0 1 ${x + 138} 120 V 175`}
                  strokeWidth="0.9"
                  opacity="0.55"
                />
                {/* Vertical hatching along pier */}
                <line x1={x + 5} y1="76" x2={x + 5} y2="175" strokeWidth="1.1" opacity="0.65" />
                <line x1={x + 10} y1="84" x2={x + 10} y2="175" strokeWidth="0.8" opacity="0.4" />
                <line x1={x + 155} y1="76" x2={x + 155} y2="175" strokeWidth="1.1" opacity="0.65" />
              </g>
            );
          })}

          {/* Riverbank Ground Line */}
          <path
            d="M0 172 Q240 164 480 171 T960 170 T1440 172"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            opacity="0.7"
          />
        </svg>
      </div>
    </footer>
  );
}
