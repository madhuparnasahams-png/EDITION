import { prisma } from '@/lib/prisma';
import { NextRequest, NextResponse } from 'next/server';
import { requireAdminWithPassword } from '@/lib/adminGuard';

// PATCH /api/admin/messages/[id] - change a message's status, admin-only
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const r = await requireAdminWithPassword();
  if ('error' in r) return r.error;

  try {
    const { id } = await params;
    const { status } = await request.json();
    if (!['new', 'read', 'resolved'].includes(status)) {
      return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
    }
    await prisma.contactMessage.update({ where: { id }, data: { status } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error updating message:', error);
    return NextResponse.json({ error: 'Failed to update message' }, { status: 500 });
  }
}
