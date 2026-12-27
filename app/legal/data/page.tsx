import Nav from '@/components/Nav';
import Link from 'next/link';

import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Export or Delete My Data',
  description: 'How to request a copy of your Edition data or delete your account.',
  alternates: { canonical: '/legal/data' },
};

export default function DataExportDelete() {
  return (
    <div className="min-h-screen bg-white dark:bg-black text-black dark:text-white">
      <Nav />
      <main className="px-4 py-8 max-w-md mx-auto">
        <h1 className="text-3xl font-bold mb-6">Export or Delete My Data</h1>
        <p className="text-sm leading-relaxed mb-4 text-black dark:text-white">
          You can permanently delete your account and all associated content (Spread, articles,
          and Cache) from your account settings.
        </p>
        <p className="text-sm leading-relaxed mb-6 text-black dark:text-white">
          Sign in, then download a copy of your profile, pieces, drafts, comments and saves as a single file.
          Images are included as links.
        </p>
        <a href="/api/export" download className="ed-btn mr-3">
          Download my data
        </a>
        <Link
          href="/settings"
          className="inline-block border border-black dark:border-white px-4 py-2 text-sm hover:bg-black hover:text-white dark:hover:bg-white dark:hover:text-black"
        >
          Go to Settings
        </Link>
      </main>
    </div>
  );
}
