import { auth } from '@clerk/nextjs/server';
import { prisma, publicAuthorSelect } from '@/lib/prisma';
import { NextRequest, NextResponse } from 'next/server';
import { cleanTitle, cleanDescription, cleanTags, cleanRedTags, validateAndCleanBlocks, isUploadedImageUrl } from '@/lib/validation';
import { currentUser } from '@/lib/currentUser';
import { hasValidAdminCookie, adminPasswordRequiredResponse } from '@/lib/adminAuth';

// GET /api/articles/[id] - the author's own piece, for the editor
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const article = await prisma.article.findFirst({ where: { id, authorId: user.id } });
  if (!article) return NextResponse.json({ error: 'Article not found' }, { status: 404 });
  return NextResponse.json(article);
}

// DELETE /api/articles/[id] - author only. Not while Edition is holding the piece
// or the account, so evidence for a report cannot be erased.
export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const article = await prisma.article.findFirst({ where: { id, authorId: user.id } });
  if (!article) return NextResponse.json({ error: 'Article not found' }, { status: 404 });
  if (article.takenDown || user.hiddenByAdmin) {
    return NextResponse.json({ error: 'This cannot be deleted while it is under review' }, { status: 403 });
  }
  await prisma.$transaction([
    prisma.commPost.updateMany({ where: { quotedArticleId: id }, data: { quotedArticleRemoved: true } }),
    prisma.article.delete({ where: { id } }),
  ]);
  return NextResponse.json({ ok: true });
}

// PATCH /api/articles/[id] - edit a published piece. The slug never changes, so
// existing links keep working. Author: everything below.
// Admin (with password cookie): tags and redTags ONLY.
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const user = await prisma.user.findUnique({ where: { clerkId: userId } });
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const article = await prisma.article.findUnique({ where: { id } });
    if (!article) {
      return NextResponse.json({ error: 'Article not found' }, { status: 404 });
    }
    const isAuthor = article.authorId === user.id;
    if (!isAuthor) {
      if (!user.isAdmin) {
        return NextResponse.json({ error: 'You can only edit your own articles' }, { status: 403 });
      }
      if (!(await hasValidAdminCookie())) return adminPasswordRequiredResponse();
    }

    const body = await request.json();
    const data: {
      title?: string; description?: string | null; tags?: string[]; redTags?: string[]; issueId?: string | null;
      blocks?: any[]; featuredImage?: string | null; editedAt?: Date;
    } = {};

    if (!isAuthor && (body.title !== undefined || body.description !== undefined || body.issueId !== undefined || body.blocks !== undefined || body.featuredImage !== undefined)) {
      return NextResponse.json({ error: 'Admins can only edit tags and red tags' }, { status: 403 });
    }

    if (isAuthor && (article.takenDown || user.hiddenByAdmin)) {
      return NextResponse.json({ error: 'This cannot be edited while it is under review' }, { status: 403 });
    }

    if (body.blocks !== undefined) {
      const result = validateAndCleanBlocks(body.blocks);
      if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
      data.blocks = result.blocks ?? [];
    }
    if (body.featuredImage !== undefined) {
      const firstImage = (data.blocks ?? []).find((b) => b.type === 'image' && b.content.url);
      data.featuredImage = isUploadedImageUrl(body.featuredImage) ? body.featuredImage : firstImage?.content.url ?? null;
    }

    if (body.title !== undefined) {
      const title = cleanTitle(body.title);
      if (!title) {
        return NextResponse.json({ error: 'Title cannot be empty' }, { status: 400 });
      }
      data.title = title;
    }
    if (body.description !== undefined) {
      data.description = cleanDescription(body.description);
    }
    if (body.tags !== undefined) {
      if (!Array.isArray(body.tags)) {
        return NextResponse.json({ error: 'Tags must be an array' }, { status: 400 });
      }
      data.tags = cleanTags(body.tags);
    }
    if (body.redTags !== undefined) {
      if (!Array.isArray(body.redTags)) {
        return NextResponse.json({ error: 'Red tags must be an array' }, { status: 400 });
      }
      data.redTags = cleanRedTags(body.redTags);
    }
    if (body.issueId !== undefined) {
      if (body.issueId === null) {
        data.issueId = null;
      } else {
        const issue = await prisma.issue.findUnique({ where: { id: body.issueId } });
        if (!issue) {
          return NextResponse.json({ error: 'Issue not found' }, { status: 404 });
        }
        if (issue.authorId !== user.id) {
          return NextResponse.json({ error: 'You can only publish into your own issues' }, { status: 403 });
        }
        data.issueId = body.issueId;
      }
    }

    const wordsChanged =
      (data.title !== undefined && data.title !== article.title) ||
      (data.description !== undefined && data.description !== article.description) ||
      (data.blocks !== undefined && JSON.stringify(data.blocks) !== JSON.stringify(article.blocks));
    if (wordsChanged) data.editedAt = new Date();

    const updated = await prisma.article.update({
      where: { id },
      data,
      include: { author: publicAuthorSelect },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error('Error updating article:', error);
    return NextResponse.json({ error: 'Failed to update article' }, { status: 500 });
  }
}