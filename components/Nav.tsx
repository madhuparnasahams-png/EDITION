'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { authHref } from '@/lib/authLinks';
import { useEffect, useState } from 'react';
import { useUser, useClerk } from '@clerk/nextjs';
import { Menu, Search, Mail, X } from '@/components/Icons';
import SlidingTabs from '@/components/SlidingTabs';
import Dateline from '@/components/Dateline';

interface NavProps {
  tabs?: string[];
  activeTab?: string;
  onTabChange?: (tab: string) => void;
}

export default function Nav({ tabs, activeTab, onTabChange }: NavProps) {
  const { isSignedIn } = useUser();
  const { signOut } = useClerk();
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  // Our own Prisma username, not Clerk's - the two can diverge when the
  // webhook had to de-duplicate a username on signup, and /c/[username]
  // routes only recognize the Prisma one.
  const [ownUsername, setOwnUsername] = useState<string | null>(null);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!isSignedIn) {
      setOwnUsername(null);
      return;
    }
    let cancelled = false;
    fetch('/api/inbox/unread-count')
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => { if (!cancelled && d) setUnread(d.count || 0); })
      .catch(() => {});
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

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  return (
    <>
      <nav className="ed-masthead border-b border-gray-200 dark:border-gray-800 sticky top-0 bg-white dark:bg-black z-50">
        <div className="relative px-4 py-3 grid grid-cols-3 items-center">
          {/* Hamburger */}
          <div className="flex justify-start">
            <button
              onClick={() => setMenuOpen((open) => !open)}
              aria-label={menuOpen ? 'Close menu' : 'Menu'}
              aria-expanded={menuOpen}
              className="bg-transparent border-none cursor-pointer p-0 text-black dark:text-white"
            >
              {menuOpen ? <X size={26} strokeWidth={1.8} /> : <Menu size={26} strokeWidth={1.8} />}
            </button>
          </div>

          {/* Logo - truly centered via grid, not flex justify-between (which
              only centers when both side columns happen to be equal width,
              and the right side changes width between signed-in/out) */}
          <div className="flex flex-col items-center min-w-0">
            <Link href="/" className="text-[calc(1.5rem+1px)] leading-7 font-bold text-black dark:text-white">
              Edition
            </Link>
            <Dateline />
          </div>

          {/* Search only - sign in/up/out all live in the hamburger menu,
              keeping this row uncluttered regardless of auth state. */}
          <div className="flex items-center justify-end gap-2">
            {isSignedIn && (
              <Link href="/inbox" aria-label="Inbox" className="relative p-2 inline-block">
                <Mail size={24} strokeWidth={1.8} />
                {unread > 0 && (
                  <span className="absolute top-1 right-0 min-w-[16px] h-4 px-1 bg-red-700 text-white text-[10px] font-bold leading-4 text-center animate-pop">
                    {unread > 9 ? '9+' : unread}
                  </span>
                )}
              </Link>
            )}
            <Link href="/discovery" aria-label="Search" className="p-2 bg-transparent border-none cursor-pointer inline-block">
              <Search size={24} strokeWidth={1.8} />
            </Link>
          </div>

          {/* Slide-out menu. It hangs below the header, so the logo and the menu
              button never move however quickly the menu is opened and closed. */}
          <div
            onClick={() => setMenuOpen(false)}
            aria-hidden="true"
            className={`absolute left-0 top-full w-full h-[calc(100dvh-100%)] bg-black/30 transition-[opacity,visibility] duration-300 ${
              menuOpen ? 'opacity-100 visible' : 'opacity-0 invisible'
            }`}
          />
          <div
            className={`absolute left-0 top-full z-[60] w-full sm:w-80 h-[calc(100dvh-100%)] overflow-y-auto overscroll-contain bg-white dark:bg-black border-t sm:border-r border-gray-200 dark:border-gray-800 transition-[translate,visibility] duration-300 ease-in-out ${
              menuOpen ? 'translate-x-0 visible' : '-translate-x-full invisible'
            }`}
          >
          <ul className="list-none">
            {[
              { label: 'Home', href: '/' },
              { label: 'Discovery', href: '/discovery' },
              { label: 'Cache', href: '/cache' },
              ...(isSignedIn ? [{ label: unread > 0 ? `Inbox (${unread})` : 'Inbox', href: '/inbox' }] : []),
              { label: 'gap' },
              { label: 'Create', href: '/create' },
              ...(isSignedIn && ownUsername
                ? [{ label: 'Spread (Profile)', href: `/c/${ownUsername}` }]
                : []),
              { label: 'gap' },
              { label: 'Settings', href: '/settings' },
              { label: 'Help Center', href: '/help' },
              { label: 'Contact', href: '/contact' },
              { label: 'About Edition', href: '/about' },
              { label: 'gap' },
              // Sign in/up now live only here, not in the top row - keep
              // that the sole, clearly-labeled entry point for signed-out
              // visitors (was previously a mislabeled "Spread (Profile)"
              // link pointing at /sign-in).
              ...(isSignedIn ? [{ label: 'Sign Out', href: null }] : [
                { label: 'Sign In', href: authHref('sign-in', pathname) },
                { label: 'Sign Up', href: authHref('sign-up', pathname) },
              ]),
            ].map((item, i) =>
              item.label === 'gap' ? (
                <li key={i} className="py-2" />
              ) : item.href === null ? (
                <li key={i} className="border-b border-gray-200 dark:border-gray-800 px-4 py-4 text-sm">
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      signOut(() => router.push('/'));
                    }}
                    className="block w-full text-left hover:opacity-60 text-black dark:text-white bg-transparent border-none p-0 cursor-pointer"
                  >
                    {item.label}
                  </button>
                </li>
              ) : (
                <li key={i} className="border-b border-gray-200 dark:border-gray-800 px-4 py-4 text-sm">
                  <Link href={item.href!} onClick={() => setMenuOpen(false)} className="block hover:opacity-60 text-black dark:text-white">
                    {item.label}
                  </Link>
                </li>
              )
            )}
          </ul>
          </div>
        </div>

        {/* Optional second row - controlled by the parent page. Sliding
            underline (SlidingTabs) shows which tab is active - no color
            distinction needed since the label color stays the same. */}
        {tabs && tabs.length > 0 && (
          <div className="border-t border-gray-200 dark:border-gray-800">
            <SlidingTabs tabs={tabs} activeTab={activeTab || tabs[0]} onChange={(t) => onTabChange?.(t)} />
          </div>
        )}
      </nav>

    </>
  );
}
