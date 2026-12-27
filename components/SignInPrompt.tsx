'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { authHref } from '@/lib/authLinks';

export default function SignInPrompt({ message }: { message: string }) {
  const pathname = usePathname();
  return (
    <div className="flex flex-col items-center gap-4 py-12 px-4 text-center text-black dark:text-white">
      <p>{message}</p>
      <Link href={authHref('sign-in', pathname)} className="ed-btn ed-btn-solid">
        Sign in
      </Link>
      <p className="text-sm">
        New to Edition?{' '}
        <Link href={authHref('sign-up', pathname)} className="underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}
