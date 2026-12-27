'use client';

import SignInPrompt from '@/components/SignInPrompt';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useUser } from '@clerk/nextjs';
import Nav from '@/components/Nav';

const OPTIONS = [
  { key: 'article', label: 'Article', description: 'Create a zine-like post with images, texts, quotes and video embeds.' },
  { key: 'av', label: 'AV', description: 'Embed a podcast, video, track.' },
  { key: 'issue', label: 'Issue', description: 'A collection of articles and AV.' },
  { key: 'comm', label: 'Comm', description: 'A short text post or quote. Shows up on your Comm tab.' },
] as const;

export default function CreatePicker() {
  const router = useRouter();
  const { isSignedIn, isLoaded } = useUser();
  // Our own Prisma username, not Clerk's - the two can diverge if the
  // webhook had to de-duplicate on signup, and /c/[username] only
  // recognizes the Prisma one.
  const [ownUsername, setOwnUsername] = useState<string | null>(null);

  useEffect(() => {
    if (!isSignedIn) return;
    let cancelled = false;
    fetch('/api/me')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.username) setOwnUsername(data.username);
      })
      .catch((error) => console.error('Failed to fetch current user:', error));
    return () => {
      cancelled = true;
    };
  }, [isSignedIn]);

  const [drafts, setDrafts] = useState<{ id: string; title: string; updatedAt: string }[]>([]);

  useEffect(() => {
    if (!isSignedIn) return;
    fetch('/api/drafts')
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => Array.isArray(data) && setDrafts(data))
      .catch((error) => console.error('Failed to fetch drafts:', error));
  }, [isSignedIn]);

  const deleteDraft = async (id: string) => {
    if (!window.confirm('Delete this draft? This cannot be undone.')) return;
    const res = await fetch(`/api/drafts/${id}`, { method: 'DELETE' });
    if (res.ok) setDrafts((prev) => prev.filter((d) => d.id !== id));
    else alert('Failed to delete draft');
  };

  const handleSelect = (key: (typeof OPTIONS)[number]['key']) => {
    if (key === 'comm') {
      if (!ownUsername) return;
      router.push(`/c/${ownUsername}?tab=Comm`);
    } else if (key === 'issue') {
      router.push('/create/issue');
    } else {
      router.push(`/dashboard?format=${key}`);
    }
  };

  if (!isLoaded) {
    return <div className="min-h-screen bg-white dark:bg-black" />;
  }

  if (!isSignedIn) {
    return (
      <div className="min-h-screen bg-white dark:bg-black text-black dark:text-white">
        <Nav />
        <SignInPrompt message="Sign in to start creating." />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white dark:bg-black text-black dark:text-white">
      <Nav />

      <main className="px-4 py-8 max-w-md mx-auto">
        <h1 className="text-2xl font-bold mb-6">What are you creating?</h1>

        <div className="flex flex-col gap-3">
          {OPTIONS.map((opt) => (
            <button
              key={opt.key}
              onClick={() => handleSelect(opt.key)}
              className="text-left border border-gray-300 dark:border-gray-700 p-4 hover:border-black dark:hover:border-white"
            >
              <div className="text-base font-bold mb-1">{opt.label}</div>
              <div className="text-xs text-black dark:text-white">{opt.description}</div>
            </button>
          ))}
        </div>

        {drafts.length > 0 && (
          <section className="mt-10">
            <h2 className="text-sm font-bold uppercase tracking-widest mb-3">Your drafts</h2>
            {drafts.map((d) => (
              <div key={d.id} className="flex items-center justify-between gap-3 border-b border-gray-300 dark:border-gray-700 py-3">
                <button onClick={() => router.push(`/dashboard?draft=${d.id}`)} className="text-left p-0 flex-1">
                  <span className="block text-base">{d.title.trim() || 'Untitled'}</span>
                  <span className="block text-xs opacity-60">{new Date(d.updatedAt).toLocaleString()}</span>
                </button>
                <button onClick={() => deleteDraft(d.id)} className="ed-btn">Delete</button>
              </div>
            ))}
          </section>
        )}
      </main>
    </div>
  );
}
