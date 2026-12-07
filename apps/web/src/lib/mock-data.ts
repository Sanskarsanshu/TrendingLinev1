import type {
  AdPlacementSlot,
  ArticleStatus,
  AuditorPermissionKey,
  CommentStatus,
  ModerationCaseStatus,
  ModerationSeverity,
  UserStatus,
} from "@trendinglines/shared-types";

/**
 * Phase 5 UI Preview Fixtures
 * Structured preview dataset used across Reader, Auditor, and Super Admin portals.
 * Replaced incrementally by live `/api/v1/*` NestJS endpoints in Milestone 4+.
 */

export interface CategoryFixture {
  id: string;
  name: string;
  slug: string;
  description: string;
  articleCount: number;
  subscriberCount: number;
  color: string;
}

export interface CreatorFixture {
  id: string;
  name: string;
  handle: string;
  designation: string;
  bio: string;
  followers: number;
  categories: string[];
  initials: string;
}

export interface ArticleFixture {
  id: string;
  title: string;
  slug: string;
  subtitle: string;
  excerpt: string;
  categorySlug: string;
  categoryName: string;
  authorId: string;
  authorName: string;
  authorRoleLabel: string;
  publishedAt: string;
  readTimeMinutes: number;
  views: number;
  likes: number;
  commentsCount: number;
  isBreaking?: boolean;
  isFeatured?: boolean;
  isSponsored?: boolean;
  sponsorName?: string;
  tags: string[];
  accentGradient: string;
  sections: {
    heading?: string;
    paragraphs: string[];
    bullets?: string[];
    quote?: string;
  }[];
}

export interface CommentFixture {
  id: string;
  articleId: string;
  articleTitle: string;
  authorName: string;
  authorRole: "READER" | "AUDITOR" | "SUPER_ADMIN";
  status: CommentStatus;
  content: string;
  createdAt: string;
  likes: number;
  flags: number;
  replies?: CommentFixture[];
}

export interface AuditorKanbanCard {
  id: string;
  title: string;
  category: string;
  status: Extract<ArticleStatus, "DRAFT" | "IN_REVIEW" | "SCHEDULED" | "PUBLISHED">;
  scheduledLabel?: string;
  updatedAgo: string;
  wordCount: number;
}

export interface ModerationCaseFixture {
  id: string;
  reportedUser: string;
  reportedEmail: string;
  reportedByAuditor: string;
  articleTitle: string;
  commentSnippet: string;
  reason: string;
  severity: ModerationSeverity;
  status: ModerationCaseStatus;
  createdAt: string;
  evidenceSummary: string;
}

export interface AuditorAccountFixture {
  id: string;
  name: string;
  email: string;
  designation: string;
  status: UserStatus;
  assignedCategories: string[];
  permissions: AuditorPermissionKey[];
  publishedCount: number;
  lastLogin: string;
}

export interface ReaderAccountFixture {
  id: string;
  name: string;
  email: string;
  status: UserStatus;
  provider: "EMAIL" | "GOOGLE" | "LINKED";
  subscriptionsCount: number;
  reportsCount: number;
  joinedAt: string;
}

export interface AdCampaignFixture {
  id: string;
  title: string;
  advertiser: string;
  placement: AdPlacementSlot;
  status: "ACTIVE" | "PAUSED" | "SCHEDULED";
  priority: number;
  impressions: number;
  clicks: number;
  startsAt: string;
  endsAt: string;
}

export interface AuditLogFixture {
  id: string;
  actor: string;
  role: "SUPER_ADMIN" | "AUDITOR" | "SYSTEM";
  action: string;
  entity: string;
  ipHash: string;
  createdAt: string;
}

