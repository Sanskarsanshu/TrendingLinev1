"use client";

import * as React from "react";
import Link from "next/link";
import {
  AnimatePresence,
  MotionConfig,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
} from "motion/react";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BookOpen,
  Check,
  Clock,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Flag,
  LayoutGrid,
  LogOut,
  MessageSquareWarning,
  Moon,
  PenSquare,
  Search,
  Send,
  Settings,
  Sun,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/components/shared/AuthProvider";
import {
  CORBEL_STYLE,
  CorbelAvatar,
  CorbelCount,
  CorbelDelta,
  CorbelGauge,
  CorbelInfoDot,
  CorbelLand,
  CorbelOdometer,
  CorbelPalettePicker,
  CorbelPillTabs,
  CorbelRiseTitle,
  CorbelSegmented,
  CorbelSheet,
  CorbelSwitch,
  type CorbelPalette,
  type CorbelTheme,
  type PillItem,
} from "@/components/ui/corbel-sales-dashboard";
import { apiClient } from "@/lib/api-client";
import {
  ARTICLES,
  AUDITOR_KANBAN_ITEMS,
  COMMENTS_FIXTURE,
  type CommentFixture,
} from "@/lib/mock-data";

type StudioView = "overview" | "articles" | "comments" | "settings";
type EditorialScope = "all" | "technology" | "science";
type PipelineStage = "DRAFT" | "IN_REVIEW" | "SCHEDULED" | "PUBLISHED";

const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const IN_OUT: [number, number, number, number] = [0.65, 0, 0.35, 1];
const BACK: [number, number, number, number] = [0.22, 1, 0.36, 1];

const YEAR = 2026;
const CUR_MONTH = 9;
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const MONTHLY_READS: Record<
  "technology" | "science",
  Record<"cur" | "prev", number[]>
> = {
  technology: {
    cur: [24.2, 27.8, 31.4, 29.5, 35.1, 41.2, 38.6, 36.4, 44.8, 49.6, 52.0, 56.4],
    prev: [18.1, 20.4, 23.0, 21.8, 25.4, 29.2, 27.1, 26.0, 31.2, 33.8, 36.5, 41.0],
  },
  science: {
    cur: [14.5, 16.2, 18.8, 17.4, 21.0, 24.8, 23.2, 22.1, 27.4, 36.7, 38.5, 41.2],
    prev: [11.2, 12.6, 14.0, 13.5, 15.8, 18.1, 17.4, 16.9, 20.4, 24.5, 26.1, 29.8],
  },
};

function getMonthlyReads(scope: EditorialScope, year: "cur" | "prev"): number[] {
  if (scope !== "all") return MONTHLY_READS[scope][year].slice();
  return MONTHLY_READS.technology[year].map(
    (v, i) => +(v + (MONTHLY_READS.science[year][i] ?? 0)).toFixed(1),
  );
}

const SCOPE_KPI: Record<
  EditorialScope,
  {
    views: number;
    viewsD: number;
    published: number;
    publishedD: number;
    targetQuota: number;
    engagement: number;
    engagementD: number;
    score: number;
    scoreD: number;
    note: [string, string];
  }
> = {
  all: {
    views: 86340,
    viewsD: 0.164,
    published: 31,
    publishedD: 0.148,
    targetQuota: 36,
    engagement: 0.068,
    engagementD: 0.011,
    score: 88,
    scoreD: 4,
    note: [
      "Strong editorial velocity",
      "Both Technology and Science beat last month's readership benchmarks.",
    ],
  },
  technology: {
    views: 49620,
    viewsD: 0.192,
    published: 19,
    publishedD: 0.18,
    targetQuota: 22,
    engagement: 0.074,
    engagementD: 0.014,
    score: 92,
    scoreD: 6,
    note: [
      "Technology leads engagement",
      "AI systems and zero-trust explainers drove 64% of subscriber alerts.",
    ],
  },
  science: {
    views: 36720,
    viewsD: 0.118,
    published: 12,
    publishedD: 0.09,
    targetQuota: 14,
    engagement: 0.059,
    engagementD: 0.006,
    score: 81,
    scoreD: 2,
    note: [
      "Science depth steady",
      "Longform energy and orbital research essays maintain high completion.",
    ],
  },
};

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DAYPARTS = ["12 AM – 8 AM", "8 AM – 12 PM", "12 PM – 4 PM", "4 PM – 12 AM"];
const DAYPART_SHORT = ["12–8a", "8a–12p", "12–4p", "4p–12a"];
const VISIT_HEAT: Record<"technology" | "science", number[][]> = {
  technology: [
    [1400, 1320, 1480, 1620, 1790, 2100, 1950],
    [4800, 4400, 5100, 4900, 4500, 6200, 6800],
    [5900, 5600, 6200, 6800, 6400, 7900, 8400],
    [8100, 7700, 8800, 8400, 7100, 5800, 7600],
  ],
  science: [
    [820, 780, 910, 960, 1020, 1340, 1280],
    [2900, 2700, 3100, 3250, 3050, 4300, 4600],
    [3600, 3450, 3900, 4200, 3950, 5100, 5350],
    [4400, 4150, 4750, 4600, 4100, 3800, 4300],
  ],
};

function getHeat(scope: EditorialScope) {
  if (scope !== "all") return VISIT_HEAT[scope];
  return VISIT_HEAT.technology.map((r, i) =>
    r.map((v, j) => v + (VISIT_HEAT.science[i]?.[j] ?? 0)),
  );
}

function getAudienceSplit(scope: EditorialScope) {
  if (scope === "technology") {
    return {
      total: 124600,
      delta: 0.148,
      label: "Technology audience",
      parts: [
        { label: "Category subs", value: 64200 },
        { label: "Organic search", value: 39800 },
        { label: "Creator follows", value: 20600 },
      ],
    };
  }
  if (scope === "science") {
    return {
      total: 72400,
      delta: 0.092,
      label: "Science audience",
      parts: [
        { label: "Category subs", value: 36100 },
        { label: "Organic search", value: 24900 },
        { label: "Creator follows", value: 11400 },
      ],
    };
  }
  return {
    total: 197000,
    delta: 0.126,
    label: "Total reader visits",
    parts: [
      { label: "Category subs", value: 100300 },
      { label: "Organic search", value: 64700 },
      { label: "Creator follows", value: 32000 },
    ],
  };
}

interface StudioArticleRow {
  id: string;
  title: string;
  slug: string;
  categorySlug: string;
  categoryName: string;
  status: PipelineStage;
  views: number;
  wordCount: number;
  updatedLabel: string;
  scheduledLabel?: string;
}

const STAGE_FLOW: PipelineStage[] = [
  "DRAFT",
  "IN_REVIEW",
  "SCHEDULED",
  "PUBLISHED",
];
const STAGE_LABEL: Record<PipelineStage, string> = {
  DRAFT: "Draft",
  IN_REVIEW: "In review",
  SCHEDULED: "Scheduled",
  PUBLISHED: "Published",
};
const STAGE_DOT: Record<PipelineStage, string> = {
  DRAFT: "var(--cb-faint)",
  IN_REVIEW: "var(--cb-warn)",
  SCHEDULED: "var(--cb-sea)",
  PUBLISHED: "var(--cb-up)",
};

const FALLBACK_ARTICLES: StudioArticleRow[] = [
  ...AUDITOR_KANBAN_ITEMS.map((kb, idx) => ({
    id: kb.id,
    title: kb.title,
    slug: ARTICLES[idx % ARTICLES.length]!.slug,
    categorySlug: kb.category.toLowerCase(),
    categoryName: kb.category,
    status: kb.status,
    views: kb.status === "PUBLISHED" ? 14200 + idx * 1850 : 0,
    wordCount: kb.wordCount,
    updatedLabel: kb.updatedAgo,
    scheduledLabel: kb.scheduledLabel,
  })),
  ...ARTICLES.slice(0, 4).map((a) => ({
    id: a.id,
    title: a.title,
    slug: a.slug,
    categorySlug: a.categorySlug,
    categoryName: a.categoryName,
    status: "PUBLISHED" as PipelineStage,
    views: a.views,
    wordCount: a.readTimeMinutes * 220,
    updatedLabel: a.publishedAt,
  })),
];

const num = (n: number) => Math.round(n).toLocaleString("en-US");
const pct = (n: number, d = 1) => `${(n * 100).toFixed(d)}%`;
const fillY = (v: number, max: number) => (1 - Math.min(1, v / max)) * 100;
const initialsOf = (name: string) =>
  name
    .replace(/&/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join("");

function StudioMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M4.5 3.5h15v4.2h-4.6v4.4h-4.4v4.4H6.6v4h-2.1z"
        fill="currentColor"
      />
    </svg>
  );
}

