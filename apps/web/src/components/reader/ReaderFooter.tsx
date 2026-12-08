"use client";

import * as React from "react";
import Link from "next/link";
import { apiClient, ApiClientError } from "@/lib/api-client";
import { CATEGORIES } from "@/lib/mock-data";

const FOOTER_VIDEO_SRC =
  "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260901_122529_931c22c8-8d2d-47c0-ad51-b97f56a91e42.mp4";
const FOOTER_POSTER_SRC =
  "https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/4f690bd1-881a-4192-82f2-d714d34c8fb9.png";

const READER_FOOTER_CSS = `
.tl-reader-footer {
  --ink: #175A67;
  --ink-soft: #2A707C;
  --cream: #EAE3DE;
  --max: 1440px;
  --fs-nav: clamp(.9rem, .55vw + .75rem, 1.02rem);
  --font-serif-brand: var(--font-display), "Cormorant Garamond", Georgia, serif;
  --font-sans-footer: var(--font-poppins), "Poppins", "Helvetica Neue", Arial, sans-serif;
  color-scheme: light;
  position: relative;
  isolation: isolate;
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  min-height: 100svh;
  overflow: hidden;
  overflow-wrap: break-word;
  background: var(--cream);
  color: var(--ink);
  font-family: var(--font-sans-footer);
  -webkit-text-size-adjust: 100%;
  padding:
    clamp(2.25rem, 4.5vh, 4rem)
    max(clamp(1.25rem, 4vw, 4.5rem), env(safe-area-inset-right))
    max(clamp(1.5rem, 3vh, 2.75rem), env(safe-area-inset-bottom))
    max(clamp(1.25rem, 4vw, 4.5rem), env(safe-area-inset-left));
}
.tl-reader-footer *, .tl-reader-footer *::before, .tl-reader-footer *::after {
  box-sizing: border-box;
}
.tl-reader-footer .footer-media {
  position: absolute;
  inset: 0;
  z-index: -2;
  pointer-events: none;
}
.tl-reader-footer .footer-bg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center bottom;
  pointer-events: none;
  animation: tl-fade-in 1.35s ease both;
}
.tl-reader-footer .footer-inner {
  position: relative;
  width: 100%;
  max-width: var(--max);
  margin: 0 auto;
  flex: 1;
  display: flex;
  flex-direction: column;
}
.tl-reader-footer .footer-grid {
  display: grid;
  align-items: start;
  gap: clamp(1.5rem, 3vw, 3.25rem);
  grid-template-columns: minmax(240px, 1.45fr) repeat(3, minmax(130px, .85fr)) minmax(260px, 1.25fr);
}
.tl-reader-footer .brand-lockup {
  display: flex;
  align-items: center;
  gap: clamp(.65rem, 1vw, 1rem);
  color: var(--ink);
  text-decoration: none;
}
.tl-reader-footer .brand-mark {
  width: clamp(52px, 4.4vw, 74px);
  height: auto;
  flex: none;
}
.tl-reader-footer .brand-name {
  font-family: var(--font-serif-brand);
  font-weight: 500;
  font-size: clamp(1.85rem, 2.5vw, 2.9rem);
  line-height: 1;
  margin: 0;
  color: var(--ink);
}
.tl-reader-footer .brand-blurb {
  margin: clamp(1.15rem, 2.4vh, 1.9rem) 0 0;
  max-width: 24ch;
  line-height: 1.62;
  font-size: var(--fs-nav);
  color: var(--ink);
}
.tl-reader-footer .contact-list {
  list-style: none;
  padding: 0;
  margin: clamp(1.15rem, 2.4vh, 1.9rem) 0 0;
  display: flex;
  flex-direction: column;
  gap: clamp(.6rem, 1.2vh, .95rem);
  font-size: var(--fs-nav);
}
.tl-reader-footer .contact-list li {
  display: flex;
  align-items: center;
  gap: .85rem;
}
.tl-reader-footer .contact-list svg {
  width: 19px;
  height: 19px;
  flex: none;
}
.tl-reader-footer .contact-list a {
  color: var(--ink);
  text-decoration: none;
}
.tl-reader-footer .contact-list a:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}
.tl-reader-footer .col-title {
  margin: 0 0 clamp(1.15rem, 2.4vh, 1.85rem);
  font-size: clamp(.95rem, .5vw + .8rem, 1.12rem);
  font-weight: 600;
  letter-spacing: .055em;
  text-transform: uppercase;
  color: var(--ink);
}
.tl-reader-footer .link-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: clamp(.62rem, 1.35vh, 1.05rem);
  font-size: var(--fs-nav);
}
.tl-reader-footer .link-list a {
  display: inline-block;
  color: var(--ink);
  text-decoration: none;
  transition: opacity .2s ease, transform .2s ease;
}
.tl-reader-footer .link-list a:hover {
  opacity: .62;
  transform: translateX(2px);
}
.tl-reader-footer .newsletter p {
  margin: 0 0 clamp(1rem, 2.2vh, 1.6rem);
  max-width: 32ch;
  line-height: 1.62;
  font-size: var(--fs-nav);
  color: var(--ink);
}
.tl-reader-footer .subscribe {
  display: flex;
  width: 100%;
  max-width: 380px;
  border: 1px solid var(--ink);
  background: rgba(255, 255, 255, .4);
}
.tl-reader-footer .subscribe input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  padding: .95rem 1.05rem;
  font-family: inherit;
  font-size: var(--fs-nav);
  color: var(--ink);
}
.tl-reader-footer .subscribe input::placeholder {
  color: var(--ink-soft);
  opacity: .85;
}
.tl-reader-footer .subscribe input:focus-visible {
  box-shadow: inset 0 0 0 2px rgba(23, 90, 103, .25);
}
.tl-reader-footer .subscribe button {
  width: clamp(56px, 4vw, 66px);
  border: 0;
  background: var(--ink);
  color: var(--cream);
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: background .2s ease;
}
.tl-reader-footer .subscribe button:hover {
  background: #0F454F;
}
.tl-reader-footer .subscribe button svg {
  width: 22px;
  height: 22px;
}
.tl-reader-footer .subscribe-note {
  margin-top: .65rem !important;
  font-size: .82rem !important;
  font-weight: 500;
  color: var(--ink);
}
.tl-reader-footer .footer-bottom {
  margin-top: auto;
  padding-top: clamp(2.5rem, 6vh, 4.5rem);
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  gap: 1.25rem 2rem;
  flex-wrap: wrap;
}
.tl-reader-footer .socials {
  display: flex;
  gap: clamp(.9rem, 1.5vw, 1.5rem);
}
.tl-reader-footer .socials a {
  display: inline-flex;
  color: var(--ink);
  transition: opacity .2s ease, transform .2s ease;
}
.tl-reader-footer .socials a:hover {
  opacity: .65;
  transform: translateY(-2px);
}
.tl-reader-footer .socials svg {
  width: 26px;
  height: 26px;
}
.tl-reader-footer .legal {
  display: flex;
  gap: clamp(1.15rem, 2.6vw, 3rem);
  flex-wrap: wrap;
  font-size: var(--fs-nav);
}
.tl-reader-footer .legal a {
  color: var(--ink);
  text-decoration: none;
}
.tl-reader-footer .legal a:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}

/* Entrance animations */
@keyframes tl-rise-in {
  from { opacity: 0; transform: translate3d(0, 14px, 0); }
  to { opacity: 1; transform: translate3d(0, 0, 0); }
}
@keyframes tl-fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
.tl-reader-footer .brand-lockup,
.tl-reader-footer .brand-blurb,
.tl-reader-footer .contact-list li,
.tl-reader-footer .col .col-title,
.tl-reader-footer .col .link-list li,
.tl-reader-footer .newsletter .col-title,
.tl-reader-footer .newsletter p,
.tl-reader-footer .subscribe,
.tl-reader-footer .socials a,
.tl-reader-footer .legal a {
  animation: tl-rise-in .72s cubic-bezier(.22, 1, .36, 1) both;
}
.tl-reader-footer .brand-lockup { animation-delay: .04s; }
.tl-reader-footer .brand-blurb { animation-delay: .12s; }
.tl-reader-footer .contact-list li:nth-child(1) { animation-delay: .2s; }
.tl-reader-footer .contact-list li:nth-child(2) { animation-delay: .28s; }
.tl-reader-footer .contact-list li:nth-child(3) { animation-delay: .36s; }
.tl-reader-footer .footer-grid > .col:nth-child(2) { --col-stagger: .16s; }
.tl-reader-footer .footer-grid > .col:nth-child(3) { --col-stagger: .24s; }
.tl-reader-footer .footer-grid > .col:nth-child(4) { --col-stagger: .32s; }
.tl-reader-footer .col .col-title { animation-delay: var(--col-stagger, .2s); }
.tl-reader-footer .col .link-list li:nth-child(1) { animation-delay: calc(var(--col-stagger, .2s) + .08s); }
.tl-reader-footer .col .link-list li:nth-child(2) { animation-delay: calc(var(--col-stagger, .2s) + .16s); }
.tl-reader-footer .col .link-list li:nth-child(3) { animation-delay: calc(var(--col-stagger, .2s) + .24s); }
.tl-reader-footer .col .link-list li:nth-child(4) { animation-delay: calc(var(--col-stagger, .2s) + .32s); }
.tl-reader-footer .col .link-list li:nth-child(5) { animation-delay: calc(var(--col-stagger, .2s) + .40s); }
.tl-reader-footer .col .link-list li:nth-child(6) { animation-delay: calc(var(--col-stagger, .2s) + .48s); }
.tl-reader-footer .newsletter .col-title { animation-delay: .4s; }
.tl-reader-footer .newsletter p { animation-delay: .48s; }
.tl-reader-footer .subscribe { animation-delay: .56s; }
.tl-reader-footer .socials a:nth-child(1) { animation-delay: .64s; }
.tl-reader-footer .socials a:nth-child(2) { animation-delay: .70s; }
.tl-reader-footer .socials a:nth-child(3) { animation-delay: .76s; }
.tl-reader-footer .socials a:nth-child(4) { animation-delay: .82s; }
.tl-reader-footer .legal a:nth-child(1) { animation-delay: .70s; }
.tl-reader-footer .legal a:nth-child(2) { animation-delay: .78s; }
.tl-reader-footer .legal a:nth-child(3) { animation-delay: .86s; }

/* Responsive breakpoints */
@media (max-width: 1100px) {
  .tl-reader-footer .footer-grid {
    grid-template-columns: 1fr 1fr 1fr;
    row-gap: clamp(2rem, 4vh, 2.75rem);
  }
  .tl-reader-footer .brand,
  .tl-reader-footer .newsletter {
    grid-column: 1 / -1;
  }
  .tl-reader-footer .brand-blurb {
    max-width: 42ch;
  }
  .tl-reader-footer .footer-media::after {
    content: "";
    position: absolute;
    left: 0;
    right: 0;
    top: 0;
    height: clamp(52px, 16vw, 120px);
    pointer-events: none;
    z-index: 1;
    background: linear-gradient(to bottom, #EAE3DE 0%, rgba(234, 227, 222, .65) 38%, rgba(234, 227, 222, 0) 100%);
  }
}

@media (max-width: 720px) {
  .tl-reader-footer {
    height: auto;
    min-height: 100svh;
    padding-right: 0;
    padding-bottom: 0;
    padding-left: 0;
    overflow-x: hidden;
    overflow-y: visible;
  }
  .tl-reader-footer .footer-inner {
    order: 0;
    padding-right: max(clamp(1.25rem, 4vw, 4.5rem), env(safe-area-inset-right));
    padding-left: max(clamp(1.25rem, 4vw, 4.5rem), env(safe-area-inset-left));
    padding-bottom: clamp(1.25rem, 3vh, 2rem);
  }
  .tl-reader-footer .footer-media {
    position: relative;
    inset: auto;
    order: 1;
    flex-shrink: 0;
    width: 100%;
    height: auto;
    margin-top: auto;
    z-index: 0;
  }
  .tl-reader-footer .footer-bg {
    position: relative;
    inset: auto;
    width: 100%;
    height: auto;
    max-width: 100%;
    object-fit: contain;
    object-position: center bottom;
    transform: none;
    display: block;
  }
  .tl-reader-footer .footer-grid {
    grid-template-columns: 1fr 1fr;
    gap: clamp(1.75rem, 5vw, 2.25rem);
  }
  .tl-reader-footer .brand-blurb {
    max-width: 34ch;
  }
  .tl-reader-footer .footer-bottom {
    flex-direction: column;
    align-items: flex-start;
    gap: 1.5rem;
    padding-top: clamp(2rem, 7vh, 3rem);
    padding-bottom: clamp(1.25rem, 3vh, 2rem);
  }
  .tl-reader-footer .legal {
    gap: 1.1rem 1.5rem;
  }
  .tl-reader-footer .link-list { gap: .2rem; }
  .tl-reader-footer .link-list a { padding: .55rem 0; }
  .tl-reader-footer .contact-list { gap: .25rem; }
  .tl-reader-footer .contact-list a,
  .tl-reader-footer .contact-list span { padding: .4rem 0; }
  .tl-reader-footer .legal a { padding: .45rem 0; }
  .tl-reader-footer .socials a { padding: .3rem; margin: -.3rem; }
  .tl-reader-footer .socials svg { width: 28px; height: 28px; }
  .tl-reader-footer .subscribe input { font-size: 16px; padding: 1rem 1.05rem; }
}

@media (max-width: 440px) {
  .tl-reader-footer {
    --fs-nav: .92rem;
  }
  .tl-reader-footer .footer-grid {
    gap: 1.35rem 1.25rem;
  }
  .tl-reader-footer .col-title {
    margin-bottom: .85rem;
  }
  .tl-reader-footer .brand-blurb,
  .tl-reader-footer .newsletter p {
    max-width: none;
  }
  .tl-reader-footer .subscribe {
    max-width: none;
  }
}

@media (max-width: 359px) {
  .tl-reader-footer .footer-grid {
    grid-template-columns: 1fr;
  }
}

@media (min-width: 721px) and (max-width: 1100px) {
  .tl-reader-footer {
    height: auto;
    min-height: 100svh;
    padding-right: 0;
    padding-bottom: 0;
    padding-left: 0;
    overflow-x: hidden;
    overflow-y: visible;
  }
  .tl-reader-footer .footer-inner {
    order: 0;
    padding-right: max(clamp(1.25rem, 4vw, 4.5rem), env(safe-area-inset-right));
    padding-left: max(clamp(1.25rem, 4vw, 4.5rem), env(safe-area-inset-left));
    padding-bottom: clamp(1.25rem, 3vh, 2rem);
  }
  .tl-reader-footer .footer-media {
    position: relative;
    inset: auto;
    order: 1;
    flex-shrink: 0;
    width: 100%;
    height: auto;
    margin-top: auto;
    z-index: 0;
  }
  .tl-reader-footer .footer-bg {
    position: relative;
    inset: auto;
    width: 100%;
    height: auto;
    max-width: 100%;
    object-fit: contain;
    object-position: center bottom;
    transform: none;
    display: block;
  }
}

@media (prefers-reduced-motion: reduce) {
  .tl-reader-footer .footer-bg {
    display: none;
    animation: none;
  }
  .tl-reader-footer {
    background-color: #EAE3DE;
    background-image: url('${FOOTER_POSTER_SRC}');
    background-position: center bottom;
    background-size: cover;
    background-repeat: no-repeat;
  }
  .tl-reader-footer .footer-media::after {
    content: none;
  }
  .tl-reader-footer .brand-lockup,
  .tl-reader-footer .brand-blurb,
  .tl-reader-footer .contact-list li,
  .tl-reader-footer .col .col-title,
  .tl-reader-footer .col .link-list li,
  .tl-reader-footer .newsletter .col-title,
  .tl-reader-footer .newsletter p,
  .tl-reader-footer .subscribe,
  .tl-reader-footer .socials a,
  .tl-reader-footer .legal a {
    animation: none;
  }
  .tl-reader-footer .link-list a:hover,
  .tl-reader-footer .socials a:hover {
    transform: none;
  }
}
@media (prefers-reduced-motion: reduce) and (max-width: 1100px) {
  .tl-reader-footer {
    background-size: 100% auto;
  }
}
`;

