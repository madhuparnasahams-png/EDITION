import { currentUser } from '@/lib/currentUser';

// Hidden pages open only for their owner and admins. Everyone else gets the
// ordinary "not found", as if the page never existed.
export async function mayOpenHidden(username: string): Promise<boolean> {
  const viewer = await currentUser();
  return !!viewer && (viewer.isAdmin || viewer.username === username);
}
