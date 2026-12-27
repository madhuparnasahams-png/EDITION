import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { currentUser } from '@/lib/currentUser';
import { cleanDraft, MAX_DRAFTS } from '@/lib/draftData';

// GET /api/drafts - my drafts, newest first
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const drafts = await prisma.draft.findMany({
    where: { authorId: user.id },
    orderBy: { updatedAt: 'desc' },
    select: { id: true, title: true, updatedAt: true },
  });
  return NextResponse.json(drafts);
}

// POST /api/drafts - start a new draft
export async function POST(request: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const draft = cleanDraft(await request.json().catch(() => null));
  if (!draft.ok) return NextResponse.json({ error: draft.error }, { status: 400 });
  if ((await prisma.draft.count({ where: { authorId: user.id } })) >= MAX_DRAFTS) {
    return NextResponse.json({ error: `You can keep up to ${MAX_DRAFTS} drafts` }, { status: 400 });
  }
  const saved = await prisma.draft.create({ data: { authorId: user.id, title: draft.title, data: draft.data } });
  return NextResponse.json({ id: saved.id }, { status: 201 });
}
