// One definition of "readers may see this", used everywhere, so hidden content
// leaves no trace in lists, reposts, inboxes or links.

export const visibleArticle = {
  publishedAt: { not: null },
  takenDown: false,
  hidden: false,
  author: { hiddenByAdmin: false },
};

export const visibleIssue = {
  publishedAt: { not: null },
  takenDown: false,
  author: { hiddenByAdmin: false },
};

// A repost disappears completely when the piece it quotes is hidden or deleted.
export const visibleCommPost = {
  takenDown: false,
  quotedArticleRemoved: false,
  author: { hiddenByAdmin: false },
  OR: [{ quotedArticleId: null }, { quotedArticle: visibleArticle }],
};
