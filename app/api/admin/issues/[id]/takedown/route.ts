import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminWithPassword } from '@/lib/adminGuard';

// Hide or restore a issue. Nothing is deleted; the author is told in their Inbox.
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const r = await requireAdminWithPassword();
  if ('error' in r) return r.error;
  try {
    const { id } = await params;
    const { takenDown, reason } = await request.json();
    if (typeof takenDown !== 'boolean') {
      return NextResponse.json({ error: 'takenDown must be a boolean' }, { status: 400 });
    }
    const existing = await prisma.issue.findUnique({ where: { id }, select: { authorId: true, takenDown: true, title: true } });
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const why = typeof reason === 'string' && reason.trim() ? reason.trim().slice(0, 300) : 'Taken down by Edition';
    await prisma.issue.update({ where: { id }, data: { takenDown, takedownReason: takenDown ? why : null } });

    if (existing.takenDown !== takenDown) {
      const what = `your issue "${(existing as { title: string }).title}"`;
      await prisma.notice.create({
        data: {
          userId: existing.authorId,
          type: takenDown ? 'POST_HIDDEN' : 'POST_UNHIDDEN',
          message: takenDown
            ? `Edition has taken down ${what}. Reason: ${why}. Nothing has been deleted.`
            : `Edition has restored ${what}. It is visible again.`,
        },
      });
    }
    if (takenDown) {
      await prisma.report.updateMany({ where: { issueId: id, status: 'new' }, data: { status: 'resolved' } });
    }
    return NextResponse.json({ ok: true, takenDown });
  } catch (error) {
    console.error('Error updating takedown:', error);
    return NextResponse.json({ error: 'Failed to update' }, { status: 500 });
  }
}