export function ReaderFooter() {
  const [email, setEmail] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [subscribeNote, setSubscribeNote] = React.useState<string | null>(null);
  const videoRef = React.useRef<HTMLVideoElement>(null);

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

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = email.trim();
    if (!cleaned) return;
    setSubmitting(true);
    setSubscribeNote(null);
    try {
      const res = await apiClient.newsletter.subscribe(cleaned);
      setSubscribeNote(
        res.alreadySubscribed
          ? "You are already subscribed to The Letter briefings."
          : "Subscribed — look for our next curated dispatch in your inbox.",
      );
      setEmail("");
    } catch (err) {
      setSubscribeNote(
        err instanceof ApiClientError
          ? err.message
          : "Could not complete subscription right now.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="tl-reader-footer">
      <style>{READER_FOOTER_CSS}</style>

      <div className="footer-media" aria-hidden="true">
        <video
          ref={videoRef}
          className="footer-bg"
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          poster={FOOTER_POSTER_SRC}
        >
          <source src={FOOTER_VIDEO_SRC} type="video/mp4" />
        </video>
      </div>

      <div className="footer-inner">
        <div className="footer-grid">
          {/* Brand Column */}
          <div className="brand">
            <Link href="/" className="brand-lockup" aria-label="TrendingLines home">
              <svg
                className="brand-mark"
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
              <p className="brand-name">TrendingLines</p>
            </Link>

            <p className="brand-blurb">
              Independent journalism, real-time briefings, and creator-led analysis crafted with clarity
            </p>

            <ul className="contact-list">
              <li>
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2Zm0 4-8 5-8-5V6l8 5 8-5v2Z" />
                </svg>
                <a href="mailto:contact@trendinglines.com">contact@trendinglines.com</a>
              </li>
              <li>
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.01-.24c1.12.37 2.33.57 3.58.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.61 21 3 13.39 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.46.57 3.58a1 1 0 0 1-.25 1.01l-2.2 2.2Z" />
                </svg>
                <a href="tel:+919852943905">+91 9852943905</a>
              </li>
              <li>
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z" />
                </svg>
                <span>India</span>
              </li>
            </ul>
          </div>

          {/* Column 1: Sections */}
          <nav className="col" aria-label="Sections">
            <h2 className="col-title">Sections</h2>
            <ul className="link-list">
              {CATEGORIES.slice(0, 6).map((cat) => (
                <li key={cat.id}>
                  <Link href={`/categories/${cat.slug}`}>{cat.name}</Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Column 2: Editorial */}
          <nav className="col" aria-label="Editorial">
            <h2 className="col-title">Editorial</h2>
            <ul className="link-list">
              <li>
                <Link href="/search">Search Archive</Link>
              </li>
              <li>
                <Link href="/categories/arts-culture">Arts &amp; Culture</Link>
              </li>
              <li>
                <Link href="/editorial-policy">Editorial Policy</Link>
              </li>
              <li>
                <a href="/rss.xml">RSS Feed</a>
              </li>
              <li>
                <Link href="/auditor/login">Auditor Studio</Link>
              </li>
              <li>
                <Link href="/admin/login">Admin Console</Link>
              </li>
            </ul>
          </nav>

          {/* Column 3: Reader Care */}
          <nav className="col" aria-label="Care and service">
            <h2 className="col-title">Care &amp; Service</h2>
            <ul className="link-list">
              <li>
                <Link href="/account">Manage Topics</Link>
              </li>
              <li>
                <Link href="/login">Reader Sign In</Link>
              </li>
              <li>
                <Link href="/register">Create Account</Link>
              </li>
              <li>
                <Link href="/portal">Newsroom Staff Portal</Link>
              </li>
            </ul>
          </nav>

          {/* Column 4: The Letter */}
          <div className="newsletter">
            <h2 className="col-title">The Letter</h2>
            <p>
              Sign up for deduplicated dispatches, investigative essays &amp; weekly briefings.
            </p>
            <form className="subscribe" onSubmit={handleSubscribe}>
              <label htmlFor="nl-email" className="sr-only">
                Email address
              </label>
              <input
                id="nl-email"
                type="email"
                name="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Leave your email"
                autoComplete="email"
                required
              />
              <button type="submit" disabled={submitting} aria-label="Subscribe">
                <svg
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
            {subscribeNote && <p className="subscribe-note">{subscribeNote}</p>}
          </div>
        </div>

        <div className="footer-bottom">
          <div className="socials">
            <a
              aria-label="TrendingLines on X"
              href="https://x.com/TrendingLinenew"
              target="_blank"
              rel="noopener noreferrer"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M22.46 6c-.77.35-1.6.58-2.46.69.88-.53 1.56-1.37 1.88-2.38-.83.5-1.75.85-2.72 1.05C18.37 4.5 17.26 4 16 4c-2.35 0-4.27 1.92-4.27 4.29 0 .34.04.67.11.98C8.28 9.09 5.11 7.38 3 4.79c-.37.63-.58 1.37-.58 2.15 0 1.49.75 2.81 1.91 3.56-.71 0-1.37-.2-1.95-.5v.03c0 2.08 1.48 3.82 3.44 4.21a4.22 4.22 0 0 1-1.93.07 4.28 4.28 0 0 0 4 2.98 8.521 8.521 0 0 1-5.33 1.84c-.34 0-.68-.02-1.02-.06C3.44 20.29 5.7 21 8.12 21 16 21 20.33 14.46 20.33 8.79c0-.19 0-.37-.01-.56.84-.6 1.56-1.36 2.14-2.23Z" />
              </svg>
            </a>
            <a
              aria-label="TrendingLines on LinkedIn"
              href="https://www.linkedin.com/company/trending-lines/"
              target="_blank"
              rel="noopener noreferrer"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77Z" />
              </svg>
            </a>
            <a
              aria-label="TrendingLines on Instagram"
              href="https://www.instagram.com/trendinglinesnews/"
              target="_blank"
              rel="noopener noreferrer"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2Zm-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6Zm9.65 1.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5ZM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z" />
              </svg>
            </a>
            <a
              aria-label="TrendingLines on YouTube"
              href="http://www.youtube.com/@TrendingLinesNews"
              target="_blank"
              rel="noopener noreferrer"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M23.5 6.2a3 3 0 0 0-2.12-2.12C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.38.58A3 3 0 0 0 .5 6.2 31.3 31.3 0 0 0 0 12a31.3 31.3 0 0 0 .5 5.8 3 3 0 0 0 2.12 2.12c1.88.58 9.38.58 9.38.58s7.5 0 9.38-.58a3 3 0 0 0 2.12-2.12A31.3 31.3 0 0 0 24 12a31.3 31.3 0 0 0-.5-5.8ZM9.6 15.6V8.4L15.9 12l-6.3 3.6Z" />
              </svg>
            </a>
          </div>

          <nav className="legal" aria-label="Legal">
            <Link href="/privacy">Privacy Notice</Link>
            <Link href="/terms">Terms &amp; Policies</Link>
            <Link href="/portal">Editorial Staff</Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
