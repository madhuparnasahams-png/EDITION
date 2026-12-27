'use client';

interface SlidingTabsProps {
  tabs: readonly string[];
  activeTab: string;
  onChange: (tab: string) => void;
}

// A tab strip where the active-state indicator is ONLY the underline - tab
// labels are always the same color (no grey/black split), and the underline
// glides between positions.
//
// The tabs are equal widths, so the underline is one tab wide and only its
// transform changes. The browser animates that off the main thread, so it stays
// smooth even while the new tab's content is still being drawn.
export default function SlidingTabs({ tabs, activeTab, onChange }: SlidingTabsProps) {
  const index = Math.max(0, tabs.indexOf(activeTab));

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
        aria-hidden="true"
        className="absolute bottom-0 left-0 h-0.5 bg-black dark:bg-white transition-transform duration-[550ms] ease-[cubic-bezier(0.45,0,0.2,1)] motion-reduce:transition-none"
        style={{ width: `${100 / tabs.length}%`, transform: `translateX(${index * 100}%)` }}
      />
    </div>
  );
}
