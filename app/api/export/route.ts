import { visibleArticle } from '@/lib/visibility';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { currentUser } from '@/lib/currentUser';

// GET /api/export - everything the signed-in person has made or saved, as a file.
// Other people appear by username only.
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Sign in to download your data' }, { status: 401 });

  const mine = { userId: user.id };
  const authored = { authorId: user.id };
  const link = { select: { title: true, slug: true, author: { select: { username: true } } } };
  const [articles, issues, drafts, comments, commPosts, likes, saved, readingProgress, following, followers, reports, notices] =
    await Promise.all([
      prisma.article.findMany({ where: authored }),
      prisma.issue.findMany({ where: authored }),
      prisma.draft.findMany({ where: authored }),
      prisma.comment.findMany({ where: authored, include: { article: { select: { ...link.select, takenDown: true, hidden: true, authorId: true, author: { select: { username: true, hiddenByAdmin: true } } } } } }),
      prisma.commPost.findMany({ where: authored }),
      prisma.like.findMany({ where: { ...mine, article: visibleArticle }, include: { article: link } }),
      prisma.cache.findMany({ where: { ...mine, article: visibleArticle }, include: { article: link } }),
      prisma.readingProgress.findMany({ where: { ...mine, article: visibleArticle }, include: { article: link } }),
      prisma.follow.findMany({ where: { followerId: user.id }, select: { createdAt: true, following: { select: { username: true } } } }),
      prisma.follow.count({ where: { followingId: user.id } }),
      prisma.report.findMany({ where: { reporterId: user.id } }),
      prisma.notice.findMany({ where: mine }),
    ]);

  const { adminFailedAttempts: _a, adminLockedUntil: _b, ...profile } = user;
  // Your comments are yours, but they don't name pieces that are now hidden.
  const ownComments = comments.map(({ article, ...c }) => ({
    ...c,
    article:
      article.authorId === user.id || (!article.takenDown && !article.hidden && !article.author.hiddenByAdmin)
        ? { title: article.title, slug: article.slug, author: { username: article.author.username } }
        : null,
  }));
  const file = {
    exportedAt: new Date().toISOString(),
    profile, articles, issues, drafts, comments: ownComments, commPosts, likes, saved, readingProgress,
    following, followerCount: followers, reports, notices,
  };

  return new NextResponse(JSON.stringify(file, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="edition-data-${new Date().toISOString().slice(0, 10)}.json"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
