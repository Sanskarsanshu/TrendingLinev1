import {
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from "@nestjs/common";
import type { Prisma } from "@trendinglines/database";
import { PasswordService } from "../common/crypto/password.service";
import type { AuthenticatedPrincipal } from "../common/decorators/auth.decorators";
import {
  computeRecommendationScore,
  computeTrendingScore,
} from "../common/utils/content";
import {
  buildPaginationMeta,
  normalizePagination,
} from "../common/utils/pagination";
import { NotificationsService } from "../notifications/notifications.service";
import { PrismaService } from "../prisma/prisma.service";
import type { RecordArticleViewDto, ReportArticleDto } from "./content.dto";

const PUBLIC_ARTICLE_INCLUDE = {
  author: {
    select: {
      id: true,
      name: true,
      designation: true,
      bio: true,
      profileImageUrl: true,
      role: true,
    },
  },
  primaryCategory: {
    select: {
      id: true,
      name: true,
      slug: true,
    },
  },
  featuredImage: {
    select: {
      id: true,
      publicUrl: true,
      altText: true,
      caption: true,
      width: true,
      height: true,
    },
  },
  tags: {
    include: {
      tag: {
        select: {
          id: true,
          name: true,
          slug: true,
        },
      },
    },
  },
  _count: {
    select: {
      views: true,
      likes: true,
      bookmarks: true,
      comments: true,
    },
  },
} satisfies Prisma.ArticleInclude;

export interface ListPublicArticlesQuery {
  page?: string;
  limit?: string;
  category?: string;
  tag?: string;
  authorId?: string;
  sort?: string;
}

export interface SearchArticlesQuery {
  q?: string;
  category?: string;
  page?: string;
  limit?: string;
}

@Injectable()
export class ContentService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(PasswordService) private readonly passwordService: PasswordService,
    @Optional()
    @Inject(NotificationsService)
    private readonly notificationsService?: NotificationsService,
  ) {}

  private serializeArticleSummary<
    T extends {
      tags: Array<{ tag: { id: string; name: string; slug: string } }>;
      _count: {
        views: number;
        likes: number;
        bookmarks: number;
        comments: number;
      };
    },
  >(article: T) {
    return {
      ...article,
      tags: article.tags.map((entry) => entry.tag),
      stats: {
        views: article._count.views,
        likes: article._count.likes,
        bookmarks: article._count.bookmarks,
        comments: article._count.comments,
      },
    };
  }

  async listArticles(query: ListPublicArticlesQuery) {
    const { page, limit, skip } = normalizePagination(query.page, query.limit);

    const where: Prisma.ArticleWhereInput = {
      status: "PUBLISHED",
      deletedAt: null,
      ...(query.category ? { primaryCategory: { slug: query.category } } : {}),
      ...(query.authorId ? { authorId: query.authorId } : {}),
      ...(query.tag
        ? {
            tags: {
              some: {
                tag: { slug: query.tag },
              },
            },
          }
        : {}),
    };

    const orderBy: Prisma.ArticleOrderByWithRelationInput[] =
      query.sort === "popular"
        ? [{ views: { _count: "desc" } }, { publishedAt: "desc" }]
        : [{ isPinned: "desc" }, { publishedAt: "desc" }, { createdAt: "desc" }];

    const [items, total] = await Promise.all([
      this.prisma.article.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: PUBLIC_ARTICLE_INCLUDE,
      }),
      this.prisma.article.count({ where }),
    ]);

    return {
      success: true as const,
      data: items.map((item) => this.serializeArticleSummary(item)),
      meta: buildPaginationMeta(page, limit, total),
    };
  }

  async listTrending(rawLimit?: string) {
    const limit = Math.min(Math.max(Number(rawLimit) || 10, 1), 30);
    const candidates = await this.prisma.article.findMany({
      where: {
        status: "PUBLISHED",
        deletedAt: null,
      },
      take: Math.max(limit * 3, 25),
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      include: PUBLIC_ARTICLE_INCLUDE,
    });

    const now = new Date();
    return candidates
      .map((item) => {
        const trendingScore = computeTrendingScore({
          views: item._count.views,
          likes: item._count.likes,
          comments: item._count.comments,
          publishedAt: item.publishedAt ?? item.createdAt,
          now,
        });
        return {
          ...this.serializeArticleSummary(item),
          trendingScore,
        };
      })
      .sort((a, b) => b.trendingScore - a.trendingScore)
      .slice(0, limit);
  }

  async listRecommended(
    user?: AuthenticatedPrincipal,
    rawLimit?: string,
  ) {
    const limit = Math.min(Math.max(Number(rawLimit) || 12, 1), 30);
    const candidates = await this.prisma.article.findMany({
      where: {
        status: "PUBLISHED",
        deletedAt: null,
      },
      take: 40,
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      include: PUBLIC_ARTICLE_INCLUDE,
    });

    if (!user) {
      const now = new Date();
      return candidates
        .map((item) => ({
          ...this.serializeArticleSummary(item),
          recommendationScore: computeTrendingScore({
            views: item._count.views,
            likes: item._count.likes,
            comments: item._count.comments,
            publishedAt: item.publishedAt ?? item.createdAt,
            now,
          }),
        }))
        .sort((a, b) => b.recommendationScore - a.recommendationScore)
        .slice(0, limit);
    }

    const [interests, categorySubs, creatorSubs, history] = await Promise.all([
      this.prisma.userInterest.findMany({
        where: { userId: user.id },
        select: { categoryId: true },
      }),
      this.prisma.categorySubscription.findMany({
        where: { userId: user.id },
        select: { categoryId: true },
      }),
      this.prisma.creatorSubscription.findMany({
        where: { userId: user.id },
        select: { creatorId: true },
      }),
      this.prisma.readingHistory.findMany({
        where: { userId: user.id, progressPct: { gte: 85 } },
        select: { articleId: true },
      }),
    ]);

    const interestSet = new Set(interests.map((i) => i.categoryId));
    const categorySubSet = new Set(categorySubs.map((s) => s.categoryId));
    const creatorSubSet = new Set(creatorSubs.map((s) => s.creatorId));
    const completedSet = new Set(history.map((h) => h.articleId));
    const now = new Date();

    return candidates
      .map((item) => {
        const baseTrendingScore = computeTrendingScore({
          views: item._count.views,
          likes: item._count.likes,
          comments: item._count.comments,
          publishedAt: item.publishedAt ?? item.createdAt,
          now,
        });
        const recommendationScore = computeRecommendationScore({
          baseTrendingScore,
          isFollowedCreator: creatorSubSet.has(item.authorId),
          isSubscribedCategory: categorySubSet.has(item.primaryCategoryId),
          isInterestCategory: interestSet.has(item.primaryCategoryId),
          isBreaking: item.isBreaking,
          isFeatured: item.isFeatured,
          alreadyRead: completedSet.has(item.id),
        });

        return {
          ...this.serializeArticleSummary(item),
          recommendationScore,
        };
      })
      .sort((a, b) => b.recommendationScore - a.recommendationScore)
      .slice(0, limit);
  }

  async getArticleBySlug(slug: string, user?: AuthenticatedPrincipal) {
    const article = await this.prisma.article.findFirst({
      where: {
        slug,
        status: "PUBLISHED",
        deletedAt: null,
      },
      include: {
        ...PUBLIC_ARTICLE_INCLUDE,
        extraCategories: {
          include: {
            category: {
              select: { id: true, name: true, slug: true },
            },
          },
        },
      },
    });

    if (!article) {
      throw new NotFoundException({
        code: "ARTICLE_NOT_FOUND",
        message: "Published article not found.",
      });
    }

    let likedByMe = false;
    let bookmarkedByMe = false;
    let followingAuthor = false;

    if (user) {
      const [like, bookmark, follow] = await Promise.all([
        this.prisma.articleLike.findUnique({
          where: { userId_articleId: { userId: user.id, articleId: article.id } },
        }),
        this.prisma.bookmark.findUnique({
          where: { userId_articleId: { userId: user.id, articleId: article.id } },
        }),
        this.prisma.creatorSubscription.findUnique({
          where: {
            userId_creatorId: { userId: user.id, creatorId: article.authorId },
          },
        }),
      ]);
      likedByMe = Boolean(like);
      bookmarkedByMe = Boolean(bookmark);
      followingAuthor = Boolean(follow);
    }

    return {
      ...this.serializeArticleSummary(article),
      extraCategories: article.extraCategories.map((c) => c.category),
      viewerState: {
        likedByMe,
        bookmarkedByMe,
        followingAuthor,
      },
    };
  }

  private async ensurePublishedArticleExists(articleId: string) {
    const article = await this.prisma.article.findFirst({
      where: { id: articleId, status: "PUBLISHED", deletedAt: null },
      select: { id: true, title: true, authorId: true, primaryCategoryId: true },
    });
    if (!article) {
      throw new NotFoundException({
        code: "ARTICLE_NOT_FOUND",
        message: "Published article not found.",
      });
    }
    return article;
  }

  async recordView(
    articleId: string,
    dto: RecordArticleViewDto,
    user?: AuthenticatedPrincipal,
    ip?: string,
  ) {
    await this.ensurePublishedArticleExists(articleId);

    const anonymousHash = !user && ip ? this.passwordService.sha256Hex(ip) : null;
    await this.prisma.articleView.create({
      data: {
        articleId,
        userId: user?.id ?? null,
        anonymousHash,
        activeReadSecs: dto.activeReadSecs ?? 0,
        completed: Boolean(dto.completed),
      },
    });

    if (user) {
      const progressPct = dto.completed ? 100 : (dto.progressPct ?? 10);
      await this.prisma.readingHistory.upsert({
        where: { userId_articleId: { userId: user.id, articleId } },
        create: {
          userId: user.id,
          articleId,
          progressPct,
          lastReadAt: new Date(),
        },
        update: {
          progressPct,
          lastReadAt: new Date(),
        },
      });
    }

    return { recorded: true };
  }

  async toggleLike(articleId: string, userId: string) {
    await this.ensurePublishedArticleExists(articleId);

    const existing = await this.prisma.articleLike.findUnique({
      where: { userId_articleId: { userId, articleId } },
    });

    if (existing) {
      await this.prisma.articleLike.delete({
        where: { userId_articleId: { userId, articleId } },
      });
    } else {
      await this.prisma.articleLike.create({
        data: { userId, articleId },
      });
    }

    const likeCount = await this.prisma.articleLike.count({
      where: { articleId },
    });
    return { liked: !existing, likeCount };
  }

  async toggleBookmark(articleId: string, userId: string) {
    await this.ensurePublishedArticleExists(articleId);

    const existing = await this.prisma.bookmark.findUnique({
      where: { userId_articleId: { userId, articleId } },
    });

    if (existing) {
      await this.prisma.bookmark.delete({
        where: { userId_articleId: { userId, articleId } },
      });
    } else {
      await this.prisma.bookmark.create({
        data: { userId, articleId },
      });
    }

    return { bookmarked: !existing };
  }

  async reportArticle(
    articleId: string,
    reporterId: string,
    dto: ReportArticleDto,
  ) {
    const article = await this.ensurePublishedArticleExists(articleId);

    const report = await this.prisma.articleReport.create({
      data: {
        articleId,
        reporterId,
        reason: dto.reason,
        description: dto.description ?? null,
      },
    });

    if (this.notificationsService) {
      if (article.authorId !== reporterId) {
        void this.notificationsService.createNotification({
          recipientUserId: article.authorId,
          articleId,
          type: "CONTENT_FLAGGED",
          title: `Reader report on "${article.title}"`,
          body: `Reason: ${dto.reason}. Inspect your article or check moderation feedback.`,
        });
      }
      void this.notificationsService.notifyActiveAdmins({
        excludeUserId: reporterId,
        articleId,
        type: "ARTICLE_REPORT_FILED",
        title: `Article reported: "${article.title}"`,
        body: `Reason: ${dto.reason}. Submitted by a reader for editorial review.`,
      });
    }

    return {
      id: report.id,
      status: report.status,
      createdAt: report.createdAt,
    };
  }

  async listCategories() {
    return this.prisma.category.findMany({
      where: { isActive: true },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      include: {
        _count: {
          select: {
            primaryArticles: {
              where: { status: "PUBLISHED", deletedAt: null },
            },
          },
        },
      },
    });
  }

  async getCategoryBySlug(slug: string, page?: string, limit?: string) {
    const category = await this.prisma.category.findFirst({
      where: { slug, isActive: true },
    });
    if (!category) {
      throw new NotFoundException({
        code: "CATEGORY_NOT_FOUND",
        message: "Category not found.",
      });
    }

    const articlesResult = await this.listArticles({
      category: slug,
      page,
      limit,
    });

    return {
      category,
      articles: articlesResult.data,
      meta: articlesResult.meta,
    };
  }

  async getCreatorProfile(creatorId: string) {
    const creator = await this.prisma.user.findFirst({
      where: {
        id: creatorId,
        role: { in: ["EDITOR", "SUPER_ADMIN"] },
        status: "ACTIVE",
        deletedAt: null,
      },
      select: {
        id: true,
        name: true,
        designation: true,
        bio: true,
        profileImageUrl: true,
        role: true,
        _count: {
          select: {
            creatorFollowers: true,
            authoredArticles: {
              where: { status: "PUBLISHED", deletedAt: null },
            },
          },
        },
      },
    });

    if (!creator) {
      throw new NotFoundException({
        code: "CREATOR_NOT_FOUND",
        message: "Creator profile not found.",
      });
    }

    const articles = await this.prisma.article.findMany({
      where: {
        authorId: creator.id,
        status: "PUBLISHED",
        deletedAt: null,
      },
      take: 20,
      orderBy: [{ publishedAt: "desc" }],
      include: PUBLIC_ARTICLE_INCLUDE,
    });

    return {
      creator: {
        id: creator.id,
        name: creator.name,
        designation: creator.designation,
        bio: creator.bio,
        profileImageUrl: creator.profileImageUrl,
        role: creator.role,
        followerCount: creator._count.creatorFollowers,
        publishedArticleCount: creator._count.authoredArticles,
      },
      articles: articles.map((item) => this.serializeArticleSummary(item)),
    };
  }

  async searchArticles(query: SearchArticlesQuery) {
    const { page, limit, skip } = normalizePagination(query.page, query.limit);
    const term = query.q?.trim() ?? "";

    const where: Prisma.ArticleWhereInput = {
      status: "PUBLISHED",
      deletedAt: null,
      ...(query.category ? { primaryCategory: { slug: query.category } } : {}),
      ...(term
        ? {
            OR: [
              { title: { contains: term, mode: "insensitive" } },
              { subtitle: { contains: term, mode: "insensitive" } },
              { excerpt: { contains: term, mode: "insensitive" } },
              { plainTextContent: { contains: term, mode: "insensitive" } },
              { author: { name: { contains: term, mode: "insensitive" } } },
              {
                primaryCategory: {
                  name: { contains: term, mode: "insensitive" },
                },
              },
              {
                tags: {
                  some: {
                    tag: {
                      name: { contains: term, mode: "insensitive" },
                    },
                  },
                },
              },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.article.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
        include: PUBLIC_ARTICLE_INCLUDE,
      }),
      this.prisma.article.count({ where }),
    ]);

    return {
      success: true as const,
      data: items.map((item) => this.serializeArticleSummary(item)),
      meta: buildPaginationMeta(page, limit, total),
    };
  }
}
