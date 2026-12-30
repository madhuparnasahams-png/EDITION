'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';

interface SlidingTabsProps {
  tabs: readonly string[];
  activeTab: string;
  onChange: (tab: string) => void;
}

// ---- The underline stretches like a pill -----------------------------------
// The front end shoots across first and the back end follows, so the pill
// grows long and then closes up again under the new tab. Its thickness never
// changes and both ends stay round.
// Positions are counted in tabs: the second tab runs from 1 to 2.

interface State { l: number; r: number }

const FRAME = 1000 / 60;
const HEAD = { delay: 0, time: 600 };
const TAIL = { delay: 110, time: 650 };
const TOTAL = TAIL.delay + TAIL.time;
const INSET = 0.22; // share of a tab left empty on each side of the resting pill

// cubic-bezier(x1, y1, x2, y2), solved for y at a given x.
function bezier(x1: number, y1: number, x2: number, y2: number) {
  const at = (t: number, a: number, b: number) => 3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t;
  return (x: number) => {
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 22; i++) {
      const mid = (lo + hi) / 2;
      if (at(mid, x1, x2) < x) lo = mid;
      else hi = mid;
    }
    return at((lo + hi) / 2, y1, y2);
  };
}

const CINEMA = bezier(0.45, 0.05, 0.15, 1);
// Used when a second tap arrives mid-flight: no standing start.
const CARRY = bezier(0.3, 0.4, 0.2, 1);

// The pill at one moment, cut out of a strip as wide as all the tabs.
function outline({ l, r }: State, count: number) {
  const left = ((l + INSET) / count) * 100;
  const right = ((count - r + INSET) / count) * 100;
  return `inset(0 ${right.toFixed(3)}% 0 ${left.toFixed(3)}% round 999px)`;
}

function plan(from: State, target: number, carried: boolean): State[] {
  const movingRight = 2 * target + 1 >= from.l + from.r;
  const ease = carried ? CARRY : CINEMA;
  const along = (t: number, part: { delay: number; time: number }) =>
    ease(Math.min(1, Math.max(0, (t - (carried ? part.delay / 3 : part.delay)) / part.time)));
  const frames: State[] = [];
  for (let t = 0; t < TOTAL + FRAME; t += FRAME) {
    const head = along(t, HEAD);
    const tail = along(t, TAIL);
    frames.push({
      l: from.l + (target - from.l) * (movingRight ? tail : head),
      r: from.r + (target + 1 - from.r) * (movingRight ? head : tail),
    });
  }
  return frames;
}

const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

// A tab strip where the active-state indicator is ONLY the underline - tab
// labels are always the same color (no grey/black split).
//
// The whole movement is worked out in advance and handed to the browser as
// keyframes, so it stays smooth even while the new tab is still being drawn.
export default function SlidingTabs({ tabs, activeTab, onChange }: SlidingTabsProps) {
  const index = Math.max(0, tabs.indexOf(activeTab));
  const line = useRef<HTMLSpanElement>(null);
  const run = useRef<{ animation: Animation; frames: State[] } | null>(null);
  const last = useRef({ index, count: tabs.length });

  useBrowserLayoutEffect(() => {
    const previous = last.current;
    last.current = { index, count: tabs.length };
    if (previous.index === index && previous.count === tabs.length) return;

    // Where the line is right now, so a second tap in mid-flight flows on.
    let from: State = { l: previous.index, r: previous.index + 1 };
    let carried = false;
    const current = run.current;
    if (current && current.animation.playState === 'running') {
      const at = Math.round(Number(current.animation.currentTime ?? 0) / FRAME);
      from = current.frames[Math.min(at, current.frames.length - 1)];
      carried = true;
    }
    current?.animation.cancel();
    run.current = null;

    const el = line.current;
    if (!el?.animate || previous.count !== tabs.length) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const frames = plan(from, index, carried);
    const animation = el.animate(
      frames.map((f) => ({ clipPath: outline(f, tabs.length) })),
      { duration: (frames.length - 1) * FRAME, easing: 'linear' }
    );
    run.current = { animation, frames };
  }, [index, tabs.length]);

  return (
    <div className="relative flex justify-around border-b border-gray-200 dark:border-gray-800">
      {tabs.map((tab) => (
        <button
          key={tab}
          onClick={() => onChange(tab)}
          className="flex-1 text-center py-4 text-base text-black dark:text-white hover:opacity-60"
        >
          {tab}
        </button>
      ))}
      <span
        ref={line}
        aria-hidden="true"
        className="ed-tab-line pointer-events-none absolute bottom-0 left-0 w-full h-[2px] md:h-[5px] bg-black dark:bg-white"
        style={{ clipPath: outline({ l: index, r: index + 1 }, tabs.length) }}
      />
    </div>
  );
}
