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
] as const;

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
