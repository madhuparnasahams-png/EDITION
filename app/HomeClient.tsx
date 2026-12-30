'use client';

import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import { FEED_PAGE_SIZE } from "@/lib/feed";
import { useUser } from "@clerk/nextjs";
import PostControls from '@/components/PostControls';
import CommPostContent from '@/components/CommPostContent';
import Nav from "@/components/Nav";
import ContentActions from "@/components/ContentActions";
import FeaturedCarousel from "@/components/FeaturedCarousel";
import CreatorSuggestionCards from "@/components/CreatorSuggestionCards";

const TABS = ['Feed', 'Articles', 'AV', 'Issues'] as const;
type TabType = (typeof TABS)[number];

// How often (every N items) a suggestion strip gets spliced into the mixed
// feed - "randomly mixed in" without needing true randomness; a fixed
// interval reads as organic once actual content is between each one.
const SUGGESTION_INTERVAL = 6;

// Home as the reader left it. It lives only in memory, so moving around the app
// keeps it exactly as it was and reloading the page fetches a fresh one.
let snapshot: {
  viewer: string;
  activeTab: TabType;
  featured: any[];
  feed: any[];
  hasMore: boolean;
  suggested: any[];
  continueReading: any[];
  articles: any[];
  tabArticlesLoaded: boolean;
  issues: any[];
  issuesLoaded: boolean;
} | null = null;

