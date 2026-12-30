import { prisma } from '@/lib/prisma';
import { visibleArticle, visibleCommPost } from '@/lib/visibility';

// The mentions a person may still see: none that point at hidden content.
export async function visibleMentionWhere(userId: string) {
  const fromPosts = await prisma.mention.findMany({
    where: { mentionedUserId: userId, sourceType: 'COMM_POST' },
    select: { sourceId: true },
  });
  const posts = await prisma.commPost.findMany({
    where: { id: { in: fromPosts.map((m) => m.sourceId) }, ...visibleCommPost },
    select: { id: true },
  });
  return {
    mentionedUserId: userId,
    author: { hiddenByAdmin: false },
    OR: [
      { sourceType: 'COMM_POST' as const, sourceId: { in: posts.map((p) => p.id) } },
      { sourceType: { not: 'COMM_POST' as const }, article: { is: visibleArticle } },
    ],
  };
}
