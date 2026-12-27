import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { currentUser } from '@/lib/currentUser';
import { cleanDraft } from '@/lib/draftData';

type Ctx = { params: Promise<{ id: string }> };

// Every query is scoped to the signed-in author, so nobody else can reach a draft.
async function mine(ctx: Ctx) {
  const user = await currentUser();
  if (!user) return null;
  const { id } = await ctx.params;
  return { id, authorId: user.id };
}

export async function GET(_request: NextRequest, ctx: Ctx) {
  const where = await mine(ctx);
  if (!where) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const draft = await prisma.draft.findFirst({ where });
  if (!draft) return NextResponse.json({ error: 'Draft not found' }, { status: 404 });
  return NextResponse.json(draft);
}

export async function PUT(request: NextRequest, ctx: Ctx) {
  const where = await mine(ctx);
  if (!where) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const draft = cleanDraft(await request.json().catch(() => null));
  if (!draft.ok) return NextResponse.json({ error: draft.error }, { status: 400 });
  const { count } = await prisma.draft.updateMany({ where, data: { title: draft.title, data: draft.data } });
  if (!count) return NextResponse.json({ error: 'Draft not found' }, { status: 404 });
  return NextResponse.json({ id: where.id });
}

export async function DELETE(_request: NextRequest, ctx: Ctx) {
  const where = await mine(ctx);
  if (!where) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  await prisma.draft.deleteMany({ where });
  return NextResponse.json({ ok: true });
}