export const CATEGORIES: CategoryFixture[] = [
  {
    id: "cat-tech",
    name: "Technology",
    slug: "technology",
    description: "Artificial intelligence, semiconductors, cybersecurity, and developer infrastructure.",
    articleCount: 42,
    subscriberCount: 18420,
    color: "#132e57",
  },
  {
    id: "cat-biz",
    name: "Business",
    slug: "business",
    description: "Capital markets, corporate strategy, startups, and macroeconomic policy.",
    articleCount: 31,
    subscriberCount: 14110,
    color: "#175a67",
  },
  {
    id: "cat-pol",
    name: "Politics",
    slug: "politics",
    description: "Legislation, governance, digital regulation, and public policy analysis.",
    articleCount: 28,
    subscriberCount: 11850,
    color: "#c81e2b",
  },
  {
    id: "cat-world",
    name: "World",
    slug: "world",
    description: "Geopolitics, climate summits, trade corridors, and international reporting.",
    articleCount: 35,
    subscriberCount: 15900,
    color: "#1e40af",
  },
  {
    id: "cat-health",
    name: "Health",
    slug: "health",
    description: "Biomedical breakthroughs, public health systems, and clinical innovation.",
    articleCount: 22,
    subscriberCount: 9320,
    color: "#15803d",
  },
  {
    id: "cat-sci",
    name: "Science",
    slug: "science",
    description: "Clean energy, space exploration, climate modeling, and fundamental research.",
    articleCount: 19,
    subscriberCount: 8740,
    color: "#6d28d9",
  },
  {
    id: "cat-arts",
    name: "Arts",
    slug: "arts",
    description: "Design culture, architecture, literature, and digital media.",
    articleCount: 16,
    subscriberCount: 6410,
    color: "#b45309",
  },
];

export const CREATORS: CreatorFixture[] = [
  {
    id: "cr-sanskar",
    name: "Tech by Sanskar",
    handle: "@techbysanskar",
    designation: "Senior Technology Auditor",
    bio: "Tracking AI systems, sovereign cloud infrastructure, and open-source software architecture.",
    followers: 12450,
    categories: ["Technology", "Science"],
    initials: "TS",
  },
  {
    id: "cr-meera",
    name: "Meera Nair",
    handle: "@meeranair",
    designation: "Global Markets Editor",
    bio: "Covering central banks, cross-border supply chains, and industrial energy transitions.",
    followers: 9810,
    categories: ["Business", "World"],
    initials: "MN",
  },
  {
    id: "cr-arjun",
    name: "Arjun Kulkarni",
    handle: "@arjunkulkarni",
    designation: "Policy & Civic Correspondent",
    bio: "Deep dives into data protection laws, urban infrastructure, and parliamentary policy.",
    followers: 7340,
    categories: ["Politics", "Health"],
    initials: "AK",
  },
];

export const BREAKING_TICKER_ITEMS = [
  {
    id: "tk-1",
    category: "world",
    slug: "global-leaders-convene-climate-grid-compact",
    headline: "Global leaders sign 2030 clean-grid financing compact at Geneva summit",
  },
  {
    id: "tk-2",
    category: "technology",
    slug: "open-weights-inference-efficiency-benchmark",
    headline: "New open-weights inference stack cuts data-center energy draw by 34%",
  },
  {
    id: "tk-3",
    category: "business",
    slug: "central-banks-coordinate-instant-settlement-rails",
    headline: "Asia-Pacific central banks test real-time cross-border trade settlement rails",
  },
  {
    id: "tk-4",
    category: "politics",
    slug: "digital-transparency-act-committee-review",
    headline: "Parliamentary panel advances Digital Transparency & AI Disclosure framework",
  },
];