function StudioKpiTile({
  i,
  tone,
  label,
  tip,
  value,
  format,
  delta,
  points,
  more,
  onMore,
  children,
}: {
  i: number;
  tone: "sky" | "mint" | "lemon" | "coral";
  label: string;
  tip: string;
  value: number;
  format: (n: number) => string;
  delta: number;
  points?: boolean;
  more: string;
  onMore: () => void;
  children: React.ReactNode;
}) {
  return (
    <motion.article
      className={`cb-tile cb-${tone} grid min-w-0 gap-3 px-5 pb-4 pt-[18px] max-sm:gap-2 max-sm:p-3.5`}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: BACK, delay: 0.27 + i * 0.08 }}
      whileHover={{ y: -3, transition: { duration: 0.45, ease: BACK } }}
    >
      <h2 className="cb-muted flex items-center gap-1.5 text-[12.5px] font-semibold">
        {label} <CorbelInfoDot text={tip} />
      </h2>
      <div className="flex items-end justify-between gap-3">
        <div className="grid min-w-0 gap-2">
          <p className="whitespace-nowrap text-[26px] font-semibold leading-[1.1] tracking-[-0.025em] max-sm:text-[22px]">
            <CorbelCount value={value} format={format} duration={1.3} delay={0.45} />
          </p>
          <p className="cb-faint flex flex-wrap items-center gap-1.5 text-[12.5px]">
            <CorbelDelta v={delta} points={points} />
            <span className="max-sm:hidden">vs last month</span>
          </p>
        </div>
        <div
          className="flex h-11 w-[84px] flex-none items-end justify-end max-sm:hidden"
          aria-hidden="true"
        >
          {children}
        </div>
      </div>
      <button
        type="button"
        onClick={onMore}
        className="cb-muted inline-flex w-full items-center gap-1.5 border-t border-dashed border-[var(--cb-line-2)] pt-2.5 text-left text-[12.5px] font-semibold underline decoration-[var(--cb-line-2)] underline-offset-[3px] hover:decoration-current max-sm:text-xs"
      >
        {more}
      </button>
    </motion.article>
  );
}

