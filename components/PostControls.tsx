'use client';

import { useEffect, useState } from 'react';
import { useUser } from '@clerk/nextjs';
import ReportButton from '@/components/ReportButton';

type Me = { username: string; isAdmin: boolean } | null;

// Asked once per signed-in person, however many posts are on the page.
const asked = new Map<string, Promise<Me>>();
function loadMe(id: string) {
  if (!asked.has(id)) {
    asked.set(id, fetch('/api/me').then((r) => (r.ok ? r.json() : null)).catch(() => null));
  }
  return asked.get(id)!;
}

interface Props {
  kind: 'post' | 'issue';
  id: string;
  author: string;
  onGone: () => void; // deleted or hidden: take it off the page
}

// Report (for readers), Delete (for the writer) and Delete / Hide (for admins),
// on community posts and issues.
export default function PostControls({ kind, id, author, onGone }: Props) {
  const { user } = useUser();
  const [me, setMe] = useState<Me>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    setMe(null);
    if (user) loadMe(user.id).then((m) => live && setMe(m));
    return () => { live = false; };
  }, [user?.id]);

  const mine = me?.username === author;
  const admin = !!me?.isAdmin;
  const noun = kind === 'post' ? 'post' : 'issue';

  const act = async (url: string, init: RequestInit) => {
    setBusy(true);
    try {
      const res = await fetch(url, init);
      if (res.ok) return onGone();
      const err = await res.json().catch(() => null);
      alert(err?.code === 'ADMIN_PASSWORD_REQUIRED' ? 'Open the Admin page and enter the admin password first.' : err?.error || 'That did not work');
    } catch {
      alert('That did not work');
    } finally {
      setBusy(false);
    }
  };

  const remove = () => {
    const note = kind === 'issue' ? ' The pieces inside stay published.' : '';
    if (!window.confirm(`Delete this ${noun} for good?${note} This cannot be undone.`)) return;
    act(kind === 'post' ? `/api/posts/${id}` : `/api/issues/${id}`, { method: 'DELETE' });
  };

  const hide = () => {
    const reason = window.prompt('Reason for takedown (shown to the author):', 'Taken down by Edition');
    if (!reason?.trim()) return;
    act(`/api/admin/${noun}s/${id}/takedown`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ takenDown: true, reason }),
    });
  };

  return (
    <div className="flex items-center gap-4 text-xs text-black dark:text-white">
      {!mine && <ReportButton {...(kind === 'post' ? { commPostId: id } : { issueId: id })} boxClassName="w-3 h-3" />}
      {(mine || admin) && (
        <button onClick={remove} disabled={busy} className="p-0 opacity-70 hover:opacity-100 disabled:opacity-30">Delete</button>
      )}
      {admin && !mine && (
        <button onClick={hide} disabled={busy} className="p-0 text-red-700 hover:opacity-70 disabled:opacity-30">Hide</button>
      )}
    </div>
  );
}