export const ARTICLES: ArticleFixture[] = [
  {
    id: "art-1",
    title: "Global Leaders Convene for Clean-Grid & Climate Infrastructure Compact",
    slug: "global-leaders-convene-climate-grid-compact",
    subtitle:
      "Delegates from 44 nations commit to cross-border transmission corridors and verifiable industrial decarbonization metrics.",
    excerpt:
      "Ministers and grid operators agreed on standardized cross-border financing rules designed to accelerate utility-scale storage.",
    categorySlug: "world",
    categoryName: "World",
    authorId: "cr-meera",
    authorName: "Meera Nair",
    authorRoleLabel: "Global Markets Editor",
    publishedAt: "2026-12-07 · 12 min read",
    readTimeMinutes: 12,
    views: 48210,
    likes: 1340,
    commentsCount: 55,
    isFeatured: true,
    isBreaking: true,
    tags: ["Climate", "Infrastructure", "Energy", "Policy"],
    accentGradient: "from-[#0b192c] via-[#132e57] to-[#175a67]",
    sections: [
      {
        paragraphs: [
          "Energy ministers and sovereign development banks concluded three days of negotiations in Geneva with a binding framework to finance cross-border high-voltage interconnectors across South Asia, Europe, and ASEAN corridors.",
          "Unlike earlier non-binding pledges, the compact ties concessional capital directly to quarterly grid curtailment reductions and open telemetry reporting.",
        ],
      },
      {
        heading: "A Regional Focus on Grid Resilience",
        paragraphs: [
          "Grid bottlenecks—not generation hardware—have become the primary constraint on renewable deployment. Interconnecting neighboring balancing regions reduces reserve margin costs while stabilizing evening peak loads.",
        ],
        bullets: [
          "Standardized cross-border transmission tariff settlement",
          "Shared battery storage procurement pools for emerging grids",
          "Open-access grid congestion telemetry published every 15 minutes",
        ],
        quote:
          "Transmission is the quiet backbone of the energy transition—without shared corridors, clean electrons stay stranded.",
      },
      {
        heading: "What Comes Next for Capital Markets",
        paragraphs: [
          "Institutional bond desks expect the first tranche of green-grid sovereign notes to clear in Q1, establishing a benchmark yield curve for regulated transmission assets.",
        ],
      },
    ],
  },
  {
    id: "art-2",
    title: "The Future of Edge AI Inference & Sovereign Compute Clusters",
    slug: "open-weights-inference-efficiency-benchmark",
    subtitle:
      "Why quantized small language models and regional inference fabrics are reshaping enterprise software economics.",
    excerpt:
      "Engineering teams are shifting away from monolithic cloud endpoints toward verifiable, low-latency regional inference nodes.",
    categorySlug: "technology",
    categoryName: "Technology",
    authorId: "cr-sanskar",
    authorName: "Tech by Sanskar",
    authorRoleLabel: "Senior Technology Auditor",
    publishedAt: "2026-12-07 · 8 min read",
    readTimeMinutes: 8,
    views: 61420,
    likes: 2180,
    commentsCount: 84,
    isFeatured: true,
    isBreaking: true,
    tags: ["AI", "Infrastructure", "Cloud", "Compilers"],
    accentGradient: "from-[#0f172a] via-[#1e3a8a] to-[#0284c7]",
    sections: [
      {
        paragraphs: [
          "Over the past eighteen months, hardware utilization—not raw parameter count—has dictated real-world AI unit economics. Teams running structured domain workloads increasingly pair compact 7B–14B models with deterministic retrieval pipelines.",
        ],
      },
      {
        heading: "Latency, Compliance, and Cost Discipline",
        paragraphs: [
          "With data residency frameworks tightening globally, running inference inside local VPC boundaries gives publishers, fintechs, and hospitals predictable latency and clean audit trails.",
        ],
        bullets: [
          "34% lower watt-hours per million tokens under FP8 quantization",
          "Sub-45ms time-to-first-token on regional edge clusters",
          "Full cryptographic request logging for regulated industries",
        ],
      },
    ],
  },
  {
    id: "art-3",
    title: "Central Banks Coordinate Real-Time Cross-Border Settlement Rails",
    slug: "central-banks-coordinate-instant-settlement-rails",
    subtitle:
      "Interlinked instant payment switches aim to compress multi-day correspondent banking delays to seconds.",
    excerpt:
      "Treasury desks across six Asia-Pacific corridors completed live pilot settlements with automated FX liquidity routing.",
    categorySlug: "business",
    categoryName: "Business",
    authorId: "cr-meera",
    authorName: "Meera Nair",
    authorRoleLabel: "Global Markets Editor",
    publishedAt: "2026-12-07 · 6 min read",
    readTimeMinutes: 6,
    views: 31800,
    likes: 790,
    commentsCount: 31,
    isFeatured: true,
    tags: ["Fintech", "Banking", "Trade", "Markets"],
    accentGradient: "from-[#175a67] via-[#0f454f] to-[#0b192c]",
    sections: [
      {
        paragraphs: [
          "Cross-border B2B invoices have long suffered from opaque correspondent fees and T+2 settlement windows. The newly piloted multilateral switch links domestic fast-payment networks under unified ISO 20022 messaging.",
        ],
      },
    ],
  },
  {
    id: "art-4",
    title: "Parliamentary Panel Advances Digital Transparency & AI Disclosure Rules",
    slug: "digital-transparency-act-committee-review",
    subtitle:
      "Draft rules propose clear provenance labels for synthetic media alongside user-controlled recommendation transparency.",
    excerpt:
      "Lawmakers detailed tiered compliance obligations for large publishing platforms while safeguarding independent newsrooms.",
    categorySlug: "politics",
    categoryName: "Politics",
    authorId: "cr-arjun",
    authorName: "Arjun Kulkarni",
    authorRoleLabel: "Policy & Civic Correspondent",
    publishedAt: "2026-12-06 · 7 min read",
    readTimeMinutes: 7,
    views: 27490,
    likes: 615,
    commentsCount: 42,
    isFeatured: true,
    isBreaking: true,
    tags: ["Regulation", "Privacy", "DPDPA", "Media"],
    accentGradient: "from-[#7f1d1d] via-[#c81e2b] to-[#0b192c]",
    sections: [
      {
        paragraphs: [
          "The committee's revised draft separates commercial ad networks from independent editorial journalism while requiring verifiable audit trails for automated moderation decisions.",
        ],
      },
    ],
  },
  {
    id: "art-5",
    title: "Precision Diagnostics Cut Rural Screening Turnaround Under 4 Hours",
    slug: "precision-diagnostics-rural-screening",
    subtitle:
      "Portable isothermal assays paired with solar cold-chain hubs expand early detection across district clinics.",
    excerpt:
      "Field trials spanning 140 primary health centers show 97% concordance with centralized reference laboratories.",
    categorySlug: "health",
    categoryName: "Health",
    authorId: "cr-arjun",
    authorName: "Arjun Kulkarni",
    authorRoleLabel: "Policy & Civic Correspondent",
    publishedAt: "2026-12-06 · 5 min read",
    readTimeMinutes: 5,
    views: 19240,
    likes: 530,
    commentsCount: 19,
    tags: ["Public Health", "Biotech", "Diagnostics"],
    accentGradient: "from-[#14532d] via-[#15803d] to-[#175a67]",
    sections: [
      {
        paragraphs: [
          "Clinicians reported that same-day diagnostic confirmation sharply reduced patient drop-off between initial screening and follow-up treatment.",
        ],
      },
    ],
  },
  {
    id: "art-6",
    title: "Next-Generation Solid-State Electrolytes Pass 2,000-Cycle Endurance Tests",
    slug: "solid-state-electrolytes-endurance-breakthrough",
    subtitle:
      "Ceramic-polymer composite separators suppress dendrite formation at ambient operating temperatures.",
    excerpt:
      "Materials researchers demonstrated 92% capacity retention after 2,000 fast-charge cycles without external stack pressure.",
    categorySlug: "science",
    categoryName: "Science",
    authorId: "cr-sanskar",
    authorName: "Tech by Sanskar",
    authorRoleLabel: "Senior Technology Auditor",
    publishedAt: "2026-12-05 · 9 min read",
    readTimeMinutes: 9,
    views: 24910,
    likes: 880,
    commentsCount: 28,
    tags: ["Materials", "Energy Storage", "Research"],
    accentGradient: "from-[#3b0764] via-[#6d28d9] to-[#132e57]",
    sections: [
      {
        paragraphs: [
          "By grading ion conductivity across the cathode interface, researchers eliminated micro-cracking during rapid thermal cycling.",
        ],
      },
    ],
  },
  {
    id: "art-7",
    title: "Civic Architecture & Adaptive Timber Libraries in Dense Metropolises",
    slug: "civic-architecture-adaptive-timber-libraries",
    subtitle:
      "Public cultural spaces are adopting mass-timber modular bays to double reading rooms as acoustic community halls.",
    excerpt:
      "Architects across three continents are reimagining municipal libraries as low-carbon daylight sanctuaries.",
    categorySlug: "arts",
    categoryName: "Arts",
    authorId: "cr-arjun",
    authorName: "Arjun Kulkarni",
    authorRoleLabel: "Policy & Civic Correspondent",
    publishedAt: "2026-12-05 · 6 min read",
    readTimeMinutes: 6,
    views: 14320,
    likes: 410,
    commentsCount: 14,
    tags: ["Architecture", "Design", "Cities"],
    accentGradient: "from-[#78350f] via-[#b45309] to-[#2b3a30]",
    sections: [
      {
        paragraphs: [
          "Natural clerestory ventilation and cross-laminated timber beams cut embodied carbon by more than 45% compared with cast concrete shells.",
        ],
      },
    ],
  },
];

