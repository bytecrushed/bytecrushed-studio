'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Send } from 'lucide-react';
import { toast } from 'sonner';
import { BrandBadge } from '@/components/BrandMark';

interface ChatMessage {
  id: string;
  senderRole: 'admin' | 'client';
  senderName: string;
  body: string;
  createdAt: string;
}

function formatTime(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  return sameDay
    ? d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) +
        ' ' +
        d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

/**
 * Human-style chat thread shared by admin, owner workspace and the staging preview.
 * Identify the conversation with `siteSlug` and/or `orderId`.
 */
export function ChatThread({
  siteSlug,
  orderId,
  viewer,
  senderName,
  className = '',
  emptyHint = 'No messages yet. Say hello!',
  onActivity
}: {
  siteSlug?: string | null;
  orderId?: string | null;
  viewer: 'admin' | 'client';
  senderName?: string;
  className?: string;
  emptyHint?: string;
  onActivity?: () => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const lastCount = useRef(0);

  const query = new URLSearchParams();
  if (siteSlug) query.set('siteSlug', siteSlug);
  if (orderId) query.set('orderId', orderId);
  const qs = query.toString();

  const load = useCallback(
    async (silent = false) => {
      try {
        const res = await fetch(`/api/messages?${qs}`, { cache: 'no-store' });
        const out = await res.json();
        if (!res.ok) throw new Error(out.error || 'Could not load messages');
        setMessages(out.messages || []);
        if ((out.messages || []).length !== lastCount.current) {
          lastCount.current = (out.messages || []).length;
          onActivity?.();
        }
      } catch (err) {
        if (!silent) toast.error(err instanceof Error ? err.message : 'Could not load messages');
      } finally {
        setLoading(false);
      }
    },
    [qs, onActivity]
  );

  useEffect(() => {
    setLoading(true);
    lastCount.current = 0;
    load();
    const timer = setInterval(() => load(true), 8000);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    try {
      const res = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: text, siteSlug, orderId, name: senderName })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Could not send');
      setMessages(out.messages || []);
      setDraft('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not send');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className={`flex min-h-0 flex-col ${className}`}>
      <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-1 py-2" aria-live="polite">
        {loading ? (
          <div className="flex justify-center py-6">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--accent-text)]" />
          </div>
        ) : messages.length === 0 ? (
          <p className="py-6 text-center text-xs text-[var(--ink-subtle)]">{emptyHint}</p>
        ) : (
          messages.map((m) => {
            const mine = m.senderRole === viewer;
            const fromStudio = !mine && m.senderRole === 'admin';
            return (
              <div key={m.id} className={`flex items-end gap-2 ${mine ? 'justify-end' : 'justify-start'}`}>
                {fromStudio ? <BrandBadge size={26} className="mb-4" /> : null}
                <div className="max-w-[85%]">
                  <div
                    className={`whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[13px] leading-relaxed ${
                      mine
                        ? 'rounded-br-md bg-[var(--accent)] text-white'
                        : 'rounded-bl-md bg-[var(--surface-elevated)] text-[var(--ink)]'
                    }`}
                  >
                    {m.body}
                  </div>
                  <p className={`mt-0.5 text-[10px] text-[var(--ink-subtle)] ${mine ? 'text-right' : ''}`}>
                    {mine ? 'You' : m.senderName} · {formatTime(m.createdAt)}
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      <form onSubmit={send} className="mt-2 flex items-end gap-2">
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              send(e as unknown as React.FormEvent);
            }
          }}
          rows={2}
          maxLength={4000}
          placeholder="Write a message…"
          aria-label="Message"
          className="bc-input flex-1 resize-none !py-2 !text-[13px]"
        />
        <button
          type="submit"
          disabled={sending || !draft.trim()}
          aria-label="Send message"
          className="bc-btn-primary !p-2.5"
        >
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </button>
      </form>
    </div>
  );
}
