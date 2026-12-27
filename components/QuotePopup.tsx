'use client';

import { useEffect, useState } from 'react';
import MentionTextarea from '@/components/MentionTextarea';

const MAX_LENGTH = 500;

interface Props {
  article: {
    id: string;
    title: string;
    featuredImage?: string | null;
    author: { username: string };
  };
  quote: string; // the selected words, or '' for a plain repost
  darkMode: boolean;
  onClose: () => void;
  onPosted: () => void;
}

// Small pop-up editor for posting a piece (or a line from it) to your Comm.
export default function QuotePopup({ article, quote, darkMode, onClose, onPosted }: Props) {
  const [text, setText] = useState('');
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState('');

  const quoted = quote ? `\u201C${quote}\u201D` : '';
  // The quote and the two line breaks after it count towards the limit.
  const room = MAX_LENGTH - (quoted ? quoted.length + 2 : 0);
  const full = [quoted, text.trim()].filter(Boolean).join('\n\n');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const post = async () => {
    if (!full) return;
    setPosting(true);
    setError('');
    try {
      const res = await fetch('/api/comm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: full, quotedArticleId: article.id }),
      });
      if (res.ok) {
        onPosted();
        return;
      }
      const err = await res.json().catch(() => null);
      setError(err?.error || 'Failed to post');
    } catch (e) {
      console.error('Failed to post:', e);
      setError('Failed to post');
    }
    setPosting(false);
  };

  const border = darkMode ? 'border-gray-700' : 'border-gray-300';

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/50 flex items-start justify-center px-4 pt-[10vh] overflow-y-auto animate-fade-in"
      // A stray tap outside must not throw away something already typed.
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !text.trim()) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Post to your Comm"
        className={`w-full max-w-md border p-4 mb-10 text-left ${border} ${darkMode ? 'bg-black text-white' : 'bg-white text-black'}`}
      >
        <div className="flex justify-between items-center mb-3">
          <h2 className="text-sm font-bold">Post to your Comm</h2>
          <button onClick={onClose} className="text-xs p-0 hover:opacity-60">
            Cancel
          </button>
        </div>

        {quoted && (
          <p className={`text-sm italic border-l-2 pl-3 mb-3 max-h-32 overflow-y-auto break-words ${border}`}>{quoted}</p>
        )}

        <MentionTextarea
          value={text}
          onChange={setText}
          placeholder="Add your own words. Use @ to mention someone."
          maxLength={room}
          rows={4}
          className={`w-full border bg-transparent p-3 text-sm focus:outline-none resize-none mb-3 ${border} ${darkMode ? 'text-white focus:border-white' : 'text-black focus:border-black'}`}
        />

        <div className={`flex gap-3 border p-3 mb-3 ${border}`}>
          {article.featuredImage && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={article.featuredImage} alt="" className="w-12 h-12 object-cover flex-shrink-0" />
          )}
          <div className="min-w-0">
            <div className="text-xs font-bold truncate">{article.title}</div>
            <div className="text-sm">{article.author.username}</div>
          </div>
        </div>

        {error && <p className="text-xs text-red-700 mb-2">{error}</p>}

        <div className="flex justify-between items-center">
          <span className="text-xs">
            {full.length}/{MAX_LENGTH}
          </span>
          <button
            onClick={post}
            disabled={posting || !full}
            className={`text-xs font-semibold px-4 py-2 hover:opacity-80 disabled:opacity-40 ${darkMode ? 'bg-white text-black' : 'bg-black text-white'}`}
          >
            {posting ? 'Posting...' : 'Post'}
          </button>
        </div>
      </div>
    </div>
  );
}