export const COMMENTS_FIXTURE: CommentFixture[] = [
  {
    id: "cmt-1",
    articleId: "art-2",
    articleTitle: "The Future of Edge AI Inference & Sovereign Compute Clusters",
    authorName: "Rahul Sharma",
    authorRole: "READER",
    status: "VISIBLE",
    content:
      "This breakdown of FP8 quantization vs latency on regional clusters is super clear. Are you seeing smaller teams use vLLM or custom TensorRT pipelines in production?",
    createdAt: "42 mins ago",
    likes: 18,
    flags: 0,
    replies: [
      {
        id: "cmt-1-r1",
        articleId: "art-2",
        articleTitle: "The Future of Edge AI Inference & Sovereign Compute Clusters",
        authorName: "Tech by Sanskar",
        authorRole: "AUDITOR",
        status: "VISIBLE",
        content:
          "Thanks for reading, Rahul! Most mid-sized teams start with vLLM for rapid deployment and switch critical hot paths to TensorRT-LLM once throughput stabilizes.",
        createdAt: "19 mins ago",
        likes: 11,
        flags: 0,
      },
    ],
  },
  {
    id: "cmt-2",
    articleId: "art-1",
    articleTitle: "Global Leaders Convene for Clean-Grid & Climate Infrastructure Compact",
    authorName: "Ananya Verma",
    authorRole: "READER",
    status: "PENDING",
    content:
      "Will the quarterly curtailment telemetry be exposed via a public API for independent researchers and climate journalists?",
    createdAt: "1 hour ago",
    likes: 4,
    flags: 0,
  },
  {
    id: "cmt-3",
    articleId: "art-4",
    articleTitle: "Parliamentary Panel Advances Digital Transparency & AI Disclosure Rules",
    authorName: "PromoBot_992",
    authorRole: "READER",
    status: "HIDDEN",
    content:
      "Guaranteed 400% crypto returns click my external shortlink immediately!!!",
    createdAt: "3 hours ago",
    likes: 0,
    flags: 7,
  },
];

