import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { currentUser } from '@/lib/currentUser';
import { hasValidAdminCookie, adminPasswordRequiredResponse } from '@/lib/adminAuth';

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await currentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    const item = await prisma.commPost.findUnique({ where: { id }, select: { authorId: true, takenDown: true } });
    if (!item) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    if (item.authorId !== user.id) {
      if (!user.isAdmin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      if (!(await hasValidAdminCookie())) return adminPasswordRequiredResponse();
    } else if (!user.isAdmin && (item.takenDown || user.hiddenByAdmin)) {
      // Same rule as articles: what is under review is kept as it is.
      return NextResponse.json({ error: 'This cannot be deleted while it is under review' }, { status: 403 });
    }
    await prisma.$transaction([
      prisma.mention.deleteMany({ where: { sourceType: 'COMM_POST', sourceId: id } }),
      prisma.commPost.delete({ where: { id } }),
    ]);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Error deleting:', error);
    return NextResponse.json({ error: 'Failed to delete' }, { status: 500 });
  }
}
