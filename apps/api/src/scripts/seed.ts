import "dotenv/config";
import { PrismaClient, type Prisma } from "@trendinglines/database";

const CORE_CATEGORIES = [
  {
    name: "Technology",
    slug: "technology",
    description: "AI architecture, cloud security, and distributed systems.",
    displayOrder: 1,
  },
  {
    name: "Business",
    slug: "business",
    description: "Capital markets, corporate strategy, and trade policy.",
    displayOrder: 2,
  },
  {
    name: "Politics",
    slug: "politics",
    description: "Governance, digital legislation, and public institutions.",
    displayOrder: 3,
  },
  {
    name: "World",
    slug: "world",
    description: "Global geopolitics, diplomacy, and energy security.",
    displayOrder: 4,
  },
  {
    name: "Health",
    slug: "health",
    description: "Public health systems, clinical trials, and medical tech.",
    displayOrder: 5,
  },
  {
    name: "Science",
    slug: "science",
    description: "Climate systems, physics, and frontier research.",
    displayOrder: 6,
  },
  {
    name: "Sports",
    slug: "sports",
    description: "Athletics, sports economics, and tournament coverage.",
    displayOrder: 7,
  },
  {
    name: "Arts & Culture",
    slug: "arts-culture",
    description: "Design, literary criticism, cinema, and cultural essays.",
    displayOrder: 8,
  },
  {
    name: "Government Jobs",
    slug: "government-jobs",
    description:
      "Verified central and state recruitment notifications, exam calendars, admit cards, answer keys, and official results.",
    displayOrder: 9,
  },
] as const;

const GOVT_SOURCE_REGISTRY = [
  {
    key: "upsc",
    name: "UPSC Official Portal",
    sourceType: "OFFICIAL_EXAM_AUTHORITY" as const,
    extractionMethod: "HTML",
    baseUrl: "https://www.upsc.gov.in",
    feedUrl: "https://www.upsc.gov.in/active-examinations",
    allowedDomains: ["upsc.gov.in", "www.upsc.gov.in", "upsconline.nic.in"],
    defaultDepartment: "UPSC",
    defaultState: "Central",
    pollingIntervalMinutes: 15,
    rateLimitPerMinute: 6,
    isActive: true,
    isOfficialAuthority: true,
  },
  {
    key: "ssc",
    name: "Staff Selection Commission (SSC)",
    sourceType: "OFFICIAL_EXAM_AUTHORITY" as const,
    extractionMethod: "HTML",
    baseUrl: "https://ssc.gov.in",
    feedUrl: "https://ssc.gov.in/",
    allowedDomains: ["ssc.gov.in", "www.ssc.gov.in", "ssc.nic.in"],
    defaultDepartment: "SSC",
    defaultState: "Central",
    pollingIntervalMinutes: 15,
    rateLimitPerMinute: 6,
    isActive: true,
    isOfficialAuthority: true,
  },
  {
    key: "rrb",
    name: "Railway Recruitment Boards (RRB)",
    sourceType: "OFFICIAL_GOVERNMENT" as const,
    extractionMethod: "HTML",
    baseUrl: "https://www.rrbapply.gov.in",
    feedUrl: "https://www.rrbapply.gov.in/",
    allowedDomains: [
      "rrbapply.gov.in",
      "www.rrbapply.gov.in",
      "indianrailways.gov.in",
      "www.indianrailways.gov.in",
    ],
    defaultDepartment: "Railway",
    defaultState: "Central",
    pollingIntervalMinutes: 30,
    rateLimitPerMinute: 4,
    isActive: true,
    isOfficialAuthority: true,
  },
  {
    key: "ibps",
    name: "IBPS Official Portal",
    sourceType: "OFFICIAL_EXAM_AUTHORITY" as const,
    extractionMethod: "HTML",
    baseUrl: "https://www.ibps.in",
    feedUrl: "https://www.ibps.in/",
    allowedDomains: ["ibps.in", "www.ibps.in"],
    defaultDepartment: "Banking",
    defaultState: "Central",
    pollingIntervalMinutes: 15,
    rateLimitPerMinute: 6,
    isActive: true,
    isOfficialAuthority: true,
  },
  {
    key: "nta",
    name: "National Testing Agency (NTA)",
    sourceType: "OFFICIAL_EXAM_AUTHORITY" as const,
    extractionMethod: "HTML",
    baseUrl: "https://exams.nta.ac.in",
    feedUrl: "https://exams.nta.ac.in/",
    allowedDomains: ["nta.ac.in", "www.nta.ac.in", "exams.nta.ac.in"],
    defaultDepartment: "NTA",
    defaultState: "Central",
    pollingIntervalMinutes: 15,
    rateLimitPerMinute: 6,
    isActive: true,
    isOfficialAuthority: true,
  },
  {
    key: "kpsc",
    name: "Karnataka PSC (KPSC)",
    sourceType: "OFFICIAL_GOVERNMENT" as const,
    extractionMethod: "HTML",
    baseUrl: "https://kpsc.kar.nic.in",
    feedUrl: "https://kpsc.kar.nic.in/",
    allowedDomains: [
      "kpsc.kar.nic.in",
      "www.kpsc.kar.nic.in",
      "karnataka.gov.in",
    ],
    defaultDepartment: "State PSC",
    defaultState: "Karnataka",
    pollingIntervalMinutes: 30,
    rateLimitPerMinute: 4,
    isActive: true,
    isOfficialAuthority: true,
  },
  {
    key: "pib",
    name: "Press Information Bureau (PIB)",
    sourceType: "OFFICIAL_GOVERNMENT" as const,
    extractionMethod: "RSS",
    baseUrl: "https://pib.gov.in",
    feedUrl: "https://pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3",
    allowedDomains: ["pib.gov.in", "www.pib.gov.in"],
    defaultDepartment: "Central Government",
    defaultState: "Central",
    pollingIntervalMinutes: 60,
    rateLimitPerMinute: 6,
    isActive: true,
    isOfficialAuthority: true,
  },
  {
    key: "ncs",
    name: "National Career Service (NCS)",
    sourceType: "GOVERNMENT_EMPLOYMENT_PORTAL" as const,
    extractionMethod: "HTML",
    baseUrl: "https://www.ncs.gov.in",
    feedUrl: "https://www.ncs.gov.in/pages/govt-job-vacancies.aspx",
    allowedDomains: ["ncs.gov.in", "www.ncs.gov.in"],
    defaultDepartment: "Central Government",
    defaultState: "Central",
    pollingIntervalMinutes: 60,
    rateLimitPerMinute: 4,
    isActive: true,
    isOfficialAuthority: true,
  },
  {
    key: "freejobalert-rss",
    name: "FreeJobAlert Discovery RSS",
    sourceType: "THIRD_PARTY_RSS" as const,
    extractionMethod: "RSS",
    baseUrl: "https://www.freejobalert.com",
    feedUrl: "https://www.freejobalert.com/feed/",
    allowedDomains: ["freejobalert.com", "www.freejobalert.com"],
    defaultDepartment: null,
    defaultState: null,
    pollingIntervalMinutes: 30,
    rateLimitPerMinute: 4,
    isActive: true,
    isOfficialAuthority: false,
  },
  {
    key: "indgovtjobs-rss",
    name: "IndGovtJobs Discovery RSS",
    sourceType: "THIRD_PARTY_RSS" as const,
    extractionMethod: "RSS",
    baseUrl: "https://www.indgovtjobs.in",
    feedUrl: "https://www.indgovtjobs.in/feeds/posts/default?alt=rss",
    allowedDomains: ["indgovtjobs.in", "www.indgovtjobs.in"],
    defaultDepartment: null,
    defaultState: null,
    pollingIntervalMinutes: 60,
    rateLimitPerMinute: 4,
    isActive: true,
    isOfficialAuthority: false,
  },
];