export const AUDITOR_KANBAN_ITEMS: AuditorKanbanCard[] = [
  {
    id: "kan-1",
    title: "Zero-Trust API Gateways for Multi-Portal Newsrooms",
    category: "Technology",
    status: "DRAFT",
    updatedAgo: "25m ago",
    wordCount: 1140,
  },
  {
    id: "kan-2",
    title: "Q4 Sovereign Bond Yield Curve Outlook",
    category: "Business",
    status: "DRAFT",
    updatedAgo: "2h ago",
    wordCount: 860,
  },
  {
    id: "kan-3",
    title: "Subsea Fiber Redundancy Across the Indian Ocean",
    category: "Technology",
    status: "IN_REVIEW",
    updatedAgo: "4h ago",
    wordCount: 1620,
  },
  {
    id: "kan-4",
    title: "2027 Semiconductor Fabrication Capex Briefing",
    category: "Business",
    status: "SCHEDULED",
    scheduledLabel: "Tomorrow · 08:30 IST",
    updatedAgo: "1d ago",
    wordCount: 1490,
  },
  {
    id: "kan-5",
    title: "The Future of Edge AI Inference & Sovereign Compute Clusters",
    category: "Technology",
    status: "PUBLISHED",
    updatedAgo: "Today · 14:00",
    wordCount: 1850,
  },
];

