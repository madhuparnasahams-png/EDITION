'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';

export interface FeaturedItemData {
  id: string;
  type: 'ARTICLE' | 'IMAGE';
  imageUrl?: string | null;
  title?: string | null;
  linkUrl?: string | null;
  article?: {
    id: string;
    slug: string;
    title: string;
    description?: string | null;
    featuredImage?: string | null;
    author: { username: string };
  } | null;
}

const SECONDS_PER_SLIDE = 6;

// The cover story. Admin-curated (FeaturedItem), shown in the order the admin
// chose: articles or uploaded images, with the headline under the picture like
// a magazine. On wide screens it fills the left column; elsewhere it scrolls
// with the page.
export default function FeaturedCarousel({ items }: { items: FeaturedItemData[] }) {
  const track = useRef<HTMLDivElement>(null);
  const jumpingTo = useRef<number | null>(null);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  if (items.length === 0) return null;
  const current = Math.min(active, items.length - 1);

  const goTo = (i: number) => {
    const el = track.current;
    if (!el) return;
    jumpingTo.current = i;
    setActive(i);
    el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' });
  };

  // Keeps the dots right when the reader swipes.
  const onScroll = () => {
    const el = track.current;
    if (!el || !el.clientWidth) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (jumpingTo.current !== null) {
      if (i === jumpingTo.current) jumpingTo.current = null;
      return;
    }
    setActive(i);
  };

  return (
    <div
      className="flex flex-col min-h-0 lg:h-full animate-fade-in"
      onPointerEnter={(e) => e.pointerType === 'mouse' && setPaused(true)}
      onPointerLeave={() => setPaused(false)}
    >
      <div
        ref={track}
        onScroll={onScroll}
        onPointerDown={() => (jumpingTo.current = null)}
        className="flex min-h-0 lg:flex-1 overflow-x-auto snap-x snap-mandatory [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((item, i) => {
          const isArticle = item.type === 'ARTICLE' && item.article;
          const image = isArticle ? item.article!.featuredImage : item.imageUrl;
          const title = isArticle ? item.article!.title : item.title;
          const href = isArticle ? `/c/${item.article!.author.username}/p/${item.article!.slug}` : item.linkUrl || null;
          const external = !!href && /^https?:\/\//i.test(href);

          const inner = (
            <>
              {/* Always the same 4:5 shape as an article thumbnail. On wide
                  screens it is as big as it can be while the words under it
                  still fit in the frame. */}
              <div className="w-full lg:basis-[125cqw] lg:min-h-0 lg:[container-type:size]">
                <div
                  className="mx-auto aspect-[4/5] w-full max-w-[56dvh] lg:max-w-none lg:w-[min(100cqw,80cqh)] bg-cover bg-center bg-[#2c2c27]"
                  style={{ backgroundImage: image ? `url(${JSON.stringify(image)})` : undefined }}
                />
              </div>
              {title && (
                <div className="pt-3 text-center shrink-0">
                  <h2 className="text-2xl lg:text-3xl xl:text-[1.6rem] font-bold leading-tight line-clamp-2">{title}</h2>
                  {isArticle && item.article!.description && (
                    <p className="text-sm mt-1 line-clamp-2 lg:line-clamp-1">{item.article!.description}</p>
                  )}
                  {isArticle && <p className="text-xs uppercase tracking-widest mt-2 opacity-80">By {item.article!.author.username}</p>}
                </div>
              )}
            </>
          );
          const cls = 'w-full flex-shrink-0 snap-center flex flex-col min-h-0 lg:[container-type:size]';
          const hidden = i !== current;

          if (!href) return <div key={item.id} className={cls}>{inner}</div>;
          return external ? (
            <a key={item.id} href={href} target="_blank" rel="noopener noreferrer" tabIndex={hidden ? -1 : 0} className={cls}>{inner}</a>
          ) : (
            <Link key={item.id} href={href} tabIndex={hidden ? -1 : 0} className={cls}>{inner}</Link>
          );
        })}
      </div>

      {/* Dots. The current one is a short bar that fills, then moves on. */}
      {items.length > 1 && (
        <div className="flex justify-center items-center gap-2.5 pt-4">
          {items.map((item, i) => {
            const distance = Math.abs(i - current);
            const size = distance <= 3 ? 'w-1.5 h-1.5' : distance === 4 ? 'w-1 h-1' : 'w-[3px] h-[3px]';
            return (
              <button
                key={item.id}
                onClick={() => goTo(i)}
                aria-label={`Show feature ${i + 1} of ${items.length}`}
                aria-current={i === current}
                className={`relative block flex-shrink-0 p-0 border-none rounded-full overflow-hidden transition-all duration-300 bg-[#2c2c27]/40 dark:bg-white/40 after:absolute after:-inset-2 ${
                  i === current ? 'w-7 h-1.5' : size
                }`}
              >
                {i === current && (
                  <span
                    className="ed-dot-fill absolute inset-0 rounded-full bg-[#2c2c27] dark:bg-white"
                    style={{ animationDuration: `${SECONDS_PER_SLIDE}s`, animationPlayState: paused ? 'paused' : 'running' }}
                    onAnimationEnd={() => goTo((current + 1) % items.length)}
                  />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