const DEFAULT_SETTINGS: Array<{ key: string; value: Prisma.InputJsonValue }> = [
  { key: "max_comment_depth", value: 3 },
  { key: "comment_edit_window_minutes", value: 15 },
  { key: "default_digest_frequency", value: "INSTANT" },
];

export async function seedBaselineCatalog(prisma: PrismaClient): Promise<void> {
  for (const cat of CORE_CATEGORIES) {
    await prisma.category.upsert({
      where: { slug: cat.slug },
      create: {
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        displayOrder: cat.displayOrder,
        isActive: true,
      },
      update: {
        name: cat.name,
        description: cat.description,
        displayOrder: cat.displayOrder,
      },
    });
  }

  for (const setting of DEFAULT_SETTINGS) {
    await prisma.platformSetting.upsert({
      where: { key: setting.key },
      create: { key: setting.key, value: setting.value },
      update: {},
    });
  }

  for (const src of GOVT_SOURCE_REGISTRY) {
    await prisma.govtSource.upsert({
      where: { key: src.key },
      create: src,
      update: {
        name: src.name,
        sourceType: src.sourceType,
        extractionMethod: src.extractionMethod,
        baseUrl: src.baseUrl,
        feedUrl: src.feedUrl,
        allowedDomains: src.allowedDomains,
        defaultDepartment: src.defaultDepartment,
        defaultState: src.defaultState,
        pollingIntervalMinutes: src.pollingIntervalMinutes,
        isOfficialAuthority: src.isOfficialAuthority,
      },
    });
  }
}

async function runCli(): Promise<void> {
  const prisma = new PrismaClient();
  try {
    await seedBaselineCatalog(prisma);
    console.log("Seeded core categories and default platform settings.");
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  runCli().catch((err) => {
    console.error("Seed failed:", err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