export const MODERATION_CASES: ModerationCaseFixture[] = [
  {
    id: "MC-2041",
    reportedUser: "PromoBot_992",
    reportedEmail: "promobot992@example-spam.net",
    reportedByAuditor: "Arjun Kulkarni",
    articleTitle: "Parliamentary Panel Advances Digital Transparency & AI Disclosure Rules",
    commentSnippet: "Guaranteed 400% crypto returns click my external shortlink immediately!!!",
    reason: "Repeated malicious links & coordinated spam",
    severity: "HIGH",
    status: "PENDING",
    createdAt: "2026-12-07 18:10",
    evidenceSummary: "Posted 7 identical phishing links across 4 articles within 9 minutes; auto-flagged by 7 readers.",
  },
  {
    id: "MC-2040",
    reportedUser: "kiran_dev_01",
    reportedEmail: "kiran.dev01@example.com",
    reportedByAuditor: "Tech by Sanskar",
    articleTitle: "The Future of Edge AI Inference & Sovereign Compute Clusters",
    commentSnippet: "Targeted personal harassment against another commenter in reply thread.",
    reason: "Harassment / Abusive language",
    severity: "MEDIUM",
    status: "UNDER_REVIEW",
    createdAt: "2026-12-07 15:42",
    evidenceSummary: "Second warning in 14 days; prior comment hidden on 2026-11-29.",
  },
  {
    id: "MC-2038",
    reportedUser: "market_whisperer",
    reportedEmail: "whisper@example.org",
    reportedByAuditor: "Meera Nair",
    articleTitle: "Central Banks Coordinate Real-Time Cross-Border Settlement Rails",
    commentSnippet: "Impersonating official bank spokesperson in comment replies.",
    reason: "Fake account / Impersonation",
    severity: "CRITICAL",
    status: "RESOLVED",
    createdAt: "2026-12-06 11:20",
    evidenceSummary: "Account permanently banned; restricted email hash recorded.",
  },
];

export const AUDITOR_ACCOUNTS: AuditorAccountFixture[] = [
  {
    id: "aud-1",
    name: "Tech by Sanskar",
    email: "sanskar.auditor@trendinglines.com",
    designation: "Senior Technology Auditor",
    status: "ACTIVE",
    assignedCategories: ["Technology", "Science"],
    permissions: [
      "article:create",
      "article:edit_own",
      "article:publish",
      "article:schedule",
      "article:unpublish_own",
      "comment:moderate_assigned",
      "moderation_case:create",
      "analytics:view_own",
    ],
    publishedCount: 38,
    lastLogin: "Today · 19:12",
  },
  {
    id: "aud-2",
    name: "Meera Nair",
    email: "meera.nair@trendinglines.com",
    designation: "Global Markets Editor",
    status: "ACTIVE",
    assignedCategories: ["Business", "World"],
    permissions: [
      "article:create",
      "article:edit_own",
      "article:publish",
      "article:schedule",
      "comment:moderate_assigned",
      "moderation_case:create",
      "analytics:view_own",
    ],
    publishedCount: 29,
    lastLogin: "Today · 17:40",
  },
  {
    id: "aud-3",
    name: "Arjun Kulkarni",
    email: "arjun.kulkarni@trendinglines.com",
    designation: "Policy & Civic Correspondent",
    status: "ACTIVE",
    assignedCategories: ["Politics", "Health", "Arts"],
    permissions: [
      "article:create",
      "article:edit_own",
      "article:publish",
      "comment:moderate_assigned",
      "moderation_case:create",
      "analytics:view_own",
    ],
    publishedCount: 24,
    lastLogin: "Yesterday · 21:05",
  },
];

export const READER_ACCOUNTS: ReaderAccountFixture[] = [
  {
    id: "rdr-1",
    name: "Rahul Sharma",
    email: "rahul.sharma@example.com",
    status: "ACTIVE",
    provider: "GOOGLE",
    subscriptionsCount: 4,
    reportsCount: 0,
    joinedAt: "2026-10-14",
  },
  {
    id: "rdr-2",
    name: "Ananya Verma",
    email: "ananya.verma@example.com",
    status: "ACTIVE",
    provider: "EMAIL",
    subscriptionsCount: 3,
    reportsCount: 0,
    joinedAt: "2026-11-02",
  },
  {
    id: "rdr-3",
    name: "kiran_dev_01",
    email: "kiran.dev01@example.com",
    status: "SUSPENDED",
    provider: "EMAIL",
    subscriptionsCount: 1,
    reportsCount: 2,
    joinedAt: "2026-09-18",
  },
  {
    id: "rdr-4",
    name: "PromoBot_992",
    email: "promobot992@example-spam.net",
    status: "BANNED",
    provider: "EMAIL",
    subscriptionsCount: 0,
    reportsCount: 7,
    joinedAt: "2026-12-06",
  },
];

