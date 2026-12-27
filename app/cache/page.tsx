'use client';

import SignInPrompt from '@/components/SignInPrompt';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useUser } from '@clerk/nextjs';
import Nav from '@/components/Nav';
import ContentActions from '@/components/ContentActions';

interface CacheItem {
  id: string;
  slug: string;
  title: string;
  creatorUsername: string;
  creatorCardColor?: string;
  savedAt: string;
  thumbnail?: string;
  type: 'issues' | 'av' | 'articles';
  isLiked?: boolean;
}

const TABS = ['Issues', 'AV', 'Articles'] as const;
type TabType = (typeof TABS)[number];

function bucketByTime(items: CacheItem[]) {
  const now = new Date();
  const buckets: Record<string, CacheItem[]> = {
    'This Week': [],
    'This Month': [],
    'Last Month': [],
    'Last 3 Months': [],
    Rest: [],
  };

  for (const item of items) {
    const saved = new Date(item.savedAt);
    const daysAgo = (now.getTime() - saved.getTime()) / (1000 * 60 * 60 * 24);

    if (daysAgo <= 7) buckets['This Week'].push(item);
    else if (daysAgo <= 30) buckets['This Month'].push(item);
    else if (daysAgo <= 60) buckets['Last Month'].push(item);
    else if (daysAgo <= 90) buckets['Last 3 Months'].push(item);
    else buckets['Rest'].push(item);
  }

  return buckets;
}

export default function Cache() {
  const { isSignedIn, isLoaded } = useUser();
  const [items, setItems] = useState<CacheItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabType>('Issues');
  const [query, setQuery] = useState('');

  // The server does the matching (title, description, tags, creator and the
  // words inside the piece), so typing here searches the full text.
  useEffect(() => {
    if (!isSignedIn) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    const run = async () => {
      try {
        const q = query.trim();
        const response = await fetch(q ? `/api/cache?q=${encodeURIComponent(q)}` : '/api/cache');
        if (response.ok && !cancelled) setItems(await response.json());
      } catch (error) {
        if (!cancelled) console.error('Failed to fetch cache:', error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    const t = setTimeout(run, query.trim() ? 300 : 0);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [isSignedIn, query]);

  const filtered = items.filter((item) => item.type === activeTab.toLowerCase());

  const buckets = bucketByTime(filtered);

  return (
    <div className="min-h-screen bg-white dark:bg-black text-black dark:text-white">
      <Nav />

      <main className="py-5 max-w-3xl mx-auto w-full">
        {/* Header + search */}
        <div className="px-4 pb-4 border-b border-gray-200 dark:border-gray-800">
          <h1 className="text-2xl font-bold mb-4">Cache</h1>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search titles, tags and text in your cache..."
            className="w-full px-4 py-3 border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900 text-sm focus:outline-none focus:border-black dark:focus:border-white focus:bg-white dark:focus:bg-black"
          />
        </div>

        {/* Section tabs */}
        <div className="flex gap-4 px-4 py-4 border-b border-gray-200 dark:border-gray-800 overflow-x-auto">
          {TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`text-sm whitespace-nowrap pb-2 border-b-2 transition text-black dark:text-white ${
                activeTab === tab ? 'border-black dark:border-white' : 'border-transparent hover:opacity-60'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {!isSignedIn ? (
          isLoaded ? (
            <SignInPrompt message="Sign in to start saving pieces to your cache." />
          ) : null
        ) : loading ? (
          <p className="text-center text-black dark:text-white mt-12">Setting the type...</p>
        ) : filtered.length === 0 ? (
          <p className="text-center text-black dark:text-white mt-12">Nothing saved here yet</p>
        ) : (
          Object.entries(buckets).map(([label, bucketItems]) =>
            bucketItems.length > 0 ? (
              <div key={label} className="mb-8">
                <h2 className="text-sm font-bold px-4 pb-3">{label}</h2>
                <div className="flex gap-3 px-4 overflow-x-auto pb-2">
                  {bucketItems.map((item) => (
                    <div key={item.id} className="flex-shrink-0 w-[140px]">
                      <Link href={`/c/${item.creatorUsername}/p/${item.slug}`}>
                        <div
                          className={`w-full ${item.type === 'av' ? 'aspect-video' : 'aspect-[4/5]'} mb-2 overflow-hidden`}
                          style={{ backgroundColor: item.thumbnail ? undefined : (item.creatorCardColor || '#3A3A3A') }}
                        >
                          {item.thumbnail && (
                            <img src={item.thumbnail} alt={item.title} className="w-full h-full object-cover" />
                          )}
                        </div>
                        <div className="text-sm font-bold leading-tight mb-1 truncate hover:opacity-60">{item.title}</div>
                      </Link>
                      <Link
                        href={`/c/${item.creatorUsername}`}
                        className="text-xs text-black dark:text-white mb-2 block hover:opacity-60"
                      >
                        {item.creatorUsername}
                      </Link>
                      <ContentActions
                        articleId={item.id}
                        initialLiked={item.isLiked}
                        initialCached={true}
                        onCacheChange={(isCached) => {
                          if (!isCached) {
                            setItems((prev) => prev.filter((i) => i.id !== item.id));
                          }
                        }}
                      />
                    </div>
                  ))}
                </div>
              </div>
            ) : null
          )
        )}
      </main>
    </div>
  );
}
