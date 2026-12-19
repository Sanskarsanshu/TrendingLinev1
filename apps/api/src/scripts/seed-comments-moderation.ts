import "dotenv/config";
import { PrismaClient } from "@trendinglines/database";

const prisma = new PrismaClient();

async function ensureComment(input: {
  articleId: string;
  userId: string;
  parentId?: string | null;
  depth: number;
  content: string;
  status?: "VISIBLE" | "HIDDEN" | "REMOVED";
}) {
  const existing = await prisma.comment.findFirst({
    where: {
      articleId: input.articleId,
      userId: input.userId,
      parentId: input.parentId ?? null,
      content: input.content,
    },
  });

  if (existing) {
    return existing;
  }

  return prisma.comment.create({
    data: {
      articleId: input.articleId,
      userId: input.userId,
      parentId: input.parentId ?? null,
      depth: input.depth,
      content: input.content,
      status: input.status ?? "VISIBLE",
    },
  });
}

async function ensureNotification(input: {
  recipientUserId: string;
  articleId: string | null;
  type: string;
  title: string;
  body: string;
}) {
  const existing = await prisma.notification.findFirst({
    where: {
      recipientUserId: input.recipientUserId,
      type: input.type,
      title: input.title,
      body: input.body,
    },
  });
  if (existing) return existing;

  return prisma.notification.create({
    data: {
      recipientUserId: input.recipientUserId,
      articleId: input.articleId,
      type: input.type,
      title: input.title,
      body: input.body,
    },
  });
}

