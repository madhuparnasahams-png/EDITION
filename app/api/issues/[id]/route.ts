import { currentUser } from '@/lib/currentUser';
import { hasValidAdminCookie, adminPasswordRequiredResponse } from '@/lib/adminAuth';
import { auth } from '@clerk/nextjs/server';
import { prisma, publicAuthorSelect } from '@/lib/prisma';
import { NextResponse } from 'next/server';

// GET /api/issues/[id] - single issue with its curated pieces, in publish order
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const issue = await prisma.issue.findFirst({
      where: { id, takenDown: false, author: { hiddenByAdmin: false } },
      include: {
        author: publicAuthorSelect,
        articles: {
          where: { publishedAt: { not: null }, takenDown: false, hidden: false },
          orderBy: { publishedAt: 'asc' },
        },
      },
    });

    if (!issue) {
      return NextResponse.json({ error: 'Issue not found' }, { status: 404 });
    }

    let likedIds = new Set<string>();
    let cachedIds = new Set<string>();

    const { userId } = await auth();
    if (userId) {
      const currentUser = await prisma.user.findUnique({ where: { clerkId: userId } });
      if (currentUser) {
        const articleIds = issue.articles.map((a) => a.id);
        const [likes, cacheEntries] = await Promise.all([
          prisma.like.findMany({ where: { userId: currentUser.id, articleId: { in: articleIds } } }),
          prisma.cache.findMany({ where: { userId: currentUser.id, articleId: { in: articleIds } } }),
        ]);
        likedIds = new Set(likes.map((l) => l.articleId));
        cachedIds = new Set(cacheEntries.map((c) => c.articleId));
      }
    }

    const enrichedArticles = issue.articles.map((article) => ({
      ...article,
      isLiked: likedIds.has(article.id),
      isCached: cachedIds.has(article.id),
    }));

    return NextResponse.json({ ...issue, articles: enrichedArticles });
  } catch (error) {
    console.error('Error fetching issue:', error);
    return NextResponse.json({ error: 'Failed to fetch issue' }, { status: 500 });
  }
}

// Removes the issue itself. Its pieces stay published on their own.
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await currentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    const item = await prisma.issue.findUnique({ where: { id }, select: { authorId: true, takenDown: true } });
    if (!item) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    if (item.authorId !== user.id) {
      if (!user.isAdmin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      if (!(await hasValidAdminCookie())) return adminPasswordRequiredResponse();
    } else if (!user.isAdmin && (item.takenDown || user.hiddenByAdmin)) {
      // Same rule as articles: what is under review is kept as it is.
      return NextResponse.json({ error: 'This cannot be deleted while it is under review' }, { status: 403 });
    }
    await prisma.issue.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Error deleting:', error);
    return NextResponse.json({ error: 'Failed to delete' }, { status: 500 });
  }
}
