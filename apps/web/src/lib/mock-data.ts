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
  avatarUrl?: string;
}

export interface ArticleImageItem {
  url: string;
  caption: string;
  credit?: string;
  label?: string;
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
  coverImage: string;
  coverCaption?: string;
  coverCredit?: string;
  gallery?: ArticleImageItem[];
  sections: {
    heading?: string;
    paragraphs: string[];
    bullets?: string[];
    quote?: string;
    image?: ArticleImageItem;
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
    avatarUrl:
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=240&q=80",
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
    avatarUrl:
      "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=240&q=80",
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
    avatarUrl:
      "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=240&q=80",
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
    coverImage:
      "https://images.unsplash.com/photo-1509391366360-2e959784a276?auto=format&fit=crop&w=1600&q=85",
    coverCaption:
      "Utility-scale photovoltaic arrays feeding newly synchronized regional balancing corridors.",
    coverCredit: "TrendingLines Visual Desk / Geneva Summit Dispatch",
    gallery: [
      {
        url: "https://images.unsplash.com/photo-1509391366360-2e959784a276?auto=format&fit=crop&w=1600&q=85",
        label: "Solar Array Corridor",
        caption: "Utility-scale photovoltaic arrays feeding regional balancing corridors.",
        credit: "Geneva Energy Visual Desk",
      },
      {
        url: "https://images.unsplash.com/photo-1466611653911-95081537e5b7?auto=format&fit=crop&w=1400&q=85",
        label: "Offshore Wind Dispatch",
        caption: "Offshore and coastal wind turbines integrated under cross-border dispatch rules.",
        credit: "North Sea Telemetry Pool",
      },
      {
        url: "https://images.unsplash.com/photo-1473341304170-971dccb5ac1e?auto=format&fit=crop&w=1400&q=85",
        label: "HVDC Interconnectors",
        caption: "High-voltage interconnector corridors linking neighboring grid zones.",
        credit: "ASEAN Infrastructure Review",
      },
      {
        url: "https://images.unsplash.com/photo-1532601224476-15c79f2f7a51?auto=format&fit=crop&w=1400&q=85",
        label: "Grid Stabilization",
        caption: "Clean transmission infrastructure engineered for evening peak stability.",
        credit: "TrendingLines Field Archive",
      },
    ],
    sections: [
      {
        paragraphs: [
          "Energy ministers and sovereign development banks concluded three days of negotiations in Geneva with a binding framework to finance cross-border high-voltage interconnectors across South Asia, Europe, and ASEAN corridors.",
          "Unlike earlier non-binding pledges, the compact ties concessional capital directly to quarterly grid curtailment reductions and open telemetry reporting.",
        ],
        image: {
          url: "https://images.unsplash.com/photo-1466611653911-95081537e5b7?auto=format&fit=crop&w=1400&q=85",
          caption:
            "Coastal wind generation parks will share dynamic reserve capacity across borders under the Geneva compact.",
          credit: "TrendingLines Energy Desk",
        },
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
    coverImage:
      "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=1600&q=85",
    coverCaption:
      "High-density sovereign compute racks inside a regional low-latency inference colocation hall.",
    coverCredit: "Tech by Sanskar / Compute Infrastructure Desk",
    gallery: [
      {
        url: "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=1600&q=85",
        label: "Sovereign Racks",
        caption: "Regional sovereign compute clusters running quantized FP8 inference.",
        credit: "Compute Systems Lab",
      },
      {
        url: "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1400&q=85",
        label: "Silicon Interconnect",
        caption: "Custom silicon interconnects reducing memory-bandwidth bottlenecks.",
        credit: "Hardware Benchmark Pool",
      },
      {
        url: "https://images.unsplash.com/photo-1597852074816-d933c7d2b988?auto=format&fit=crop&w=1400&q=85",
        label: "Edge Colocation",
        caption: "Thermal-managed inference blades inside low-PUE edge facilities.",
        credit: "Cloud Telemetry Archive",
      },
      {
        url: "https://images.unsplash.com/photo-1620712943543-bcc4688e7485?auto=format&fit=crop&w=1400&q=85",
        label: "Retrieval Architecture",
        caption: "Deterministic retrieval pipelines paired with compact domain models.",
        credit: "TrendingLines Tech Desk",
      },
    ],
    sections: [
      {
        paragraphs: [
          "Over the past eighteen months, hardware utilization—not raw parameter count—has dictated real-world AI unit economics. Teams running structured domain workloads increasingly pair compact 7B–14B models with deterministic retrieval pipelines.",
        ],
        image: {
          url: "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1400&q=85",
          caption:
            "Memory-bandwidth efficiency and FP8 kernel fusion have emerged as the primary levers behind sub-50ms inference.",
          credit: "Tech by Sanskar",
        },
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
        quote:
          "The winning inference architecture in 2027 isn't the largest cluster—it's the one closest to verified domain memory.",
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
    coverImage:
      "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1600&q=85",
    coverCaption:
      "Financial clearing hubs across Asia-Pacific are linking domestic fast-payment networks directly.",
    coverCredit: "TrendingLines Markets Desk",
    gallery: [
      {
        url: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1600&q=85",
        label: "Clearing District",
        caption: "Asia-Pacific clearing centers participating in multilateral rail pilots.",
        credit: "Markets Desk",
      },
      {
        url: "https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?auto=format&fit=crop&w=1400&q=85",
        label: "FX Liquidity Desk",
        caption: "Real-time FX liquidity routing and automated treasury telemetry.",
        credit: "Treasury Systems Pool",
      },
      {
        url: "https://images.unsplash.com/photo-1526304640581-d334cdbbf45e?auto=format&fit=crop&w=1400&q=85",
        label: "Settlement Corridor",
        caption: "Cross-border settlement corridors compressing T+2 delays into seconds.",
        credit: "Global Trade Monitor",
      },
    ],
    sections: [
      {
        paragraphs: [
          "Cross-border B2B invoices have long suffered from opaque correspondent fees and T+2 settlement windows. The newly piloted multilateral switch links domestic fast-payment networks under unified ISO 20022 messaging.",
        ],
        image: {
          url: "https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?auto=format&fit=crop&w=1400&q=85",
          caption: "Treasury desks observed instant FX quote locks across participating corridors.",
          credit: "Markets Visual Desk",
        },
      },
      {
        heading: "ISO 20022 & Treasury Transparency",
        paragraphs: [
          "By standardizing remittance metadata and atomic FX escrow legs, mid-market exporters gain predictable working-capital finality without multi-hop intermediary deductions.",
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
    coverImage:
      "https://images.unsplash.com/photo-1541872703-74c5e44368f9?auto=format&fit=crop&w=1600&q=85",
    coverCaption:
      "Civic oversight hearings reviewed mandatory provenance labeling and editorial independence protections.",
    coverCredit: "TrendingLines Civic Bureau",
    gallery: [
      {
        url: "https://images.unsplash.com/photo-1541872703-74c5e44368f9?auto=format&fit=crop&w=1600&q=85",
        label: "Committee Hall",
        caption: "Parliamentary committee hearings on synthetic media provenance.",
        credit: "Civic Bureau",
      },
      {
        url: "https://images.unsplash.com/photo-1529107386315-e1a2ed48a620?auto=format&fit=crop&w=1400&q=85",
        label: "Legislative Review",
        caption: "Legislative review of platform audit trails and editorial safeguards.",
        credit: "Policy Desk",
      },
      {
        url: "https://images.unsplash.com/photo-1555848962-6e79363ec58f?auto=format&fit=crop&w=1400&q=85",
        label: "Public Briefing",
        caption: "Public consultation chambers examining recommendation transparency.",
        credit: "Press Gallery",
      },
    ],
    sections: [
      {
        paragraphs: [
          "The committee's revised draft separates commercial ad networks from independent editorial journalism while requiring verifiable audit trails for automated moderation decisions.",
        ],
        image: {
          url: "https://images.unsplash.com/photo-1529107386315-e1a2ed48a620?auto=format&fit=crop&w=1400&q=85",
          caption: "Lawmakers adopted explicit safeguards distinguishing sponsored placements from newsroom reporting.",
          credit: "Policy & Civic Desk",
        },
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
    coverImage:
      "https://images.unsplash.com/photo-1579154204601-01588f351e67?auto=format&fit=crop&w=1600&q=85",
    coverCaption:
      "District diagnostic teams validating rapid point-of-care isothermal assay cartridges.",
    coverCredit: "TrendingLines Health Desk",
    gallery: [
      {
        url: "https://images.unsplash.com/photo-1579154204601-01588f351e67?auto=format&fit=crop&w=1600&q=85",
        label: "Assay Validation",
        caption: "Portable isothermal diagnostic assays deployed across district clinics.",
        credit: "Public Health Archive",
      },
      {
        url: "https://images.unsplash.com/photo-1582719471384-894fbb16e074?auto=format&fit=crop&w=1400&q=85",
        label: "Microscopy Check",
        caption: "Rapid sample verification achieving 97% concordance with central labs.",
        credit: "District Health Study",
      },
      {
        url: "https://images.unsplash.com/photo-1576091160550-2173dba999ef?auto=format&fit=crop&w=1400&q=85",
        label: "Clinical Follow-up",
        caption: "Same-day digital results streamlining clinical follow-up.",
        credit: "Primary Care Network",
      },
    ],
    sections: [
      {
        paragraphs: [
          "Clinicians reported that same-day diagnostic confirmation sharply reduced patient drop-off between initial screening and follow-up treatment.",
        ],
        image: {
          url: "https://images.unsplash.com/photo-1582719471384-894fbb16e074?auto=format&fit=crop&w=1400&q=85",
          caption: "Field units achieved reference-grade accuracy inside solar-buffered clinics.",
          credit: "TrendingLines Health Desk",
        },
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
    coverImage:
      "https://images.unsplash.com/photo-1532187863486-abf9dbad1b69?auto=format&fit=crop&w=1600&q=85",
    coverCaption:
      "Composite electrolyte formulation tested under prolonged ambient fast-charge cycling.",
    coverCredit: "TrendingLines Science Desk",
    gallery: [
      {
        url: "https://images.unsplash.com/photo-1532187863486-abf9dbad1b69?auto=format&fit=crop&w=1600&q=85",
        label: "Separator Synthesis",
        caption: "Ceramic-polymer separator synthesis in controlled materials labs.",
        credit: "Electrochemistry Review",
      },
      {
        url: "https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&w=1400&q=85",
        label: "Endurance Rig",
        caption: "Electrochemical cycling test rigs logging 2,000 fast-charge cycles.",
        credit: "Battery Materials Consortium",
      },
      {
        url: "https://images.unsplash.com/photo-1507413245164-6160d8298b31?auto=format&fit=crop&w=1400&q=85",
        label: "Interface Analysis",
        caption: "Microstructure analysis confirming dendrite suppression at ambient temperature.",
        credit: "Science Visual Desk",
      },
    ],
    sections: [
      {
        paragraphs: [
          "By grading ion conductivity across the cathode interface, researchers eliminated micro-cracking during rapid thermal cycling.",
        ],
        image: {
          url: "https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&w=1400&q=85",
          caption: "Automated endurance test benches tracked cell impedance over 2,000 cycles.",
          credit: "Science Visual Desk",
        },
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
    coverImage:
      "https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1600&q=85",
    coverCaption:
      "Multi-level timber reading galleries flood dense urban civic rooms with indirect daylight.",
    coverCredit: "TrendingLines Architecture & Culture",
    gallery: [
      {
        url: "https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1600&q=85",
        label: "Daylight Gallery",
        caption: "Daylit civic reading rooms framed by cross-laminated timber.",
        credit: "Civic Design Archive",
      },
      {
        url: "https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&w=1400&q=85",
        label: "Acoustic Alcoves",
        caption: "Modular acoustic bays converting smoothly into neighborhood halls.",
        credit: "Urban Library Commons",
      },
      {
        url: "https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=1400&q=85",
        label: "Timber Atrium",
        caption: "Warm natural interiors cutting embodied carbon by over 45%.",
        credit: "TrendingLines Culture Desk",
      },
    ],
    sections: [
      {
        paragraphs: [
          "Natural clerestory ventilation and cross-laminated timber beams cut embodied carbon by more than 45% compared with cast concrete shells.",
        ],
        image: {
          url: "https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&w=1400&q=85",
          caption: "Acoustic timber bays adapt from quiet daytime study rooms into evening lectures.",
          credit: "Architecture Visual Desk",
        },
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