async function main() {
  const users = await prisma.user.findMany({
    where: { status: "ACTIVE" },
    select: { id: true, name: true, email: true, role: true },
  });

  const reader =
    users.find((u) => u.email.toLowerCase() === "23bec045@iiitdwd.ac.in") ??
    users.find((u) => u.role === "READER");
  const techEditor =
    users.find((u) => u.email.toLowerCase() === "anjalimishra@gmail.com") ??
    users.find((u) => u.role === "EDITOR");
  const leadEditor =
    users.find((u) => u.email.toLowerCase() === "gogrow000@gmail.com") ??
    users.find((u) => u.role === "EDITOR" && u.id !== techEditor?.id) ??
    techEditor;
  const superAdmin =
    users.find((u) => u.email.toLowerCase() === "sanskriti81029@gmail.com") ??
    users.find((u) => u.role === "SUPER_ADMIN");

  if (!reader || !techEditor || !leadEditor || !superAdmin) {
    throw new Error(
      "Required active users (reader, editors, superAdmin) not found in database.",
    );
  }

  const publishedArticles = await prisma.article.findMany({
    where: { status: "PUBLISHED", deletedAt: null },
    select: {
      id: true,
      slug: true,
      title: true,
      authorId: true,
      primaryCategory: { select: { slug: true, name: true } },
    },
    orderBy: { publishedAt: "desc" },
  });

  if (publishedArticles.length < 3) {
    throw new Error("Expected at least 3 published articles to seed real discussion threads.");
  }

  const firstArticle = publishedArticles[0]!;
  const techArticle1 =
    publishedArticles.find((a) => a.slug === "the-role-of-artificial-intelligence-in-modern-business") ??
    publishedArticles.find((a) => a.primaryCategory.slug === "technology") ??
    firstArticle;

  const techArticle2 =
    publishedArticles.find((a) => a.slug === "zero-trust-api-gateways-for-multi-portal-newsrooms") ??
    publishedArticles.find((a) => a.primaryCategory.slug === "technology" && a.id !== techArticle1.id) ??
    publishedArticles[1] ??
    firstArticle;

  const businessArticle =
    publishedArticles.find((a) => a.primaryCategory.slug === "business") ??
    publishedArticles[2] ??
    firstArticle;

  const healthArticle =
    publishedArticles.find((a) => a.primaryCategory.slug === "health") ??
    publishedArticles[Math.min(3, publishedArticles.length - 1)] ??
    firstArticle;

  // 1. Tech Article 1: rich discussion with reader comment, 2 reader replies + highlighted Editor reply
  const rootTech1 = await ensureComment({
    articleId: techArticle1.id,
    userId: reader.id,
    depth: 0,
    content:
      "The breakdown on mid-market automation ROI is practical. Are enterprise teams in Bengaluru actually measuring latency vs accuracy trade-offs before switching from hosted APIs to distilled open-weights models?",
  });

  const replyTech1a = await ensureComment({
    articleId: techArticle1.id,
    userId: leadEditor.id,
    parentId: rootTech1.id,
    depth: 1,
    content:
      "From our newsroom engineering audit, p95 latency below 180ms mattered more than raw benchmark scores whenever deterministic RAG validation was layered on top.",
  });

  const replyTech1b = await ensureComment({
    articleId: techArticle1.id,
    userId: superAdmin.id,
    parentId: rootTech1.id,
    depth: 1,
    content:
      "Auditability also improves noticeably once teams log prompt versions alongside model weights in internal compliance ledgers.",
  });

  const replyTech1Editor = await ensureComment({
    articleId: techArticle1.id,
    userId: techEditor.id,
    parentId: rootTech1.id,
    depth: 1,
    content:
      "Editor Note: Great question — we added a cost-per-million-tokens comparison in Section 3 after interviewing two fintech CTOs who migrated hybrid workloads this quarter.",
  });

  // Second root comment on Tech Article 1 flagged by reader for Editor review
  const flaggedTechComment = await ensureComment({
    articleId: techArticle1.id,
    userId: reader.id,
    depth: 0,
    content:
      "Unverified rumor: someone claimed vendor rebates are distorting enterprise procurement surveys — should this thread note clarify vendor disclosures?",
  });

  // 2. Tech Article 2: security architecture thread + Editor reply + escalated moderation case
  const rootTech2 = await ensureComment({
    articleId: techArticle2.id,
    userId: reader.id,
    depth: 0,
    content:
      "Zero-trust separation between the Reader portal and Staff portal prevents accidental token leakage. Glad to see HttpOnly refresh rotation documented clearly here.",
  });

  const replyTech2Editor = await ensureComment({
    articleId: techArticle2.id,
    userId: techEditor.id,
    parentId: rootTech2.id,
    depth: 1,
    content:
      "Editor Reply: Exactly — role-isolated cookies plus strict audience claims stop cross-portal session reuse at the gateway edge.",
  });

  // 3. Business Article: cross-desk reader question + sanshu Editor reply
  const rootBusiness = await ensureComment({
    articleId: businessArticle.id,
    userId: reader.id,
    depth: 0,
    content:
      "Real-time bilateral liquidity corridors will cut settlement risk for MSME exporters if compliance checks stay automated and transparent.",
  });

  const replyBusinessReader = await ensureComment({
    articleId: businessArticle.id,
    userId: superAdmin.id,
    parentId: rootBusiness.id,
    depth: 1,
    content:
      "FX spread compression alone makes a meaningful difference for sub-$50k cross-border invoices.",
  });

  const replyBusinessEditor = await ensureComment({
    articleId: businessArticle.id,
    userId: leadEditor.id,
    parentId: rootBusiness.id,
    depth: 1,
    content:
      "Editor Reply: We will publish a follow-up table comparing SWIFT gpi settlement times against instant corridor pilots early next week.",
  });

  // 4. Health Article: reader discussion + sanshu Editor reply
  const rootHealth = await ensureComment({
    articleId: healthArticle.id,
    userId: reader.id,
    depth: 0,
    content:
      "Point-of-care diagnostics at district hospitals only succeed when calibration consumables and lab technician training are budgeted together.",
  });

  const replyHealthEditor = await ensureComment({
    articleId: healthArticle.id,
    userId: leadEditor.id,
    parentId: rootHealth.id,
    depth: 1,
    content:
      "Editor Reply: Thank you for highlighting maintenance budgets — our public-health desk included district supply-chain metrics in the sidebar summary.",
  });

  // Seed CommentLikes using upsert on composite PK [userId, commentId]
  const likePairs: Array<[string, string]> = [
    [techEditor.id, rootTech1.id],
    [leadEditor.id, rootTech1.id],
    [superAdmin.id, rootTech1.id],
    [reader.id, replyTech1Editor.id],
    [superAdmin.id, replyTech1Editor.id],
    [reader.id, replyTech1a.id],
    [techEditor.id, rootTech2.id],
    [reader.id, replyTech2Editor.id],
    [leadEditor.id, rootBusiness.id],
    [reader.id, replyBusinessEditor.id],
    [leadEditor.id, rootHealth.id],
    [reader.id, replyHealthEditor.id],
    [techEditor.id, replyBusinessReader.id],
    [reader.id, replyTech1b.id],
  ];

  for (const [userId, commentId] of likePairs) {
    await prisma.commentLike.upsert({
      where: { userId_commentId: { userId, commentId } },
      update: {},
      create: { userId, commentId },
    });
  }

  // 5. Real CommentReport (idempotent) + real notifications for Super Admin & scoped Editor
  const existingCommentReport = await prisma.commentReport.findFirst({
    where: {
      commentId: flaggedTechComment.id,
      reporterId: reader.id,
    },
  });

  if (!existingCommentReport) {
    await prisma.commentReport.create({
      data: {
        commentId: flaggedTechComment.id,
        reporterId: reader.id,
        reason: "Unverified claim needing citation",
        details: "Reader asked editors to verify vendor rebate allegation or request source documentation.",
        status: "OPEN",
      },
    });
  }

  await ensureNotification({
    recipientUserId: techEditor.id,
    articleId: techArticle1.id,
    type: "CONTENT_FLAGGED",
    title: "Reader flagged a comment in Technology",
    body: `${reader.name} reported a comment on "${techArticle1.title}" for "Unverified claim needing citation".`,
  });

  await ensureNotification({
    recipientUserId: superAdmin.id,
    articleId: techArticle1.id,
    type: "COMMENT_REPORT_FILED",
    title: "Comment reported for Super Admin review",
    body: `${reader.name} reported a comment on "${techArticle1.title}" (${techArticle1.primaryCategory.name}) for "Unverified claim needing citation".`,
  });

  // 6. Real ArticleReport (idempotent) + Super Admin & author notification
  const existingArticleReport = await prisma.articleReport.findFirst({
    where: {
      articleId: businessArticle.id,
      reporterId: reader.id,
    },
  });

  if (!existingArticleReport) {
    await prisma.articleReport.create({
      data: {
        articleId: businessArticle.id,
        reporterId: reader.id,
        reason: "Correction / source citation request",
        description: "Requested direct footnote citation to the latest BIS settlement pilot annex table.",
        status: "OPEN",
      },
    });
  }

  await ensureNotification({
    recipientUserId: superAdmin.id,
    articleId: businessArticle.id,
    type: "ARTICLE_REPORT_FILED",
    title: "Article flagged by reader",
    body: `${reader.name} flagged "${businessArticle.title}" for "Correction / source citation request".`,
  });

  // 7. Real ModerationCase (editor -> Super Admin escalation) on real article & comment
  const existingCase = await prisma.moderationCase.findFirst({
    where: {
      reporterId: techEditor.id,
      commentId: flaggedTechComment.id,
    },
  });

  if (!existingCase) {
    await prisma.moderationCase.create({
      data: {
        reporterId: techEditor.id,
        reportedUserId: flaggedTechComment.userId,
        articleId: techArticle1.id,
        commentId: flaggedTechComment.id,
        reason: "Unverified Procurement Claim Review",
        description:
          "Technology desk escalated this comment to Super Admin so policy compliance can confirm whether an editorial clarification or comment hide is warranted.",
        severity: "MEDIUM",
        status: "PENDING",
      },
    });
  }

  await ensureNotification({
    recipientUserId: superAdmin.id,
    articleId: techArticle1.id,
    type: "MODERATION_ESCALATION",
    title: "Editor escalated moderation case",
    body: `${techEditor.name} escalated a comment review on "${techArticle1.title}" (Severity: MEDIUM).`,
  });

  // Comment counts are computed dynamically via Prisma _count queries.
  const summary = {
    totalComments: await prisma.comment.count({ where: { deletedAt: null } }),
    totalLikes: await prisma.commentLike.count(),
    openCommentReports: await prisma.commentReport.count({ where: { status: "OPEN" } }),
    openArticleReports: await prisma.articleReport.count({ where: { status: "OPEN" } }),
    pendingModerationCases: await prisma.moderationCase.count({ where: { status: "PENDING" } }),
    superAdminNotifications: await prisma.notification.count({
      where: { recipientUserId: superAdmin.id, readAt: null },
    }),
  };

  console.log("Seeded real comments & moderation workflow successfully:");
  console.log(JSON.stringify(summary, null, 2));
}

main()
  .catch((err) => {
    console.error("Failed to seed comments & moderation data:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
