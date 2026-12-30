import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { requireAdminWithPassword } from '@/lib/adminGuard';

// GET /api/admin/messages - contact, grievance and appeal messages, admin-only
export async function GET() {
  const r = await requireAdminWithPassword();
  if ('error' in r) return r.error;

  try {
    // Unresolved ones are fetched separately so old open items never drop off the list.
    const [open, resolved] = await Promise.all([
      prisma.contactMessage.findMany({ where: { status: { not: 'resolved' } }, orderBy: { createdAt: 'desc' }, take: 500 }),
      prisma.contactMessage.findMany({ where: { status: 'resolved' }, orderBy: { createdAt: 'desc' }, take: 100 }),
    ]);
    return NextResponse.json([...open, ...resolved].map(({ ipHash: _ip, ...m }) => m));
  } catch (error) {
    console.error('Error fetching admin messages:', error);
    return NextResponse.json({ error: 'Failed to fetch messages' }, { status: 500 });
  }
}
