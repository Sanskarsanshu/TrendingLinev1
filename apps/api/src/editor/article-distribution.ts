export interface RbacEditorCandidate {
  id: string;
  name: string;
  assignedCategoryIds: string[];
}

export interface DistributableArticle {
  id: string;
  title: string;
  primaryCategoryId: string;
  authorId: string;
}

export interface PlannedArticleAssignment {
  articleId: string;
  title: string;
  primaryCategoryId: string;
  fromAuthorId: string;
  toAuthorId: string;
  toEditorName: string;
}

export interface RbacDistributionPlan {
  assignments: PlannedArticleAssignment[];
  reassignedCount: number;
  unassigned: Array<{
    articleId: string;
    title: string;
    primaryCategoryId: string;
    reason: string;
  }>;
  totalsByEditor: Record<string, number>;
}

/**
 * Computes an even, deterministic ownership distribution across active editors
 * while strictly honoring each editor's assigned category RBAC permissions.
 *
 * Articles in categories with fewer eligible editors (scarcest categories first,
 * e.g. Health owned only by one editor) are placed first so shared categories
 * (e.g. Technology) automatically balance the remaining workload 50/50 or 1/N.
 */
export function planRbacArticleDistribution(
  editors: RbacEditorCandidate[],
  articles: DistributableArticle[],
): RbacDistributionPlan {
  const counts = new Map<string, number>();
  for (const ed of editors) {
    counts.set(ed.id, 0);
  }

  const annotated = articles.map((article) => ({
    article,
    eligible: editors.filter((e) =>
      e.assignedCategoryIds.includes(article.primaryCategoryId),
    ),
  }));

  // Assign scarcity-first so restricted-category articles never starve balancing
  annotated.sort((a, b) => {
    const diff = a.eligible.length - b.eligible.length;
    if (diff !== 0) return diff;
    return a.article.id.localeCompare(b.article.id);
  });

  const assignments: PlannedArticleAssignment[] = [];
  const unassigned: RbacDistributionPlan["unassigned"] = [];
  let reassignedCount = 0;

  for (const entry of annotated) {
    const { article, eligible } = entry;
    if (eligible.length === 0) {
      unassigned.push({
        articleId: article.id,
        title: article.title,
        primaryCategoryId: article.primaryCategoryId,
        reason: "No active editor is assigned to this article's category.",
      });
      continue;
    }

    // Pick eligible editor with lowest assigned count so far
    // Tie-break: keep current author if already eligible and tied at min, otherwise lowest ID
    let chosen = eligible[0]!;
    let minCount = counts.get(chosen.id) ?? 0;

    for (const candidate of eligible.slice(1)) {
      const cCount = counts.get(candidate.id) ?? 0;
      if (cCount < minCount) {
        minCount = cCount;
        chosen = candidate;
      } else if (
        cCount === minCount &&
        candidate.id === article.authorId &&
        chosen.id !== article.authorId
      ) {
        chosen = candidate;
      }
    }

    counts.set(chosen.id, (counts.get(chosen.id) ?? 0) + 1);
    if (chosen.id !== article.authorId) {
      reassignedCount += 1;
    }

    assignments.push({
      articleId: article.id,
      title: article.title,
      primaryCategoryId: article.primaryCategoryId,
      fromAuthorId: article.authorId,
      toAuthorId: chosen.id,
      toEditorName: chosen.name,
    });
  }

  const totalsByEditor: Record<string, number> = {};
  for (const [id, count] of counts.entries()) {
    totalsByEditor[id] = count;
  }

  return {
    assignments,
    reassignedCount,
    unassigned,
    totalsByEditor,
  };
}
