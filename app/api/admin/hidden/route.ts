import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminWithPassword } from '@/lib/adminGuard';

// Community posts and issues currently hidden, so they can be restored or deleted.
export async function GET() {
  const r = await requireAdminWithPassword();
  if ('error' in r) return r.error;
  try {
    const author = { select: { username: true } };
    const [posts, issues] = await Promise.all([
      prisma.commPost.findMany({ where: { takenDown: true }, select: { id: true, text: true, takedownReason: true, author }, take: 200 }),
      prisma.issue.findMany({ where: { takenDown: true }, select: { id: true, title: true, takedownReason: true, author }, take: 200 }),
    ]);
    return NextResponse.json([
      ...posts.map(({ text, ...p }) => ({ ...p, kind: 'post', label: text })),
      ...issues.map(({ title, ...i }) => ({ ...i, kind: 'issue', label: title })),
    ]);
  } catch (error) {
    console.error('Error listing hidden content:', error);
    return NextResponse.json({ error: 'Failed to list hidden content' }, { status: 500 });
  }
}
