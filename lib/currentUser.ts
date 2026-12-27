import { auth } from '@clerk/nextjs/server';
import { prisma } from '@/lib/prisma';

// The signed-in person's Edition record, or null.
export async function currentUser() {
  const { userId } = await auth();
  if (!userId) return null;
  return prisma.user.findUnique({ where: { clerkId: userId } });
}