export default function Newsstand({
  initialFeatured = [],
  initialFeed = [],
}: {
  initialFeatured?: any[];
  initialFeed?: any[];
}) {
  const { isSignedIn, isLoaded, user } = useUser();
  const viewer = isLoaded ? user?.id ?? 'anon' : null;
  const [saved] = useState(() => snapshot);
  const [articles, setArticles] = useState<any[]>(saved?.articles ?? []);
  const [tabArticlesLoaded, setTabArticlesLoaded] = useState(saved?.tabArticlesLoaded ?? false);
  const [continueReading, setContinueReading] = useState<any[]>(saved?.continueReading ?? []);
  const [activeTab, setActiveTab] = useState<TabType>(saved?.activeTab ?? 'Feed');
  const [issues, setIssues] = useState<any[]>(saved?.issues ?? []);
  const [issuesLoaded, setIssuesLoaded] = useState(saved?.issuesLoaded ?? false);

  // The hero and the signed-out feed arrive already rendered from the server;
  // the first fetch swaps in the signed-in reader's personalised version.
  const [featuredItems, setFeaturedItems] = useState<any[]>(saved?.featured ?? initialFeatured);
  const [mixedFeed, setMixedFeed] = useState<any[]>(saved?.feed ?? initialFeed);
  const [mixedLoading, setMixedLoading] = useState(!saved && initialFeed.length === 0);
  const [suggestedCreators, setSuggestedCreators] = useState<any[]>(saved?.suggested ?? []);
  const [hasMore, setHasMore] = useState(saved?.hasMore ?? initialFeed.length >= FEED_PAGE_SIZE);
  const [loadingMore, setLoadingMore] = useState(false);
  const [feedReady, setFeedReady] = useState(!!saved);
  // Whose Home is on screen. Only a different reader (sign in or out) refetches.
  const loadedFor = useRef<string | null>(saved?.viewer ?? null);

  // Articles/AV tabs - fetched lazily, same pattern as Issues, since Feed
  // (the default landing tab) doesn't need this list at all anymore.
  useEffect(() => {
    if ((activeTab !== 'Articles' && activeTab !== 'AV') || tabArticlesLoaded) return;
    const fetchArticles = async () => {
      try {
        const response = await fetch("/api/articles");
        if (response.ok) setArticles(await response.json());
      } catch (error) {
        console.error("Failed to fetch articles:", error);
      } finally {
        setTabArticlesLoaded(true);
      }
    };
    fetchArticles();
  }, [activeTab, tabArticlesLoaded]);

  useEffect(() => {
    if (activeTab !== 'Issues' || issuesLoaded) return;
    const fetchIssues = async () => {
      try {
        const response = await fetch('/api/issues');
        if (response.ok) setIssues(await response.json());
      } catch (error) {
        console.error('Failed to fetch issues:', error);
      } finally {
        setIssuesLoaded(true);
      }
    };
    fetchIssues();
  }, [activeTab, issuesLoaded]);

  // Feed tab's own content - fetched once per visit, not every time the
  // reader comes back to Home.
  useEffect(() => {
    if (!viewer || loadedFor.current === viewer) return;
    if (loadedFor.current) {
      setTabArticlesLoaded(false);
      setIssuesLoaded(false);
      setFeedReady(false);
    }
    loadedFor.current = viewer;

    const load = async () => {
      try {
        const [featuredRes, mixedRes, suggestedRes, progressRes] = await Promise.all([
          fetch('/api/featured'),
          fetch('/api/feed/mixed'),
          fetch('/api/creators/suggested'),
          viewer === 'anon' ? null : fetch('/api/reading-progress'),
        ]);
        if (featuredRes.ok) setFeaturedItems(await featuredRes.json());
        if (suggestedRes.ok) setSuggestedCreators(await suggestedRes.json());
        setContinueReading(progressRes?.ok ? await progressRes.json() : []);
        if (mixedRes.ok) {
          const items = await mixedRes.json();
          setMixedFeed(items);
          setHasMore(items.length >= FEED_PAGE_SIZE);
          setFeedReady(true);
        }
      } catch (error) {
        console.error('Failed to fetch feed:', error);
      } finally {
        setMixedLoading(false);
      }
    };
    load();
  }, [viewer]);

  useEffect(() => {
    if (!feedReady || !loadedFor.current) return;
    snapshot = {
      viewer: loadedFor.current,
      activeTab,
      featured: featuredItems,
      feed: mixedFeed,
      hasMore,
      suggested: suggestedCreators,
      continueReading,
      articles,
      tabArticlesLoaded,
      issues,
      issuesLoaded,
    };
  });

  const loadMore = async () => {
    const last = mixedFeed[mixedFeed.length - 1];
    if (!last) return;
    const before = last.kind === 'comm' ? last.data.createdAt : last.data.publishedAt;
    setLoadingMore(true);
    try {
      const res = await fetch(`/api/feed/mixed?before=${encodeURIComponent(before)}`);
      if (!res.ok) throw new Error('load more failed');
      const items: any[] = await res.json();
      setMixedFeed((prev) => {
        const seen = new Set(prev.map((i) => `${i.kind}-${i.data.id}`));
        return [...prev, ...items.filter((i) => !seen.has(`${i.kind}-${i.data.id}`))];
      });
      setHasMore(items.length >= FEED_PAGE_SIZE);
    } catch (error) {
      console.error('Failed to load more:', error);
      alert('Could not load more. Please try again.');
    } finally {
      setLoadingMore(false);
    }
  };

  // Articles/AV tabs are filtered by the article's `format` tag - not a
  // content restriction, just where it's surfaced.
  const visibleArticles =
    activeTab === 'Articles'
      ? articles.filter((a) => a.format === 'ARTICLE' && !a.issueId)
      : activeTab === 'AV'
      ? articles.filter((a) => a.format === 'AV' && !a.issueId)
      : [];

  // Splice suggestion strips into the mixed feed at a fixed interval.
  const feedWithSuggestions: { type: string; data: any }[] = [];
  mixedFeed.forEach((item, i) => {
    feedWithSuggestions.push({ type: item.kind, data: item.data });
    const slotIndex = Math.floor((i + 1) / SUGGESTION_INTERVAL) - 1;
    if ((i + 1) % SUGGESTION_INTERVAL === 0) {
      const chunk = suggestedCreators.slice(slotIndex * 5, slotIndex * 5 + 5);
      if (chunk.length > 0) feedWithSuggestions.push({ type: 'suggestions', data: chunk });
    }
  });

  // Only the Feed tab has the cover, and only when there is something on it.
  const split = activeTab === 'Feed' && featuredItems.length > 0;
  // Two cards side by side next to the cover, three when the grid has the page.
  const grid = `flex flex-col gap-8 max-w-3xl mx-auto lg:grid lg:max-w-none lg:items-start ${
    split ? 'lg:grid-cols-2 lg:gap-x-10 lg:gap-y-10 lg:px-6 xl:gap-x-12 xl:px-8' : 'lg:grid-cols-3 lg:gap-x-16 lg:gap-y-10 lg:px-10'
  }`;

  return (
    <div className="min-h-screen bg-white dark:bg-black text-black dark:text-white animate-fade-in">
      <h1 className="sr-only">Edition: a newsstand for independent creators</h1>
      <Nav tabs={[...TABS]} activeTab={activeTab} onTabChange={(t) => setActiveTab(t as TabType)} />

      {/* Main Content */}
      <main className="max-w-[1500px] xl:max-w-[1800px] mx-auto px-4 lg:px-10 pt-4 lg:pt-8 pb-12">
        {/* Wide screens: the cover stays on the left while the feed scrolls on
            the right. Narrower screens: one column, and it all scrolls. */}
        <div className={split ? 'lg:grid lg:grid-cols-[clamp(38%,calc((100dvh-16.25rem)*0.8),46%)_minmax(0,1fr)] lg:gap-10 lg:items-start lg:pl-8' : undefined}>
        {split && (
          <div className="mb-10 lg:mb-0 lg:sticky lg:top-[9.75rem] lg:h-[calc(100dvh-10.5rem)]">
            <FeaturedCarousel items={featuredItems} />
          </div>
        )}
        <div className="min-w-0">

        {/* Continue Reading - latest 5, signed in only */}
        {activeTab === 'Feed' && isSignedIn && continueReading.length > 0 && (
          <div className="max-w-3xl mx-auto mb-12 lg:max-w-none">
            <h2 className="text-sm font-bold mb-4 text-black dark:text-white">Continue Reading</h2>
            <div className="flex gap-3 overflow-x-auto pb-2">
              {continueReading.slice(0, 5).map((entry) => (
                <Link
                  key={entry.id}
                  href={`/c/${entry.article.author.username}/p/${entry.article.slug}`}
                  className="flex-shrink-0 w-[180px]"
                >
                  <div
                    className="w-full aspect-[4/5] mb-2 overflow-hidden relative"
                    style={{ backgroundColor: entry.article.featuredImage ? undefined : (entry.article.author?.cardColor || '#3A3A3A') }}
                  >
                    {entry.article.featuredImage && (
                      <img src={entry.article.featuredImage} alt={entry.article.title} className="w-full h-full object-cover" />
                    )}
                    <div className="absolute bottom-0 left-0 right-0 h-1 bg-gray-300 dark:bg-gray-700">
                      <div
                        className="h-full bg-black dark:bg-white"
                        style={{ width: `${Math.round(entry.progress * 100)}%` }}
                      />
                    </div>
                  </div>
                  <div className="text-sm font-bold leading-tight truncate hover:opacity-60">{entry.article.title}</div>
                  <div className="text-sm text-black dark:text-white">{entry.article.author.username}</div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Feed tab - mixed stream: articles, AV, issues, and follow-only
            reposts/quotes, interleaved by recency, with creator-suggestion
            strips mixed in periodically. */}
        {activeTab === 'Feed' && (
          mixedLoading ? (
            <div className="text-center py-12">Setting the type...</div>
          ) : feedWithSuggestions.length > 0 ? (
            <div className={grid}>
              {feedWithSuggestions.map((entry, i) => {
                if (entry.type === 'suggestions') {
                  return (
                    <div key={`sugg-${i}`} className="min-w-0 lg:col-span-full">
                      <CreatorSuggestionCards creators={entry.data} />
                    </div>
                  );
                }

                if (entry.type === 'issue') {
                  const issue = entry.data;
                  return (
                    <Link key={`issue-${issue.id}`} href={`/c/${issue.author.username}/issue/${issue.id}`}>
                      <div
                        className="w-[70%] lg:w-full aspect-[4/5] mx-auto mb-3 overflow-hidden"
                        style={{ backgroundColor: issue.coverImage ? undefined : (issue.author?.cardColor || '#3A3A3A') }}
                      >
                        {issue.coverImage && (
                          <img src={issue.coverImage} alt={issue.title} className="w-full h-full object-cover" />
                        )}
                      </div>
                      <div className="w-[70%] lg:w-full mx-auto grid grid-cols-[1fr_auto] gap-x-3">
                        <h2 className="text-[21px] xl:text-[1.05rem] font-bold leading-tight hover:opacity-60">{issue.title}</h2>
                        <span className="text-sm text-black dark:text-white text-right self-center whitespace-nowrap">
                          {issue.itemCount} {issue.itemCount === 1 ? 'piece' : 'pieces'}
                        </span>
                      </div>
                      <div className="w-[70%] lg:w-full mx-auto text-sm text-black dark:text-white mt-1">{issue.author.username}</div>
                    </Link>
                  );
                }

                if (entry.type === 'comm') {
                  const post = entry.data;
                  return (
                    <div key={`comm-${post.id}`} className="w-[70%] lg:w-full mx-auto border border-gray-200 dark:border-gray-800 p-4">
                      <div className="flex justify-between items-center mb-2">
                        <Link href={`/c/${post.author.username}`} className="text-sm font-bold hover:opacity-60">
                          {post.author.username}
                        </Link>
                        <span className="text-sm text-black dark:text-white">
                          {new Date(post.createdAt).toLocaleDateString('en-US', { day: 'numeric', month: 'short' })}
                        </span>
                      </div>
                      <CommPostContent post={post} textClassName="text-sm leading-relaxed" />
                      <div className="mt-3">
                        <PostControls kind="post" id={post.id} author={post.author.username} onGone={() => setMixedFeed((all: any[]) => all.filter((x) => !(x.kind === 'comm' && x.data.id === post.id)))} />
                      </div>
                    </div>
                  );
                }

                // 'article' - covers both ARTICLE and AV formats
                const article = entry.data;
                return (
                  <div key={`article-${article.id}`}>
                    <Link href={`/c/${article.author.username}/p/${article.slug}`}>
                      <div
                        className={`w-[70%] lg:w-full ${article.format === 'AV' ? 'aspect-video' : 'aspect-[4/5]'} mx-auto mb-3 overflow-hidden relative`}
                        style={{ backgroundColor: article.featuredImage ? undefined : (article.author?.cardColor || '#3A3A3A') }}
                      >
                        {article.featuredImage && (
                          <img src={article.featuredImage} alt={article.title} className="w-full h-full object-cover" />
                        )}
                        {article.format === 'AV' && (
                          <span className="absolute top-2 left-2 text-[10px] font-bold bg-black text-white px-2 py-0.5">
                            AV
                          </span>
                        )}
                      </div>
                    </Link>

                    <div className="w-[70%] lg:w-full mx-auto grid grid-cols-[1fr_auto] gap-x-3 gap-y-2">
                      {/* The title gets the full width of the card, with the date under it. */}
                      <div className="col-span-2 flex flex-col gap-1">
                        <h2 className="text-[21px] xl:text-[1.05rem] font-bold leading-tight">
                          <Link href={`/c/${article.author.username}/p/${article.slug}`} className="hover:opacity-60">
                            {article.title}
                          </Link>
                        </h2>
                        <span className="text-sm text-black/80 dark:text-white/80">
                          {new Date(article.publishedAt).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: '2-digit' })}
                        </span>
                      </div>

                      <ContentActions
                        articleId={article.id}
                        initialLiked={article.isLiked}
                        initialCached={article.isCached}
                      />
                      <Link
                        href={`/c/${article.author.username}`}
                        className="self-center text-sm text-black dark:text-white text-right hover:opacity-60"
                      >
                        {article.author.username}
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-center text-black dark:text-white py-12">Nothing off the press yet</p>
          )
        )}

        {activeTab === 'Feed' && !mixedLoading && hasMore && mixedFeed.length > 0 && (
          <div className="flex justify-center mt-10">
            <button onClick={loadMore} disabled={loadingMore} className="ed-btn disabled:opacity-40">
              {loadingMore ? 'Setting the type...' : 'Load more'}
            </button>
          </div>
        )}

        {/* Issues tab */}
        {activeTab === 'Issues' && (
          <div className={grid}>
            {!issuesLoaded ? (
              <div className="text-center py-12">Setting the type...</div>
            ) : issues.length > 0 ? (
              issues.map((issue) => (
                <Link key={issue.id} href={`/c/${issue.author.username}/issue/${issue.id}`}>
                  <div
                    className="w-[70%] lg:w-full aspect-[4/5] mx-auto mb-3 overflow-hidden"
                    style={{ backgroundColor: issue.coverImage ? undefined : (issue.author?.cardColor || '#3A3A3A') }}
                  >
                    {issue.coverImage && (
                      <img src={issue.coverImage} alt={issue.title} className="w-full h-full object-cover" />
                    )}
                  </div>
                  <div className="w-[70%] lg:w-full mx-auto grid grid-cols-[1fr_auto] gap-x-3">
                    <h2 className="text-[21px] xl:text-[1.05rem] font-bold leading-tight hover:opacity-60">{issue.title}</h2>
                    <span className="text-sm text-black dark:text-white text-right self-center whitespace-nowrap">
                      {issue.itemCount} {issue.itemCount === 1 ? 'piece' : 'pieces'}
                    </span>
                  </div>
                  <div className="w-[70%] lg:w-full mx-auto text-sm text-black dark:text-white mt-1">{issue.author.username}</div>
                </Link>
              ))
            ) : (
              <p className="text-center text-black dark:text-white py-12">No issues yet</p>
            )}
          </div>
        )}

        {/* Articles / AV tabs */}
        {(activeTab === 'Articles' || activeTab === 'AV') && (
          !tabArticlesLoaded ? (
            <div className="text-center py-12">Setting the type...</div>
          ) : visibleArticles.length > 0 ? (
            <div className={grid}>
              {visibleArticles.map((article: any) => (
                <div key={article.id}>
                  <Link href={`/c/${article.author.username}/p/${article.slug}`}>
                    <div
                      className={`w-[70%] lg:w-full ${article.format === 'AV' ? 'aspect-video' : 'aspect-[4/5]'} mx-auto mb-3 overflow-hidden relative`}
                      style={{ backgroundColor: article.featuredImage ? undefined : (article.author?.cardColor || '#3A3A3A') }}
                    >
                      {article.featuredImage && (
                        <img src={article.featuredImage} alt={article.title} className="w-full h-full object-cover" />
                      )}
                      {article.format === 'AV' && (
                        <span className="absolute top-2 left-2 text-[10px] font-bold bg-black text-white px-2 py-0.5">
                          AV
                        </span>
                      )}
                    </div>
                  </Link>

                  <div className="w-[70%] lg:w-full mx-auto grid grid-cols-[1fr_auto] gap-x-3 gap-y-2">
                    {/* The title gets the full width of the card, with the date under it. */}
                    <div className="col-span-2 flex flex-col gap-1">
                      <h2 className="text-[21px] xl:text-[1.05rem] font-bold leading-tight">
                        <Link href={`/c/${article.author.username}/p/${article.slug}`} className="hover:opacity-60">
                          {article.title}
                        </Link>
                      </h2>
                      <span className="text-sm text-black/80 dark:text-white/80">
                        {new Date(article.publishedAt).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: '2-digit' })}
                      </span>
                    </div>

                    <ContentActions
                      articleId={article.id}
                      initialLiked={article.isLiked}
                      initialCached={article.isCached}
                    />
                    <Link
                      href={`/c/${article.author.username}`}
                      className="self-center text-sm text-black dark:text-white text-right hover:opacity-60"
                    >
                      {article.author.username}
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-center text-black dark:text-white py-12">Nothing off the press yet</p>
          )
        )}
        </div>
        </div>
      </main>
    </div>
  );
}