export const AD_CAMPAIGNS: AdCampaignFixture[] = [
  {
    id: "ad-1",
    title: "CloudScale Sovereign Compute Q4",
    advertiser: "CloudScale Systems",
    placement: "HOME_TOP_BANNER",
    status: "ACTIVE",
    priority: 10,
    impressions: 128400,
    clicks: 2410,
    startsAt: "2026-12-01",
    endsAt: "2026-12-31",
  },
  {
    id: "ad-2",
    title: "FinEdge Treasury Analytics",
    advertiser: "FinEdge India",
    placement: "HOME_SIDEBAR",
    status: "ACTIVE",
    priority: 8,
    impressions: 84200,
    clicks: 1390,
    startsAt: "2026-12-01",
    endsAt: "2027-01-15",
  },
  {
    id: "ad-3",
    title: "Developer Security Summit 2027",
    advertiser: "SecConf Global",
    placement: "ARTICLE_INLINE_1",
    status: "ACTIVE",
    priority: 7,
    impressions: 63900,
    clicks: 1120,
    startsAt: "2026-12-03",
    endsAt: "2026-12-28",
  },
  {
    id: "ad-4",
    title: "Sponsored Deep Dive: Green Grid Storage",
    advertiser: "VoltGrid Partners",
    placement: "SPONSORED_ARTICLE",
    status: "PAUSED",
    priority: 5,
    impressions: 19400,
    clicks: 310,
    startsAt: "2026-11-20",
    endsAt: "2026-12-20",
  },
];

export const AUDIT_LOGS: AuditLogFixture[] = [
  {
    id: "log-901",
    actor: "Sanskriti",
    role: "SUPER_ADMIN",
    action: "USER_BANNED",
    entity: "User(market_whisperer)",
    ipHash: "sha256:9f82...c1a",
    createdAt: "2026-12-07 19:05:12",
  },
  {
    id: "log-902",
    actor: "Tech by Sanskar",
    role: "AUDITOR",
    action: "ARTICLE_PUBLISHED",
    entity: "Article(open-weights-inference-efficiency-benchmark)",
    ipHash: "sha256:3b14...e88",
    createdAt: "2026-12-07 14:00:04",
  },
  {
    id: "log-903",
    actor: "Arjun Kulkarni",
    role: "AUDITOR",
    action: "MODERATION_CASE_RAISED",
    entity: "ModerationCase(MC-2041)",
    ipHash: "sha256:7d09...42f",
    createdAt: "2026-12-07 18:10:33",
  },
  {
    id: "log-904",
    actor: "Sanskriti",
    role: "SUPER_ADMIN",
    action: "AUDITOR_PERMISSIONS_UPDATED",
    entity: "Auditor(Meera Nair)",
    ipHash: "sha256:9f82...c1a",
    createdAt: "2026-12-06 16:22:47",
  },
  {
    id: "log-905",
    actor: "System Worker",
    role: "SYSTEM",
    action: "EMAIL_BATCH_DEDUPLICATED",
    entity: "Article(art-2) · 4,812 sent / 319 dupes merged",
    ipHash: "internal-worker",
    createdAt: "2026-12-07 14:00:11",
  },
];

export const WEEKLY_ACTIVITY_HEATMAP: {
  daypart: string;
  values: number[];
}[] = [
  { daypart: "12a–6a", values: [18, 16, 19, 21, 24, 31, 28] },
  { daypart: "6a–12p", values: [58, 62, 66, 61, 59, 74, 79] },
  { daypart: "12p–6p", values: [72, 76, 81, 88, 79, 92, 95] },
  { daypart: "6p–12a", values: [91, 86, 98, 94, 83, 71, 87] },
];