function ReadershipChart({ scope }: { scope: EditorialScope }) {
  const [year, setYear] = React.useState<"cur" | "prev">("cur");
  const [pinned, setPinned] = React.useState(CUR_MONTH);
  const [shown, setShown] = React.useState(CUR_MONTH);
  const [capKey, setCapKey] = React.useState(0);
  const [entered, setEntered] = React.useState(false);
  const plotRef = React.useRef<HTMLDivElement>(null);
  const [plotH, setPlotH] = React.useState(238);
  const colsRef = React.useRef<HTMLDivElement>(null);
  const btns = React.useRef<(HTMLButtonElement | null)[]>([]);
  const reduce = useReducedMotion();

  React.useEffect(() => {
    const el = plotRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      if (e) setPlotH(e.contentRect.height || 238);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  React.useEffect(() => {
    const t = window.setTimeout(() => setEntered(true), reduce ? 0 : 1500);
    return () => window.clearTimeout(t);
  }, [reduce]);

  const data = getMonthlyReads(scope, year);
  const prev = getMonthlyReads(scope, "prev");
  const cur = getMonthlyReads(scope, "cur");
  const top = Math.max(...data, ...prev) * 1.05;
  const step = [10, 15, 20, 25, 30].find((s) => s * 4 >= top) ?? 30;
  const max = step * 4;
  const isFc = (i: number) => year === "cur" && i > CUR_MONTH;
  const done = data.filter((_, i) => !isFc(i));
  const avg = done.reduce((a, b) => a + b, 0) / done.length;
  const totalViews = done.reduce((a, b) => a + b, 0) * 1000;
  const yr = year === "cur" ? YEAR : YEAR - 1;
  const v = data[shown] ?? 0;
  const yoy =
    year === "cur"
      ? ((cur[shown] ?? 0) - (prev[shown] ?? 1)) / (prev[shown] ?? 1)
      : null;

  const barTop = (plotH * fillY(v, max)) / 100;
  const tipY = Math.max(-10, barTop - 96 - 14);
  const nearest = (x: number) => {
    const box = colsRef.current?.getBoundingClientRect();
    if (!box || !box.width) return shown;
    return Math.max(
      0,
      Math.min(11, Math.floor(((x - box.left) / box.width) * 12)),
    );
  };
  const onKey =
    (i: number) => (e: React.KeyboardEvent<HTMLButtonElement>) => {
      const n =
        e.key === "ArrowRight"
          ? i + 1
          : e.key === "ArrowLeft"
            ? i - 1
            : e.key === "Home"
              ? 0
              : e.key === "End"
                ? 11
                : -1;
      if (n < 0 || n > 11) return;
      e.preventDefault();
      setPinned(n);
      setShown(n);
      btns.current[n]?.focus();
    };
  const glide = entered
    ? { duration: 0.55, ease: EXPO }
    : { duration: 0.7, ease: EXPO, delay: 1.5 };

  return (
    <>
      <header className="mb-3.5 flex min-h-8 flex-wrap items-center gap-x-2.5 gap-y-1">
        <h2 className="flex items-center gap-1.5 text-[15px] font-semibold">
          Monthly Readership{" "}
          <CorbelInfoDot
            text={`Unique views across scoped categories. Nov and Dec ${YEAR} are forecast baselines.`}
          />
        </h2>
        <span className="cb-faint text-[12.5px] max-sm:order-3 max-sm:w-full">
          {num(totalViews)} views{" "}
          {year === "cur" ? "so far this year" : `in ${YEAR - 1}`}
        </span>
        <div className="ml-auto">
          <CorbelSegmented
            small
            label="Readership year"
            items={[
              { id: "prev", label: String(YEAR - 1) },
              { id: "cur", label: String(YEAR) },
            ]}
            value={year}
            onChange={(y) => setYear(y as "cur" | "prev")}
          />
        </div>
      </header>

      <div className="relative pb-7">
        <div ref={plotRef} className="relative h-[238px] max-sm:h-[210px]">
          <div
            className="absolute inset-0 flex flex-col justify-between"
            aria-hidden="true"
          >
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="relative h-0 pl-11 max-sm:pl-[38px]">
                <motion.i
                  className="block origin-left border-t border-dashed border-[var(--cb-line-2)]"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 1.1, ease: EXPO, delay: 0.55 + i * 0.06 }}
                />
                <span className="cb-faint absolute left-0 -top-2 w-9 text-right text-[11px] max-sm:w-8">
                  <CorbelCount
                    value={max * (1 - i / 4)}
                    format={(n) => (n < 0.5 ? "0" : `${Math.round(n)}k`)}
                    duration={0.9}
                  />
                </span>
              </div>
            ))}
          </div>

          <motion.div
            className="pointer-events-none absolute left-11 right-0 top-0 z-[2] h-0 border-t-[1.5px] border-dashed border-[var(--cb-c4)] max-sm:left-[38px]"
            initial={{ opacity: 0, y: plotH }}
            animate={{ opacity: 1, y: plotH * (1 - avg / max) }}
            transition={{
              duration: 1,
              ease: EXPO,
              delay: entered ? 0.15 : 1.3,
            }}
            aria-hidden="true"
          >
            <span className="absolute -top-[21px] right-0 rounded-md bg-[var(--cb-sea-soft)] px-[7px] py-px text-[11px] font-semibold text-[var(--cb-sea)]">
              avg {avg.toFixed(1)}k
            </span>
          </motion.div>

          <div
            ref={colsRef}
            role="group"
            aria-label={`Monthly readership ${yr}. Use arrow keys to inspect each month.`}
            className="absolute inset-y-0 left-11 right-0 grid grid-cols-12 max-sm:left-[38px]"
            onPointerMove={(e) => {
              if (e.pointerType === "mouse") {
                const i = nearest(e.clientX);
                if (i !== shown) setShown(i);
              }
            }}
            onPointerLeave={(e) => {
              if (e.pointerType === "mouse") setShown(pinned);
            }}
            onClick={(e) => {
              const i = nearest(e.clientX);
              setPinned(i);
              setShown(i);
              setCapKey((k) => k + 1);
            }}
          >
            <motion.div
              className="pointer-events-none absolute inset-y-0 left-0 z-[1] flex justify-center"
              style={{ width: "calc(100% / 12)" }}
              initial={{ x: "0%", opacity: 0 }}
              animate={{ x: `${shown * 100}%`, opacity: 1 }}
              transition={{
                x: glide,
                opacity: { duration: 0.3, delay: entered ? 0 : 1.4 },
              }}
              aria-hidden="true"
            >
              <span className="relative h-full w-[min(30px,66%)] overflow-hidden rounded-full">
                <motion.span
                  className={`cb-lens absolute inset-0 rounded-full ${isFc(shown) ? "is-fc" : ""}`}
                  initial={{ y: "100%" }}
                  animate={{ y: `${fillY(v, max)}%` }}
                  transition={
                    entered
                      ? { duration: 0.6, ease: EXPO }
                      : { duration: 0.8, ease: EXPO, delay: 1.5 }
                  }
                >
                  <motion.span
                    key={capKey}
                    className="absolute left-1/2 top-[7px] -ml-[5px] h-2.5 w-2.5 rounded-full bg-white shadow-[0_0_0_4px_rgba(255,255,255,.3)]"
                    initial={{ scale: capKey ? 1.8 : 1 }}
                    animate={{ scale: 1 }}
                    transition={{ duration: 0.6, ease: BACK }}
                  />
                </motion.span>
              </span>
            </motion.div>

            {MONTHS.map((m, i) => (
              <button
                key={m}
                ref={(el) => {
                  btns.current[i] = el;
                }}
                type="button"
                tabIndex={i === pinned ? 0 : -1}
                aria-label={`${m} ${yr}: ${num((data[i] ?? 0) * 1000)} views${isFc(i) ? " forecast" : ""}`}
                onFocus={() => setShown(i)}
                onBlur={() => setShown(pinned)}
                onKeyDown={onKey(i)}
                className="group relative flex h-full justify-center rounded-[10px] focus-visible:outline-offset-[-2px]"
              >
                <span className="relative h-full w-[min(30px,66%)] overflow-hidden rounded-full">
                  <motion.span
                    className={`absolute inset-0 rounded-full ${isFc(i) ? "cb-hatch-fc" : "cb-hatch"}`}
                    initial={{ y: "100%" }}
                    animate={{ y: `${fillY(data[i] ?? 0, max)}%` }}
                    transition={{
                      duration: entered ? 0.77 : 1.1,
                      ease: EXPO,
                      delay:
                        (entered ? 0.05 : 0.55) + i * (entered ? 0.03 : 0.045),
                    }}
                  />
                </span>
                <motion.span
                  className={`absolute -bottom-[25px] text-[11px] transition-colors ${i === shown ? "font-semibold" : "cb-faint"}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.5 + i * 0.03 }}
                >
                  {m}
                </motion.span>
              </button>
            ))}

            <motion.div
              className="pointer-events-none absolute left-0 top-0 z-[3]"
              style={{ width: "calc(100% / 12)" }}
              initial={{ x: "0%", y: tipY, opacity: 0, scale: 0.9 }}
              animate={{ x: `${shown * 100}%`, y: tipY, opacity: 1, scale: 1 }}
              transition={{
                x: glide,
                y: glide,
                opacity: { duration: 0.4, delay: entered ? 0 : 1.95 },
                scale: { duration: 0.5, ease: BACK, delay: entered ? 0 : 1.95 },
              }}
              aria-hidden="true"
            >
              <motion.div
                className="cb-tip absolute left-1/2 top-0 min-w-[168px] rounded-xl px-3 py-2.5 text-xs"
                initial={false}
                animate={{ x: `-${10 + (shown / 11) * 80}%` }}
                transition={glide}
              >
                <p className="mb-[7px] flex items-center justify-between gap-2 font-semibold">
                  <span>
                    {MONTHS[shown]} {yr}
                  </span>
                  {isFc(shown) && (
                    <em className="rounded-[5px] bg-[rgba(142,195,234,.25)] px-1.5 py-px text-[11px] not-italic">
                      Forecast
                    </em>
                  )}
                </p>
                <dl className="m-0 grid gap-1">
                  <div className="flex justify-between gap-[18px]">
                    <dt className="opacity-70">Views</dt>
                    <dd className="m-0 font-semibold">
                      <CorbelCount value={v * 1000} format={num} duration={0.6} />
                    </dd>
                  </div>
                  <div className="flex justify-between gap-[18px]">
                    <dt className="opacity-70">Stories</dt>
                    <dd className="m-0 font-semibold">
                      <CorbelCount
                        value={Math.max(4, Math.round(v / 2.6))}
                        format={num}
                        duration={0.6}
                      />
                    </dd>
                  </div>
                  <div className="flex justify-between gap-[18px]">
                    <dt className="opacity-70">vs last year</dt>
                    <dd
                      className={`m-0 font-semibold ${yoy === null ? "" : yoy >= 0 ? "is-up" : "is-down"}`}
                    >
                      {yoy === null
                        ? "—"
                        : `${yoy >= 0 ? "+" : "−"}${Math.abs(yoy * 100).toFixed(1)}%`}
                    </dd>
                  </div>
                </dl>
              </motion.div>
            </motion.div>
          </div>
        </div>
      </div>
    </>
  );
}

function StudioHeatmap({ scope }: { scope: EditorialScope }) {
  const h = getHeat(scope);
  const max = Math.max(...h.flat());
  const level = (v: number) =>
    v <= 0 ? 0 : Math.max(1, Math.ceil((v / max) * 4));
  const [hot, setHot] = React.useState<{
    r: number;
    c: number;
    x: number;
    y: number;
  } | null>(null);
  const cardRef = React.useRef<HTMLDivElement>(null);
  const first = React.useRef(true);
  React.useEffect(() => {
    first.current = false;
  }, []);
  const show = (r: number, c: number, el: HTMLElement) => {
    const card = cardRef.current?.getBoundingClientRect();
    const rc = el.getBoundingClientRect();
    if (!card) return;
    setHot({
      r,
      c,
      x: rc.left - card.left + rc.width / 2,
      y: rc.top - card.top,
    });
  };
  return (
    <div ref={cardRef} className="relative">
      <header className="mb-3.5 flex min-h-8 items-center gap-2.5">
        <h2 className="flex items-center gap-1.5 text-[15px] font-semibold">
          Reader visits by time{" "}
          <CorbelInfoDot text="When readers read articles in your assigned categories over the last 4 weeks." />
        </h2>
        <div
          className="cb-faint ml-auto flex items-center gap-1 text-[11px]"
          aria-hidden="true"
        >
          <span className="mx-[3px]">0</span>
          {[0, 1, 2, 3, 4].map((l) => (
            <i
              key={l}
              className={`h-3.5 w-3.5 rounded ${l >= 3 ? "max-sm:hidden" : ""}`}
              style={{ background: `var(--cb-heat-${l})` }}
            />
          ))}
          <span className="mx-[3px]">{Math.round(max / 1000)}k+</span>
        </div>
      </header>
      <div
        className="grid grid-cols-[98px_repeat(7,minmax(0,1fr))] items-center gap-[7px] max-md:grid-cols-[50px_repeat(7,minmax(0,1fr))] max-md:gap-[5px]"
        onPointerLeave={() => setHot(null)}
      >
        <span />
        {DAYS.map((d) => (
          <span key={d} className="cb-faint text-center text-[11px]">
            {d}
          </span>
        ))}
        {h.map((row, r) => (
          <div key={r} className="contents">
            <span className="cb-faint whitespace-nowrap text-[11px]">
              <span className="max-md:hidden">{DAYPARTS[r]}</span>
              <span className="md:hidden">{DAYPART_SHORT[r]}</span>
            </span>
            {row.map((v, c) => (
              <span
                key={c}
                className="h-8 max-md:h-[26px]"
                onPointerEnter={(e) => show(r, c, e.currentTarget)}
              >
                <motion.i
                  key={scope}
                  className="block h-full rounded-[10px] max-md:rounded-[7px]"
                  style={{
                    background: `var(--cb-heat-${level(v)})`,
                    boxShadow:
                      hot && hot.r === r && hot.c === c
                        ? "0 0 0 2px var(--cb-surface), 0 0 0 3.5px var(--cb-primary)"
                        : undefined,
                    transition: "background-color .35s, box-shadow .2s",
                  }}
                  initial={
                    first.current
                      ? { scale: 0.3, opacity: 0 }
                      : { scale: 0.55, opacity: 0.4 }
                  }
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{
                    duration: 0.65,
                    ease: BACK,
                    delay: 0.35 + (r * 7 + c) * 0.02,
                  }}
                />
              </span>
            ))}
          </div>
        ))}
      </div>
      <AnimatePresence>
        {hot && (
          <motion.div
            className="cb-tip pointer-events-none absolute left-0 top-0 z-[3] grid gap-px whitespace-nowrap rounded-[10px] px-[11px] py-[7px] text-xs"
            initial={{ opacity: 0, scale: 0.94, x: hot.x, y: hot.y - 52 }}
            animate={{ opacity: 1, scale: 1, x: hot.x, y: hot.y - 52 }}
            exit={{ opacity: 0, scale: 0.94 }}
            transition={{ duration: 0.25, ease: BACK }}
            style={{ translateX: "-50%" }}
            aria-hidden="true"
          >
            <b className="font-semibold">
              {num(h[hot.r]?.[hot.c] ?? 0)} reads
            </b>
            <span className="opacity-70">
              {DAYS[hot.c]}, {DAYPARTS[hot.r]}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function StudioDonut({ scope }: { scope: EditorialScope }) {
  const v = getAudienceSplit(scope);
  const [focus, setFocus] = React.useState(-1);
  const first = React.useRef(true);
  React.useEffect(() => {
    first.current = false;
  }, []);
  let acc = 0;
  const segs = v.parts.map((p) => {
    const s = { start: acc, len: (p.value / v.total) * 100 };
    acc += s.len;
    return s;
  });
  const big = v.parts.reduce(
    (b, p, j) => (p.value > (v.parts[b]?.value ?? 0) ? j : b),
    0,
  );
  const k = focus < 0 ? big : focus;
  const p = v.parts[k];

  return (
    <>
      <header className="mb-3.5 flex min-h-8 items-center">
        <h2 className="flex items-center gap-1.5 text-[15px] font-semibold">
          {v.label}{" "}
          <CorbelInfoDot text="Where readers discovered stories across your categories." />
        </h2>
      </header>
      <div className="grid grid-cols-[minmax(0,1fr)_168px] items-center gap-[18px] max-sm:grid-cols-1">
        <div className="min-w-0">
          <p className="text-[26px] font-semibold leading-[1.1] tracking-[-0.025em]">
            <CorbelCount value={v.total} format={num} duration={1.2} />
          </p>
          <p className="cb-faint mt-1.5 flex items-center gap-1.5 text-[12.5px]">
            vs last month <CorbelDelta v={v.delta} />
          </p>
          <ul className="m-0 mt-3.5 grid list-none gap-0.5 p-0">
            {v.parts.map((part, i) => (
              <li key={part.label}>
                <button
                  type="button"
                  aria-pressed={focus === i}
                  onPointerEnter={() => setFocus(i)}
                  onPointerLeave={() => setFocus(-1)}
                  onFocus={() => setFocus(i)}
                  onBlur={() => setFocus(-1)}
                  onClick={() => setFocus((f) => (f === i ? -1 : i))}
                  className={`-ml-2 flex w-full items-center gap-[9px] rounded-[9px] px-2 py-1.5 transition-[background-color,opacity] duration-200 hover:bg-[var(--cb-well)] ${focus >= 0 && focus !== i ? "opacity-40" : ""}`}
                >
                  <i
                    className="h-2.5 w-2.5 flex-none rounded-[3px]"
                    style={{ background: `var(--cb-c${i + 1})` }}
                  />
                  <span className="cb-muted flex-1 text-left text-[12.5px]">
                    {part.label}
                  </span>
                  <b className="text-[12.5px] font-semibold">
                    <CorbelCount value={part.value} format={num} duration={1} />
                  </b>
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className="relative aspect-square w-[168px] max-sm:row-start-1 max-sm:w-40 max-sm:justify-self-center">
          <svg viewBox="0 0 160 160" className="block h-full w-full overflow-visible">
            <circle
              cx="80"
              cy="80"
              r="62"
              fill="none"
              stroke="var(--cb-well)"
              strokeWidth={20}
            />
            {segs.map((s, i) => (
              <motion.circle
                key={i}
                cx="80"
                cy="80"
                r="62"
                fill="none"
                strokeWidth={20}
                stroke={`var(--cb-c${i + 1})`}
                className="cursor-pointer"
                onPointerEnter={() => setFocus(i)}
                onPointerLeave={() => setFocus(-1)}
                initial={{ pathLength: 0, rotate: -90 }}
                animate={{
                  pathLength: Math.max(0, s.len - 1.4) / 100,
                  rotate: -90 + (s.start + 0.7) * 3.6,
                  opacity: focus < 0 || focus === i ? 1 : 0.32,
                  scale: focus === i ? 1.06 : 1,
                }}
                transition={{
                  pathLength: { duration: 1, ease: IN_OUT },
                  rotate: { duration: 1, ease: IN_OUT },
                  default: { duration: 0.4, ease: BACK },
                }}
                style={{ originX: "50%", originY: "50%" }}
              />
            ))}
          </svg>
          <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
            <b className="text-[26px] font-semibold leading-[1.1] tracking-[-0.03em]">
              <CorbelCount
                value={p ? (p.value / v.total) * 100 : 0}
                format={(n) => `${Math.round(n)}%`}
                duration={0.6}
              />
            </b>
            <small className="cb-faint text-xs">{p?.label}</small>
          </div>
        </div>
      </div>
    </>
  );
}

export function CorbelAuditorDashboard() {
  const { user, assignedCategories, permissions, isAuthenticated, logout } =
    useAuth();
  const reduce = useReducedMotion();
  const rootRef = React.useRef<HTMLDivElement>(null);
  const mainRef = React.useRef<HTMLElement>(null);

  const [theme, setTheme] = React.useState<CorbelTheme>("light");
  const [palette, setPalette] = React.useState<CorbelPalette>("pastel");
  const [view, setView] = React.useState<StudioView>("overview");
  const [scope, setScope] = React.useState<EditorialScope>("all");
  const [bell, setBell] = React.useState(false);
  const [unread, setUnread] = React.useState<Set<string>>(
    () => new Set(["n1", "n2"]),
  );
  const [toasts, setToasts] = React.useState<{ id: number; text: string }[]>(
    [],
  );
  const [liveReaders, setLiveReaders] = React.useState(1284);
  const [articles, setArticles] =
    React.useState<StudioArticleRow[]>(FALLBACK_ARTICLES);
  const [selectedArticleId, setSelectedArticleId] = React.useState<string | null>(
    null,
  );
  const [stageFilter, setStageFilter] = React.useState<"ALL" | PipelineStage>(
    "ALL",
  );
  const [articleSearch, setArticleSearch] = React.useState("");
  const [comments, setComments] = React.useState<
    Array<CommentFixture & { authorId?: string }>
  >(COMMENTS_FIXTURE);
  const [commentFilter, setCommentFilter] = React.useState<
    "ALL" | "VISIBLE" | "PENDING" | "HIDDEN"
  >("ALL");
  const [escalatingComment, setEscalatingComment] = React.useState<
    (CommentFixture & { authorId?: string }) | null
  >(null);
  const [escalationReason, setEscalationReason] = React.useState(
    "Repeated malicious links",
  );
  const [notifyPrefs, setNotifyPrefs] = React.useState({
    comments: true,
    publishOutbox: true,
    weeklyDigest: true,
  });
  const [savedNotifyPrefs, setSavedNotifyPrefs] = React.useState({
    comments: true,
    publishOutbox: true,
    weeklyDigest: true,
  });
  const [apiViewsOverride, setApiViewsOverride] = React.useState<number | null>(
    null,
  );
  const [apiPublishedOverride, setApiPublishedOverride] = React.useState<
    number | null
  >(null);

  const auditorName = user?.name ?? "Tech by Sanskar";
  const scopeLabel =
    assignedCategories.length > 0
      ? assignedCategories.map((c) => c.name).join(" & ")
      : "Technology & Science";

  // Sync with site's `html.dark` class on mount/change
  React.useEffect(() => {
    const html = document.documentElement;
    const sync = () =>
      setTheme(html.classList.contains("dark") ? "dark" : "light");
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(html, { attributes: true, attributeFilter: ["class"] });
    return () => mo.disconnect();
  }, []);

  React.useEffect(() => {
    let seed = 172;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const t = window.setInterval(
      () =>
        setLiveReaders((n) =>
          Math.max(1090, Math.min(1510, n + Math.round((rand() - 0.46) * 38))),
        ),
      2600,
    );
    return () => window.clearInterval(t);
  }, []);

  // Load live Auditor API data when authenticated
  React.useEffect(() => {
    if (!isAuthenticated) return;

    apiClient.auditor
      .getDashboard()
      .then((dash) => {
        setApiViewsOverride(dash.counts.totalViews);
        setApiPublishedOverride(dash.counts.published);
      })
      .catch(() => undefined);

    apiClient.auditor
      .listArticles({ page: 1 })
      .then((res) => {
        if (res.data.length > 0) {
          setArticles(
            res.data.map((a) => ({
              id: a.id,
              title: a.title,
              slug: a.slug,
              categorySlug: a.primaryCategory.slug,
              categoryName: a.primaryCategory.name,
              status: STAGE_FLOW.includes(a.status as PipelineStage)
                ? (a.status as PipelineStage)
                : "DRAFT",
              views: a._count.views,
              wordCount: (a.readingTimeMinutes || 1) * 220,
              updatedLabel: new Date(a.updatedAt).toLocaleDateString(),
              scheduledLabel: a.scheduledAt
                ? new Date(a.scheduledAt).toLocaleString()
                : undefined,
            })),
          );
        }
      })
      .catch(() => undefined);

    apiClient.auditor
      .listComments()
      .then((res) => {
        if (res.data.length > 0) {
          setComments(
            res.data.map((c) => ({
              id: c.id,
              articleId: c.article.id,
              articleTitle: c.article.title,
              authorId: c.user.id,
              authorName: c.user.name,
              authorRole: c.user.role,
              status: c.status as CommentFixture["status"],
              content: c.content,
              createdAt: new Date(c.createdAt).toLocaleString(),
              likes: c._count.likes,
              flags: c._count.reports,
            })),
          );
        }
      })
      .catch(() => undefined);
  }, [isAuthenticated]);

  const toast = React.useCallback((text: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, text }]);
    window.setTimeout(
      () => setToasts((t) => t.filter((x) => x.id !== id)),
      2800,
    );
  }, []);

  const go = React.useCallback((v: StudioView) => {
    setView(v);
    setBell(false);
    mainRef.current?.scrollTo({ top: 0 });
  }, []);

  const setThemeTo = (next: CorbelTheme, btn?: HTMLElement | null) => {
    if (next === theme) return;
    const flip = () => {
      if (rootRef.current) rootRef.current.dataset.theme = next;
      document.documentElement.classList.toggle("dark", next === "dark");
      setTheme(next);
    };
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { ready: Promise<void> };
    };
    if (!doc.startViewTransition || reduce || !btn) {
      flip();
      return;
    }
    const r = btn.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const end = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );
    doc
      .startViewTransition(flip)
      .ready.then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${end}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 620,
            easing: "cubic-bezier(.65,0,.35,1)",
            pseudoElement: "::view-transition-new(root)",
          },
        );
      })
      .catch(() => {});
  };

  const advanceStage = async (id: string) => {
    const current = articles.find((a) => a.id === id);
    if (!current) return;
    const nextIdx = STAGE_FLOW.indexOf(current.status) + 1;
    const nextStage = STAGE_FLOW[nextIdx];
    if (!nextStage) return;

    setArticles((prev) =>
      prev.map((a) => (a.id === id ? { ...a, status: nextStage } : a)),
    );

    if (
      isAuthenticated &&
      nextStage === "PUBLISHED" &&
      !id.startsWith("kb-") &&
      !id.startsWith("art-")
    ) {
      await apiClient.auditor.publishArticle(id).catch(() => undefined);
    }
    toast(`Moved to ${STAGE_LABEL[nextStage]}`);
  };

  const moderateComment = (id: string, status: "VISIBLE" | "HIDDEN") => {
    setComments((prev) =>
      prev.map((c) => (c.id === id ? { ...c, status } : c)),
    );
    if (isAuthenticated && !id.startsWith("cmt-")) {
      void apiClient.auditor
        .moderateComment(id, {
          status,
          reason:
            status === "HIDDEN"
              ? "Hidden by Auditor"
              : "Approved by Auditor",
        })
        .catch(() => undefined);
    }
    toast(status === "HIDDEN" ? "Comment hidden" : "Comment approved");
  };

  const submitEscalation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!escalatingComment) return;
    if (isAuthenticated && escalatingComment.authorId) {
      void apiClient.auditor
        .createModerationCase({
          reportedUserId: escalatingComment.authorId,
          articleId: escalatingComment.articleId,
          commentId: escalatingComment.id,
          reason: escalationReason,
          severity: "HIGH",
          description: `Escalated comment: "${escalatingComment.content.slice(0, 180)}"`,
          evidenceSummary: escalatingComment.content,
        })
        .catch(() => undefined);
    }
    toast(`Escalation filed for ${escalatingComment.authorName}`);
    setEscalatingComment(null);
  };

  const doExportCsv = () => {
    const rows = [
      ["Article", "Category", "Stage", "Views", "Words"],
      ...articles.map((a) => [
        a.title,
        a.categoryName,
        a.status,
        a.views,
        a.wordCount,
      ]),
    ];
    const csv = rows
      .map((r) =>
        r
          .map((c) =>
            /[",\n]/.test(String(c))
              ? `"${String(c).replace(/"/g, '""')}"`
              : String(c),
          )
          .join(","),
      )
      .join("\n");
    try {
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `trendinglines-auditor-${scope}.csv`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      /* ignore blocked downloads */
    }
    toast(`Exported trendinglines-auditor-${scope}.csv`);
  };

  const k = SCOPE_KPI[scope];
  const r = getMonthlyReads(scope, "cur");
  const viewsNow =
    scope === "all" && apiViewsOverride !== null ? apiViewsOverride : k.views;
  const publishedNow =
    scope === "all" && apiPublishedOverride !== null
      ? apiPublishedOverride
      : k.published;
  const last3 = [r[CUR_MONTH - 2] ?? 0, r[CUR_MONTH - 1] ?? 0, r[CUR_MONTH] ?? 0];
  const stageCounts: Partial<Record<"ALL" | PipelineStage, number>> = {
    ALL: articles.length,
    DRAFT: articles.filter((a) => a.status === "DRAFT").length,
    IN_REVIEW: articles.filter((a) => a.status === "IN_REVIEW").length,
    SCHEDULED: articles.filter((a) => a.status === "SCHEDULED").length,
    PUBLISHED: articles.filter((a) => a.status === "PUBLISHED").length,
  };
  const openQueueCount =
    (stageCounts.DRAFT ?? 0) +
    (stageCounts.IN_REVIEW ?? 0) +
    (stageCounts.SCHEDULED ?? 0);

  const filteredArticles = articles.filter((a) => {
    const okStage = stageFilter === "ALL" || a.status === stageFilter;
    const okSearch =
      !articleSearch.trim() ||
      `${a.title} ${a.categoryName} ${a.slug}`
        .toLowerCase()
        .includes(articleSearch.trim().toLowerCase());
    return okStage && okSearch;
  });

  const selectedArticle =
    articles.find((a) => a.id === selectedArticleId) ?? null;

  const filteredComments = comments.filter(
    (c) => commentFilter === "ALL" || c.status === commentFilter,
  );

  const tabItems: PillItem<StudioView>[] = [
    { id: "overview", label: "Overview" },
    { id: "articles", label: "Articles", count: openQueueCount },
    {
      id: "comments",
      label: "Comments",
      count: comments.filter((c) => c.status !== "VISIBLE").length,
    },
    { id: "settings", label: "Settings" },
  ];

  const titles: Record<StudioView, string> = {
    overview: "Editorial Overview",
    articles: "Articles & Pipeline",
    comments: "Comment Moderation",
    settings: "Studio Settings",
  };

  const dirtyNotify =
    JSON.stringify(notifyPrefs) !== JSON.stringify(savedNotifyPrefs);

  const studioAlerts: { id: string; icon: LucideIcon; text: string; time: string }[] = [
    {
      id: "n1",
      icon: MessageSquareWarning,
      text: "Flagged comment awaiting moderation",
      time: "14 min ago",
    },
    {
      id: "n2",
      icon: Send,
      text: "Outbox deduplicated dispatch completed",
      time: "1 h ago",
    },
    {
      id: "n3",
      icon: Clock,
      text: "Scheduled release queued for morning edition",
      time: "3 h ago",
    },
  ];

  const dockItems: {
    id: string;
    label: string;
    icon: LucideIcon;
    active?: boolean;
    onClick?: (el: HTMLButtonElement) => void;
    href?: string;
    bell?: boolean;
  }[] = [
    {
      id: "overview",
      label: "Overview",
      icon: LayoutGrid,
      active: view === "overview",
      onClick: () => go("overview"),
    },
    {
      id: "articles",
      label: "Articles",
      icon: FileText,
      active: view === "articles",
      onClick: () => go("articles"),
    },
    {
      id: "compose",
      label: "Compose Article",
      icon: PenSquare,
      href: "/auditor/articles/new",
    },
    {
      id: "comments",
      label: "Moderation",
      icon: MessageSquareWarning,
      active: view === "comments",
      onClick: () => go("comments"),
    },
    {
      id: "settings",
      label: "Settings",
      icon: Settings,
      active: view === "settings",
      onClick: () => go("settings"),
    },
    {
      id: "bell",
      label: "Notifications",
      icon: Bell,
      active: bell,
      bell: true,
      onClick: () => setBell((b) => !b),
    },
    {
      id: "theme",
      label: theme === "dark" ? "Light theme" : "Dark theme",
      icon: theme === "dark" ? Sun : Moon,
      onClick: (el) => setThemeTo(theme === "dark" ? "light" : "dark", el),
    },
    {
      id: "public",
      label: "Public Site",
      icon: ExternalLink,
      href: "/",
    },
  ];

  return (
    <MotionConfig reducedMotion="user">
      <div
        ref={rootRef}
        data-theme={theme}
        data-palette={palette}
        className="cb relative isolate w-full min-w-0 overflow-x-clip lg:h-[100dvh] lg:overflow-hidden"
      >
        <style>{CORBEL_STYLE}</style>
        <div
          className="cb-mesh pointer-events-none fixed inset-0 -z-10 overflow-hidden lg:absolute"
          aria-hidden="true"
        >
          <i />
          <i />
          <i />
        </div>

        <div className="relative mx-auto flex w-full max-w-[100rem] flex-col lg:h-full">
          {/* Floating Left / Bottom Corbel Dock */}
          <div className="fixed inset-x-0 bottom-[max(12px,env(safe-area-inset-bottom))] z-40 flex justify-center lg:absolute lg:inset-x-auto lg:bottom-0 lg:left-5 lg:top-0 lg:items-center">
            <motion.nav
              aria-label="Auditor studio tools"
              data-cb-bell=""
              className="relative flex gap-1 rounded-full bg-[var(--cb-dock)] p-1.5 text-[var(--cb-on-dock)] shadow-[0_20px_40px_-18px_rgba(10,20,30,.5)] lg:flex-col lg:p-2 [.cb[data-theme=dark]_&]:shadow-[inset_0_0_0_1px_var(--cb-line),0_20px_40px_-18px_rgba(0,0,0,.6)] [.cb[data-theme=dark]_&]:backdrop-blur-[18px]"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.7, ease: EXPO, delay: 0.1 }}
            >
              {dockItems.map((item) => {
                const Icon = item.icon;
                const inner = (
                  <>
                    <Icon size={18} aria-hidden="true" />
                    {item.bell && unread.size > 0 && (
                      <span
                        className="absolute right-[11px] top-[10px] h-2 w-2 rounded-full bg-[var(--cb-down)] shadow-[0_0_0_2px_var(--cb-dock)]"
                        aria-hidden="true"
                      />
                    )}
                    <span className="cb-tipr">{item.label}</span>
                  </>
                );

                return (
                  <div key={item.id} className="contents">
                    {item.id === "bell" && (
                      <span
                        className="mx-1 my-2.5 w-px bg-white/15 lg:mx-2.5 lg:my-1 lg:h-px lg:w-auto"
                        aria-hidden="true"
                      />
                    )}
                    {item.href ? (
                      <Link
                        href={item.href}
                        aria-label={item.label}
                        className="cb-dock-btn"
                      >
                        {inner}
                      </Link>
                    ) : (
                      <button
                        type="button"
                        aria-label={item.label}
                        aria-current={item.active && !item.bell ? "page" : undefined}
                        aria-expanded={item.bell ? bell : undefined}
                        onClick={(e) => item.onClick?.(e.currentTarget)}
                        className="cb-dock-btn"
                      >
                        {inner}
                      </button>
                    )}
                  </div>
                );
              })}

              <AnimatePresence>
                {bell && (
                  <div className="absolute bottom-[calc(100%+10px)] left-1/2 w-[min(360px,calc(100vw-24px))] -translate-x-1/2 lg:bottom-auto lg:left-[calc(100%+14px)] lg:top-1/2 lg:translate-x-0 lg:-translate-y-1/2">
                    <motion.div
                      role="dialog"
                      aria-label="Studio notifications"
                      className="cb-float overflow-hidden rounded-[22px] text-[var(--cb-text)]"
                      initial={{ opacity: 0, scale: 0.95, y: 8 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.97, y: 4 }}
                      transition={{ duration: 0.35, ease: BACK }}
                    >
                      <div className="flex items-center justify-between border-b border-[var(--cb-line)] px-4 py-3.5">
                        <b className="text-sm font-bold">Studio Alerts</b>
                        <button
                          type="button"
                          className="text-[12.5px] font-semibold text-[var(--cb-primary-ink)] hover:underline"
                          onClick={() => setUnread(new Set())}
                        >
                          Mark all read
                        </button>
                      </div>
                      <ul className="m-0 list-none p-0">
                        {studioAlerts.map((n) => {
                          const on = unread.has(n.id);
                          return (
                            <li
                              key={n.id}
                              className={`flex gap-[11px] border-b border-[var(--cb-line)] px-4 py-3 last:border-b-0 ${on ? "bg-[color-mix(in_srgb,var(--cb-primary-soft)_55%,transparent)]" : ""}`}
                            >
                              <span className="cb-well grid h-8 w-8 flex-none place-items-center rounded-full text-[var(--cb-primary)]">
                                <n.icon size={16} aria-hidden="true" />
                              </span>
                              <span className="min-w-0">
                                <p className="text-[13.5px]">{n.text}</p>
                                <small className="cb-faint text-xs">
                                  {n.time}
                                  {on ? " · new" : ""}
                                </small>
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    </motion.div>
                  </div>
                )}
              </AnimatePresence>
            </motion.nav>
          </div>

          {/* Corbel Integrated Top Navigation Bar (Zero legacy Header) */}
          <motion.div
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3.5 px-4 pb-3 pt-4 sm:px-6 lg:grid-cols-[auto_1fr_auto] lg:gap-5 lg:pb-5 lg:pl-[104px] lg:pr-7 lg:pt-[22px]"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: EXPO }}
          >
            <button
              type="button"
              onClick={() => go("overview")}
              className="inline-flex min-w-0 items-center gap-2.5 rounded-[14px] text-left"
              aria-label="TrendingLines Studio Overview"
            >
              <span className="grid h-10 w-10 flex-none place-items-center rounded-[13px] bg-[var(--cb-pill)] text-[var(--cb-on-pill)]">
                <StudioMark className="h-5 w-5" />
              </span>
              <span className="grid min-w-0 leading-[1.2]">
                <b className="truncate text-[17px] font-bold tracking-[-0.02em] max-md:text-[15px]">
                  TrendingLines Studio
                </b>
                <small className="cb-muted whitespace-nowrap text-xs max-xl:hidden">
                  {scopeLabel}
                </small>
              </span>
            </button>

            <div className="hidden min-w-0 justify-self-center lg:block">
              <CorbelPillTabs<StudioView>
                variant="ink"
                label="Auditor Studio sections"
                value={view}
                onSelect={go}
                items={tabItems}
              />
            </div>

            <div className="flex items-center gap-2.5 justify-self-end">
              <Link
                href="/auditor/articles/new"
                className="cb-btn cb-btn-ink cb-btn-sm hidden sm:inline-flex"
              >
                <PenSquare size={14} aria-hidden="true" />
                Compose
              </Link>
              <span
                className="grid h-10 w-10 place-items-center rounded-full bg-[var(--cb-glass-2)] p-0.5 shadow-[inset_0_0_0_1px_var(--cb-rim)]"
                title={auditorName}
              >
                <CorbelAvatar
                  m={{
                    initials: initialsOf(auditorName) || "TS",
                    name: auditorName,
                    hue: 188,
                  }}
                  size={34}
                />
              </span>
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => void logout()}
                  aria-label="Sign out"
                  title="Sign out"
                  className="cb-btn cb-btn-sm px-2.5"
                >
                  <LogOut size={14} aria-hidden="true" />
                </button>
              ) : (
                <Link
                  href="/auditor/login"
                  aria-label="Auditor login"
                  title="Auditor login"
                  className="cb-btn cb-btn-sm px-2.5"
                >
                  <LogOut size={14} aria-hidden="true" />
                </Link>
              )}
            </div>
          </motion.div>

          {/* Main Scrollable Studio Workspace (Zero Footer) */}
          <main
            ref={mainRef}
            className="cb-scroll min-w-0 flex-1 px-4 pb-[120px] sm:px-6 lg:overflow-y-auto lg:pb-10 lg:pl-[104px] lg:pr-7"
          >
            <div className="mb-5 flex min-h-12 flex-wrap items-center gap-x-[clamp(20px,2.4vw,36px)] gap-y-3 max-md:mb-4">
              <CorbelRiseTitle key={view} text={titles[view]} />

              <div
                className="ml-auto inline-flex h-[34px] items-center gap-[7px] rounded-full bg-[var(--cb-mint)] pl-3 pr-[13px] text-[13.5px] font-semibold text-[#14202a] [.cb[data-palette=mono][data-theme=dark]_&]:bg-[var(--cb-glass-2)] [.cb[data-palette=mono][data-theme=dark]_&]:text-[var(--cb-text)] [.cb[data-palette=mono]:not([data-theme=dark])_&]:shadow-[inset_0_0_0_1px_var(--cb-line)]"
                title="Active readers reading articles in your categories"
              >
                <span
                  className="cb-ping relative h-[7px] w-[7px] rounded-full bg-current"
                  aria-hidden="true"
                />
                <CorbelOdometer value={liveReaders} />
                <span className="font-medium max-md:hidden">live readers</span>
              </div>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={view}
                exit={{ opacity: 0, y: -8, transition: { duration: 0.2 } }}
              >
                {view === "overview" && (
                  <div className="flex flex-col gap-4">
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      <CorbelSegmented
                        tabs
                        label="Category scope"
                        items={[
                          { id: "all", label: "All Scope" },
                          { id: "technology", label: "Technology" },
                          { id: "science", label: "Science" },
                        ]}
                        value={scope}
                        onChange={(s) => setScope(s as EditorialScope)}
                      />
                      <p className="cb-faint flex items-center gap-1.5 text-[12.5px] max-md:hidden">
                        <Clock size={15} aria-hidden="true" />
                        Assigned scope telemetry
                      </p>
                      <div className="flex gap-2 max-sm:w-full">
                        <button
                          type="button"
                          className="cb-btn max-sm:flex-1"
                          onClick={() => go("articles")}
                        >
                          <BookOpen size={16} aria-hidden="true" />
                          Pipeline ({openQueueCount})
                        </button>
                        <button
                          type="button"
                          className="cb-btn cb-btn-ink max-sm:flex-1"
                          onClick={doExportCsv}
                        >
                          <Download size={16} aria-hidden="true" />
                          Export CSV
                        </button>
                      </div>
                    </div>

                    <div className="@container">
                      <div className="grid grid-cols-12 gap-4 max-sm:gap-3">
                        <section
                          aria-label="Scoped editorial metrics"
                          className="col-span-12 grid grid-cols-2 gap-4 max-sm:gap-2.5 @[760px]:grid-cols-4"
                        >
                          <StudioKpiTile
                            i={0}
                            tone="sky"
                            label="Scoped Views"
                            tip="Total reads on articles inside your assigned categories."
                            value={viewsNow}
                            format={num}
                            delta={k.viewsD}
                            more="View readership"
                            onMore={() => go("articles")}
                          >
                            <span className="flex h-[42px] items-stretch gap-[5px]">
                              {last3.map((val, idx) => (
                                <span
                                  key={idx}
                                  className="cb-well relative w-[13px] overflow-hidden rounded-[5px]"
                                >
                                  <motion.span
                                    className="absolute inset-0 rounded-[5px]"
                                    style={{
                                      background:
                                        idx === 2
                                          ? "var(--cb-primary)"
                                          : "var(--cb-c2)",
                                    }}
                                    initial={{ y: "100%" }}
                                    animate={{
                                      y: `${fillY(val * 0.9, Math.max(...last3))}%`,
                                    }}
                                    transition={{
                                      duration: 1,
                                      ease: EXPO,
                                      delay: 0.4 + idx * 0.08,
                                    }}
                                  />
                                </span>
                              ))}
                            </span>
                          </StudioKpiTile>

                          <StudioKpiTile
                            i={1}
                            tone="mint"
                            label="Published Live"
                            tip="Published articles currently live to readers in your scope."
                            value={publishedNow}
                            format={num}
                            delta={k.publishedD}
                            more="Open articles"
                            onMore={() => go("articles")}
                          >
                            <svg
                              viewBox="0 0 84 40"
                              className="h-10 w-[84px] overflow-visible"
                            >
                              <motion.path
                                d="M4 34 L16 28 L28 30 L40 20 L52 22 L64 14 L80 8"
                                fill="none"
                                stroke="var(--cb-c1)"
                                strokeWidth={2.2}
                                strokeLinecap="round"
                                initial={{ pathLength: 0 }}
                                animate={{ pathLength: 1 }}
                                transition={{ duration: 1.2, ease: IN_OUT }}
                              />
                              <circle
                                cx="80"
                                cy="8"
                                r="3.2"
                                fill="var(--cb-surface)"
                                stroke="var(--cb-c1)"
                                strokeWidth={2.2}
                              />
                            </svg>
                          </StudioKpiTile>

                          <StudioKpiTile
                            i={2}
                            tone="lemon"
                            label="Monthly Quota"
                            tip="Published output against monthly desk goal."
                            value={k.published}
                            format={(n) => `${Math.round(n)} / ${k.targetQuota}`}
                            delta={0.08}
                            more="Compose draft"
                            onMore={() => go("articles")}
                          >
                            <span className="relative h-[46px] w-[46px]">
                              <svg viewBox="0 0 44 44" className="h-full w-full -rotate-90">
                                <circle
                                  cx="22"
                                  cy="22"
                                  r="17"
                                  fill="none"
                                  strokeWidth={5}
                                  stroke="var(--cb-well)"
                                />
                                <motion.circle
                                  cx="22"
                                  cy="22"
                                  r="17"
                                  fill="none"
                                  strokeWidth={5}
                                  stroke="var(--cb-c3)"
                                  strokeLinecap="round"
                                  initial={{ pathLength: 0 }}
                                  animate={{
                                    pathLength: Math.min(
                                      1,
                                      k.published / k.targetQuota,
                                    ),
                                  }}
                                  transition={{ duration: 1.3, ease: IN_OUT }}
                                />
                              </svg>
                              <b className="absolute inset-0 grid place-items-center text-[11px] font-semibold">
                                {Math.round((k.published / k.targetQuota) * 100)}%
                              </b>
                            </span>
                          </StudioKpiTile>

                          <StudioKpiTile
                            i={3}
                            tone="coral"
                            label="Engagement Rate"
                            tip="Share of article views converting into likes, bookmarks, or comments."
                            value={k.engagement}
                            format={(n) => pct(n, 1)}
                            delta={k.engagementD}
                            points
                            more="Moderate comments"
                            onMore={() => go("comments")}
                          >
                            <span className="flex h-[42px] items-stretch gap-[3px]">
                              {[0.4, 0.52, 0.48, 0.68, 0.62, 0.78, 0.65, 0.88].map(
                                (eq, idx) => (
                                  <span
                                    key={idx}
                                    className="cb-well relative w-[5px] overflow-hidden rounded-[3px]"
                                  >
                                    <motion.span
                                      className="absolute inset-0 rounded-[3px]"
                                      style={{
                                        background:
                                          idx === 7
                                            ? "var(--cb-primary)"
                                            : "var(--cb-c2)",
                                      }}
                                      initial={{ y: "100%" }}
                                      animate={{ y: `${fillY(eq, 1)}%` }}
                                      transition={{
                                        duration: 0.9,
                                        ease: EXPO,
                                        delay: 0.4 + idx * 0.04,
                                      }}
                                    />
                                  </span>
                                ),
                              )}
                            </span>
                          </StudioKpiTile>
                        </section>

                        <CorbelLand
                          i={1}
                          className="cb-ocean col-span-12 flex flex-col p-5 max-sm:p-4 @[700px]:grid @[700px]:grid-cols-2 @[700px]:items-center @[700px]:gap-x-6 @[1100px]:col-span-4 @[1100px]:flex"
                          label="Editorial performance"
                        >
                          <header className="mb-3.5 flex min-h-8 items-center @[700px]:col-span-2">
                            <h2 className="flex items-center gap-1.5 text-[15px] font-semibold">
                              Editorial Performance{" "}
                              <CorbelInfoDot text="Score out of 100 from readership growth, completion rate, and moderation SLA." />
                            </h2>
                          </header>
                          <CorbelGauge
                            score={k.score}
                            scoreD={k.scoreD}
                            ariaLabel={`Editorial score ${k.score} of 100`}
                          />
                          <div className="flex flex-col @[1100px]:contents">
                            <div className="mt-4 grid gap-1">
                              <h3 className="text-sm font-semibold">{k.note[0]}</h3>
                              <p className="cb-muted text-[12.5px]">{k.note[1]}</p>
                            </div>
                            <Link
                              href="/auditor/articles/new"
                              className="mt-auto inline-flex items-center gap-1.5 self-start pt-3.5 text-[12.5px] font-semibold underline decoration-[var(--cb-line-2)] underline-offset-[3px] hover:decoration-current"
                            >
                              Compose a new story{" "}
                              <ArrowRight size={14} aria-hidden="true" />
                            </Link>
                          </div>
                        </CorbelLand>

                        <CorbelLand
                          i={2}
                          className="cb-pane col-span-12 p-5 max-sm:p-4 @[1100px]:col-span-8"
                          label="Monthly Readership"
                        >
                          <ReadershipChart scope={scope} />
                        </CorbelLand>

                        <CorbelLand
                          i={3}
                          className="cb-pane col-span-12 p-5 max-sm:p-4 @[1100px]:col-span-7"
                          label="Reader visits by time"
                        >
                          <StudioHeatmap scope={scope} />
                        </CorbelLand>

                        <CorbelLand
                          i={4}
                          className="cb-pane col-span-12 p-5 max-sm:p-4 @[1100px]:col-span-5"
                          label="Audience sources"
                        >
                          <StudioDonut scope={scope} />
                        </CorbelLand>
                      </div>
                    </div>
                  </div>
                )}

                {view === "articles" && (
                  <div className="flex flex-col gap-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <CorbelSegmented
                        tabs
                        label="Editorial stage"
                        items={[
                          { id: "ALL", label: "All" },
                          { id: "DRAFT", label: "Drafts" },
                          { id: "IN_REVIEW", label: "In review" },
                          { id: "SCHEDULED", label: "Scheduled" },
                          { id: "PUBLISHED", label: "Published" },
                        ]}
                        counts={stageCounts}
                        value={stageFilter}
                        onChange={(s) =>
                          setStageFilter(s as "ALL" | PipelineStage)
                        }
                      />

                      <div className="flex flex-1 items-center gap-2.5 sm:max-w-sm">
                        <label className="relative flex-1">
                          <span className="sr-only">Search articles</span>
                          <Search
                            size={16}
                            className="cb-faint pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
                            aria-hidden="true"
                          />
                          <input
                            className="cb-input rounded-full pl-9"
                            placeholder="Search title or slug..."
                            value={articleSearch}
                            onChange={(e) => setArticleSearch(e.target.value)}
                          />
                        </label>
                        <Link
                          href="/auditor/articles/new"
                          className="cb-btn cb-btn-ink"
                        >
                          <PenSquare size={15} aria-hidden="true" />
                          New
                        </Link>
                      </div>
                    </div>

                    <div className="cb-pane overflow-hidden">
                      <div className="cb-scroll overflow-x-auto">
                        <table className="w-full border-collapse text-[13.5px]">
                          <thead>
                            <tr className="cb-muted bg-[var(--cb-surface-2)] text-left text-xs">
                              <th className="border-b border-[var(--cb-line)] py-2.5 pl-5 pr-3.5 font-semibold">
                                Headline &amp; Slug
                              </th>
                              <th className="border-b border-[var(--cb-line)] px-3.5 py-2.5 font-semibold">
                                Category
                              </th>
                              <th className="border-b border-[var(--cb-line)] px-3.5 py-2.5 font-semibold">
                                Words
                              </th>
                              <th className="border-b border-[var(--cb-line)] px-3.5 py-2.5 text-right font-semibold">
                                Views
                              </th>
                              <th className="border-b border-[var(--cb-line)] py-2.5 pl-3.5 pr-5 font-semibold">
                                Stage
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredArticles.map((art) => (
                              <tr
                                key={art.id}
                                tabIndex={0}
                                onClick={() => setSelectedArticleId(art.id)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault();
                                    setSelectedArticleId(art.id);
                                  }
                                }}
                                className="cb-row cursor-pointer border-b border-[var(--cb-line)] last:border-b-0"
                              >
                                <td className="py-3 pl-5 pr-3.5">
                                  <b className="block font-semibold">
                                    {art.title}
                                  </b>
                                  <small className="cb-faint font-mono text-[11px]">
                                    /{art.categorySlug}/{art.slug}
                                  </small>
                                </td>
                                <td className="px-3.5 py-3">
                                  {art.categoryName}
                                </td>
                                <td className="cb-muted px-3.5 py-3">
                                  {art.wordCount.toLocaleString()}
                                </td>
                                <td className="px-3.5 py-3 text-right font-semibold">
                                  {art.views.toLocaleString()}
                                </td>
                                <td className="py-3 pl-3.5 pr-5">
                                  <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium">
                                    <span
                                      className="h-2 w-2 rounded-full"
                                      style={{ background: STAGE_DOT[art.status] }}
                                    />
                                    {STAGE_LABEL[art.status]}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {view === "comments" && (
                  <div className="flex flex-col gap-4">
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      <CorbelSegmented
                        tabs
                        label="Comment moderation filter"
                        items={[
                          { id: "ALL", label: "All" },
                          { id: "VISIBLE", label: "Visible" },
                          { id: "PENDING", label: "Pending" },
                          { id: "HIDDEN", label: "Hidden" },
                        ]}
                        value={commentFilter}
                        onChange={(f) =>
                          setCommentFilter(
                            f as "ALL" | "VISIBLE" | "PENDING" | "HIDDEN",
                          )
                        }
                      />
                      <Link href="/auditor/comments" className="cb-btn cb-btn-sm">
                        Full Moderation View <ArrowRight size={14} />
                      </Link>
                    </div>

                    <div className="grid gap-3">
                      {filteredComments.map((cmt) => (
                        <div
                          key={cmt.id}
                          className="cb-pane grid gap-3 p-5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="cb-faint text-xs font-semibold">
                                On: {cmt.articleTitle}
                              </p>
                              <p className="text-[15px] font-semibold">
                                {cmt.authorName}{" "}
                                <span className="cb-faint text-xs font-normal">
                                  · {cmt.createdAt} · {cmt.flags} flags
                                </span>
                              </p>
                            </div>
                            <span
                              className="rounded-full px-3 py-1 text-xs font-bold"
                              style={{
                                background:
                                  cmt.status === "VISIBLE"
                                    ? "var(--cb-up-soft)"
                                    : cmt.status === "HIDDEN"
                                      ? "var(--cb-down-soft)"
                                      : "var(--cb-warn-soft)",
                                color:
                                  cmt.status === "VISIBLE"
                                    ? "var(--cb-up)"
                                    : cmt.status === "HIDDEN"
                                      ? "var(--cb-down)"
                                      : "var(--cb-warn)",
                              }}
                            >
                              {cmt.status}
                            </span>
                          </div>
                          <p className="cb-muted text-[14px] leading-relaxed">
                            {cmt.content}
                          </p>
                          <div className="flex flex-wrap gap-2 border-t border-[var(--cb-line)] pt-3">
                            <button
                              type="button"
                              className="cb-btn cb-btn-sm"
                              onClick={() => moderateComment(cmt.id, "VISIBLE")}
                            >
                              <Check size={14} aria-hidden="true" />
                              Approve
                            </button>
                            <button
                              type="button"
                              className="cb-btn cb-btn-sm"
                              onClick={() => moderateComment(cmt.id, "HIDDEN")}
                            >
                              <EyeOff size={14} aria-hidden="true" />
                              Hide
                            </button>
                            <button
                              type="button"
                              className="cb-btn cb-btn-ink cb-btn-sm ml-auto"
                              onClick={() => setEscalatingComment(cmt)}
                            >
                              <Flag size={14} aria-hidden="true" />
                              Escalate to Super Admin
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {view === "settings" && (
                  <div className="grid gap-4 pb-2">
                    <div className="cb-pane grid gap-4 p-5">
                      <div>
                        <h2 className="text-[17px] font-semibold">Appearance</h2>
                        <p className="cb-faint text-[13px]">
                          Switch theme or Corbel colour palette instantly.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--cb-line)] pt-4">
                        <div>
                          <b className="font-semibold">Theme</b>
                          <p className="cb-faint text-xs">
                            Light editorial desk or dark focus mode.
                          </p>
                        </div>
                        <CorbelSegmented<CorbelTheme>
                          label="Theme"
                          items={[
                            { id: "light", label: "Light" },
                            { id: "dark", label: "Dark" },
                          ]}
                          value={theme}
                          onChange={(t) =>
                            setThemeTo(
                              t,
                              document.activeElement instanceof HTMLElement
                                ? document.activeElement
                                : null,
                            )
                          }
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--cb-line)] pt-4">
                        <div>
                          <b id="cb-set-pal" className="font-semibold">
                            Colour Palette
                          </b>
                          <p className="cb-faint text-xs">
                            Choose Pastel, Mono, Ocean, or Sage.
                          </p>
                        </div>
                        <CorbelPalettePicker
                          value={palette}
                          onChange={setPalette}
                        />
                      </div>
                    </div>

                    <div className="cb-pane grid gap-4 p-5">
                      <div>
                        <h2 className="text-[17px] font-semibold">
                          Assigned Scope &amp; RBAC Permissions
                        </h2>
                        <p className="cb-faint text-[13px]">
                          Enforced on the server by Super Admin policy.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {(permissions.length > 0
                          ? permissions
                          : [
                              "article:create",
                              "article:edit_own",
                              "article:publish",
                              "comment:moderate_assigned",
                              "moderation_case:create",
                            ]
                        ).map((perm) => (
                          <span
                            key={perm}
                            className="cb-well rounded-full px-3 py-1 font-mono text-xs"
                          >
                            {perm}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="cb-pane grid gap-4 p-5">
                      <div>
                        <h2 className="text-[17px] font-semibold">
                          Studio Alerts
                        </h2>
                        <p className="cb-faint text-[13px]">
                          Notification rules for comments and scheduled releases.
                        </p>
                      </div>
                      <div className="grid gap-3 border-t border-[var(--cb-line)] pt-3">
                        <div className="flex items-center justify-between">
                          <span>New comments on my articles</span>
                          <CorbelSwitch
                            label="New comments"
                            on={notifyPrefs.comments}
                            onChange={(v) =>
                              setNotifyPrefs((p) => ({ ...p, comments: v }))
                            }
                          />
                        </div>
                        <div className="flex items-center justify-between">
                          <span>Outbox email dispatch confirmation</span>
                          <CorbelSwitch
                            label="Outbox confirmation"
                            on={notifyPrefs.publishOutbox}
                            onChange={(v) =>
                              setNotifyPrefs((p) => ({
                                ...p,
                                publishOutbox: v,
                              }))
                            }
                          />
                        </div>
                      </div>
                    </div>

                    {dirtyNotify && (
                      <div className="cb-float sticky bottom-4 z-20 flex items-center gap-2 rounded-full p-2 pl-4">
                        <span className="flex-1 text-sm font-semibold">
                          Unsaved preference changes
                        </span>
                        <button
                          type="button"
                          className="cb-btn cb-btn-ghost cb-btn-sm"
                          onClick={() => setNotifyPrefs(savedNotifyPrefs)}
                        >
                          Discard
                        </button>
                        <button
                          type="button"
                          className="cb-btn cb-btn-ink cb-btn-sm"
                          onClick={() => {
                            setSavedNotifyPrefs(notifyPrefs);
                            toast("Studio settings saved");
                          }}
                        >
                          Save
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>

        {/* Slide-over Pipeline Sheet */}
        <CorbelSheet
          open={Boolean(selectedArticle)}
          onClose={() => setSelectedArticleId(null)}
          title={selectedArticle?.categoryName ?? "Article"}
          footer={
            selectedArticle && (
              <div className="flex w-full items-center justify-between gap-2">
                <Link
                  href={`/articles/${selectedArticle.categorySlug}/${selectedArticle.slug}`}
                  className="cb-btn"
                >
                  <Eye size={15} aria-hidden="true" />
                  Preview
                </Link>
                {STAGE_FLOW.indexOf(selectedArticle.status) <
                STAGE_FLOW.length - 1 ? (
                  <button
                    type="button"
                    className="cb-btn cb-btn-ink"
                    onClick={() => void advanceStage(selectedArticle.id)}
                  >
                    Advance to{" "}
                    {
                      STAGE_LABEL[
                        STAGE_FLOW[
                          STAGE_FLOW.indexOf(selectedArticle.status) + 1
                        ]!
                      ]
                    }
                  </button>
                ) : (
                  <button
                    type="button"
                    className="cb-btn cb-btn-ink"
                    onClick={() => setSelectedArticleId(null)}
                  >
                    Done
                  </button>
                )}
              </div>
            )
          }
        >
          {selectedArticle && (
            <>
              <div>
                <h3 className="text-lg font-bold leading-snug">
                  {selectedArticle.title}
                </h3>
                <p className="cb-faint mt-1 font-mono text-xs">
                  /{selectedArticle.categorySlug}/{selectedArticle.slug}
                </p>
              </div>
              <ol className="relative grid list-none grid-cols-4 p-0">
                <span
                  className="cb-well absolute left-[12%] right-[12%] top-[13px] h-[3px] rounded-full"
                  aria-hidden="true"
                >
                  <span
                    className="block h-full rounded-full bg-[var(--cb-primary)] transition-all"
                    style={{
                      width: `${(STAGE_FLOW.indexOf(selectedArticle.status) / 3) * 100}%`,
                    }}
                  />
                </span>
                {STAGE_FLOW.map((st, idx) => {
                  const reach = STAGE_FLOW.indexOf(selectedArticle.status);
                  const done = idx <= reach;
                  return (
                    <li
                      key={st}
                      className="relative grid justify-items-center gap-1.5 text-center"
                    >
                      <span
                        className={`grid h-7 w-7 place-items-center rounded-full text-[11px] font-bold ${done ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]" : "bg-[var(--cb-surface)] shadow-[inset_0_0_0_1.5px_var(--cb-line-2)] cb-faint"}`}
                      >
                        {done ? <Check size={14} /> : idx + 1}
                      </span>
                      <span className="text-[11px] font-medium">
                        {STAGE_LABEL[st]}
                      </span>
                    </li>
                  );
                })}
              </ol>
              <div className="grid grid-cols-2 gap-3">
                <div className="cb-well rounded-[14px] p-3.5">
                  <p className="cb-faint text-xs font-semibold">Word Count</p>
                  <p className="text-base font-bold">
                    {selectedArticle.wordCount.toLocaleString()}
                  </p>
                </div>
                <div className="cb-well rounded-[14px] p-3.5">
                  <p className="cb-faint text-xs font-semibold">Views</p>
                  <p className="text-base font-bold">
                    {selectedArticle.views.toLocaleString()}
                  </p>
                </div>
              </div>
            </>
          )}
        </CorbelSheet>

        {/* Escalate Comment Sheet */}
        <CorbelSheet
          open={Boolean(escalatingComment)}
          onClose={() => setEscalatingComment(null)}
          title="Escalate to Super Admin"
        >
          {escalatingComment && (
            <form onSubmit={submitEscalation} className="grid gap-4">
              <div className="cb-well flex items-start gap-2.5 rounded-[14px] p-3.5">
                <AlertTriangle
                  size={18}
                  className="mt-0.5 shrink-0 text-[var(--cb-down)]"
                />
                <p className="text-xs leading-relaxed">
                  Reporting <strong>{escalatingComment.authorName}</strong>.
                  Super Admin inspects evidence and issues suspensions or bans.
                </p>
              </div>
              <label className="grid gap-1.5">
                <span className="cb-muted text-xs font-semibold">Reason</span>
                <select
                  className="cb-input"
                  value={escalationReason}
                  onChange={(e) => setEscalationReason(e.target.value)}
                >
                  <option>Repeated malicious links</option>
                  <option>Coordinated spam</option>
                  <option>Harassment / Abusive language</option>
                  <option>Impersonation</option>
                </select>
              </label>
              <div className="cb-well rounded-[14px] p-3.5 text-xs italic">
                &ldquo;{escalatingComment.content}&rdquo;
              </div>
              <button type="submit" className="cb-btn cb-btn-ink">
                Submit Moderation Case
              </button>
            </form>
          )}
        </CorbelSheet>

        {/* Toasts */}
        <div
          className="pointer-events-none fixed inset-x-3 bottom-[92px] z-[90] grid justify-items-center gap-2 lg:bottom-[18px]"
          role="status"
          aria-live="polite"
        >
          <AnimatePresence>
            {toasts.map((t) => (
              <motion.div
                key={t.id}
                layout
                className="pointer-events-auto flex max-w-[min(400px,calc(100vw-36px))] items-center gap-2.5 rounded-full bg-[var(--cb-pill)] py-2.5 pl-2.5 pr-4 text-[13.5px] font-semibold text-[var(--cb-on-pill)] shadow-[var(--cb-shadow-pop)]"
                initial={{ opacity: 0, y: 16, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.98 }}
                transition={{ duration: 0.45, ease: BACK }}
              >
                <span className="grid h-[26px] w-[26px] flex-none place-items-center rounded-full bg-[var(--cb-mint)] text-[#14202a]">
                  <Check size={14} strokeWidth={2.4} aria-hidden="true" />
                </span>
                {t.text}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </MotionConfig>
  );
}
