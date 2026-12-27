'use client';

import { useState } from 'react';

export interface Message {
  id: string;
  name: string;
  email: string;
  message: string;
  topic: string; // "general" | "grievance" | "appeal"
  status: 'new' | 'read' | 'resolved';
  createdAt: string;
}

const TOPIC_LABELS: Record<string, string> = { general: 'General', grievance: 'Grievance', appeal: 'Appeal' };
const STATUS_LABELS = { new: 'New', read: 'Acknowledged', resolved: 'Resolved' };
const RESOLVE_WITHIN_DAYS = 7;

// How long a grievance or appeal has left before the resolution deadline.
function deadline(createdAt: string) {
  const due = new Date(createdAt).getTime() + RESOLVE_WITHIN_DAYS * 86400000;
  const ms = due - Date.now();
  if (ms < 0) return 'Overdue';
  const days = Math.ceil(ms / 86400000);
  return days === 1 ? '1 day left' : `${days} days left`;
}

interface Props {
  messages: Message[];
  loading: boolean;
  actioningId: string | null;
  onStatus: (id: string, status: Message['status']) => void;
}

export default function AdminMessages({ messages, loading, actioningId, onStatus }: Props) {
  const [filter, setFilter] = useState<'open' | 'resolved' | 'all'>('open');
  const visible = messages.filter((m) => filter === 'all' || (filter === 'resolved') === (m.status === 'resolved'));
  const button =
    'text-xs font-semibold px-3 py-1.5 border border-gray-300 dark:border-gray-700 hover:border-black dark:hover:border-white disabled:opacity-40';

  return (
    <div className="animate-fade-in">
      <p className="text-xs mb-3 opacity-70">
        Everything sent through the Contact page. Acknowledge grievances within 24 hours and resolve them within {RESOLVE_WITHIN_DAYS} days.
      </p>
      <div className="flex gap-4 mb-6">
        {(['open', 'resolved', 'all'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`text-xs px-3 py-1.5 border transition-colors capitalize ${
              filter === f ? 'bg-black text-white border-black dark:bg-white dark:text-black dark:border-white' : 'border-gray-300 dark:border-gray-700'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-center py-12 opacity-60">Loading...</p>
      ) : visible.length === 0 ? (
        <p className="text-center py-12">Nothing here.</p>
      ) : (
        <div className="flex flex-col gap-4">
          {visible.map((m) => {
            const urgent = m.topic !== 'general' && m.status !== 'resolved';
            return (
              <div key={m.id} className="border border-gray-200 dark:border-gray-800 p-4 animate-slide-up">
                <div className="flex justify-between items-start mb-2 gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-bold break-words">{m.name}</div>
                    <div className="text-xs mt-0.5 break-all">
                      {m.email} · {new Date(m.createdAt).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })} · {STATUS_LABELS[m.status]}
                    </div>
                  </div>
                  <span
                    className={`text-xs uppercase font-semibold border px-2 py-0.5 flex-shrink-0 ${
                      m.topic === 'general' ? 'border-gray-400' : 'text-red-700 border-red-700'
                    }`}
                  >
                    {TOPIC_LABELS[m.topic] || m.topic}
                  </span>
                </div>

                <p className="text-sm whitespace-pre-wrap break-words mb-3">{m.message}</p>
                {urgent && <p className="text-xs text-red-700 mb-3">{deadline(m.createdAt)}</p>}

                <div className="flex flex-wrap gap-3">
                  <a
                    href={`mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent(`Edition: your ${m.topic === 'general' ? 'message' : m.topic}`)}`}
                    className={button}
                  >
                    Reply by email
                  </a>
                  {m.status === 'new' && (
                    <button onClick={() => onStatus(m.id, 'read')} disabled={actioningId === m.id} className={button}>
                      Mark acknowledged
                    </button>
                  )}
                  <button
                    onClick={() => onStatus(m.id, m.status === 'resolved' ? 'read' : 'resolved')}
                    disabled={actioningId === m.id}
                    className={button}
                  >
                    {m.status === 'resolved' ? 'Reopen' : 'Resolve'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
