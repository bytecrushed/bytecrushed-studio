'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Coffee,
  CreditCard,
  ExternalLink,
  Hammer,
  Loader2,
  Mail,
  MessageCircle,
  Rocket,
  Send,
  Sparkles,
  Wand2
} from 'lucide-react';
import { toast } from 'sonner';
import { BrandBadge, BrandWatermark } from '@/components/BrandMark';
import { ChatThread } from '@/components/ChatThread';

type TaskKind =
  | 'reply'
  | 'go_live'
  | 'quote'
  | 'confirm_payment'
  | 'start_build'
  | 'send_preview'
  | 'past_due'
  | 'enquiry';

interface WorkTask {
  id: string;
  kind: TaskKind;
  title: string;
  detail: string;
  orderId: string | null;
  siteSlug: string | null;
  enquiryId?: string | null;
  customerName?: string;
}

interface WaitingItem {
  id: string;
  title: string;
  detail: string;
  siteSlug: string | null;
  orderId: string | null;
}

const KIND_META: Record<TaskKind, { label: string; icon: any }> = {
  reply: { label: 'Message', icon: MessageCircle },
  go_live: { label: 'Go live', icon: Rocket },
  quote: { label: 'Quote', icon: Sparkles },
  confirm_payment: { label: 'Payment', icon: CreditCard },
  start_build: { label: 'Build', icon: Hammer },
  send_preview: { label: 'Preview', icon: Send },
  past_due: { label: 'Overdue', icon: CreditCard },
  enquiry: { label: 'Enquiry', icon: Mail }
};

export function AdminWorkQueue({
  onOpenSite,
  onChanged,
  onCount
}: {
  onOpenSite: (slug: string, tab: 'builder' | 'domains' | 'settings') => void;
  onChanged: () => void;
  onCount: (n: number) => void;
}) {
  const [tasks, setTasks] = useState<WorkTask[]>([]);
  const [waiting, setWaiting] = useState<WaitingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [previewMsg, setPreviewMsg] = useState('');

  const refresh = useCallback(
    async (silent = false) => {
      try {
        const res = await fetch('/api/admin/work-queue', { cache: 'no-store' });
        const out = await res.json();
        if (!res.ok) throw new Error(out.error || 'Could not load work queue');
        setTasks(out.tasks || []);
        setWaiting(out.waiting || []);
        onCount((out.tasks || []).length);
      } catch (err) {
        if (!silent) toast.error(err instanceof Error ? err.message : 'Could not load work queue');
      } finally {
        setLoading(false);
      }
    },
    [onCount]
  );

  useEffect(() => {
    refresh();
    const timer = setInterval(() => refresh(true), 20000);
    return () => clearInterval(timer);
  }, [refresh]);

  const selected = useMemo(
    () => tasks.find((t) => t.id === selectedId) || tasks[0] || null,
    [tasks, selectedId]
  );

  useEffect(() => {
    if (selected?.kind === 'send_preview') {
      const first = (selected.customerName || '').split(' ')[0] || 'there';
      setPreviewMsg(
        `Hi ${first}, the first version of your site is ready to look at. Have a click around and tell me what you'd like changed — we can keep tweaking it together until you're happy, then we'll pick a point to take it live.`
      );
    }
  }, [selected?.id, selected?.kind, selected?.customerName]);

  async function run(label: string, fn: () => Promise<Response>, success: string) {
    setBusy(true);
    try {
      const res = await fn();
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error || `${label} failed`);
      toast.success(success);
      await refresh(true);
      onChanged();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `${label} failed`);
    } finally {
      setBusy(false);
    }
  }

  const patchOrder = (id: string, paymentStatus: string) =>
    fetch(`/api/admin/orders/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentStatus })
    });

  const provision = (id: string, shareWithCustomer: boolean, message?: string) =>
    fetch(`/api/admin/orders/${encodeURIComponent(id)}/provision`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shareWithCustomer, message })
    });

  function renderActions(t: WorkTask) {
    switch (t.kind) {
      case 'confirm_payment':
        return (
          <button
            type="button"
            disabled={busy}
            className="bc-btn-primary !text-xs"
            onClick={() =>
              run('Payment', () => patchOrder(t.orderId!, 'paid'), 'Payment recorded — build task unlocked')
            }
          >
            <CheckCircle2 className="h-3.5 w-3.5" /> Payment received
          </button>
        );
      case 'quote':
        return (
          <div className="flex flex-wrap gap-2">
            <p className="w-full text-xs text-[var(--ink-muted)]">
              Agree the price with them in the chat below, then move it forward.
            </p>
            <button
              type="button"
              disabled={busy}
              className="bc-btn-primary !text-xs"
              onClick={() =>
                run('Quote', () => patchOrder(t.orderId!, 'reserved'), 'Quote agreed — waiting on payment')
              }
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> Quote agreed
            </button>
          </div>
        );
      case 'start_build':
        return (
          <button
            type="button"
            disabled={busy}
            className="bc-btn-primary !text-xs"
            onClick={() =>
              run(
                'Draft',
                () => provision(t.orderId!, false),
                'Private draft created from their brief — open the builder next'
              )
            }
          >
            <Hammer className="h-3.5 w-3.5" /> Create draft from brief
          </button>
        );
      case 'send_preview':
        return (
          <div className="space-y-2.5">
            <div className="flex flex-wrap gap-2">
              {t.siteSlug ? (
                <button
                  type="button"
                  className="bc-btn-outline !text-xs"
                  onClick={() => onOpenSite(t.siteSlug!, 'builder')}
                >
                  <Wand2 className="h-3.5 w-3.5" /> Open builder
                </button>
              ) : null}
              {t.siteSlug ? (
                <a
                  href={`/preview/${t.siteSlug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="bc-btn-outline !text-xs"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> View draft
                </a>
              ) : null}
            </div>
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-[var(--ink-muted)]">
                Message sent with the preview
              </span>
              <textarea
                value={previewMsg}
                onChange={(e) => setPreviewMsg(e.target.value)}
                rows={4}
                className="bc-input !text-[13px]"
              />
            </label>
            <button
              type="button"
              disabled={busy}
              className="bc-btn-primary !text-xs"
              onClick={() =>
                run(
                  'Send',
                  () => provision(t.orderId!, true, previewMsg),
                  'Preview shared and your message sent'
                )
              }
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              Send preview &amp; message
            </button>
          </div>
        );
      case 'go_live':
        return (
          <div className="flex flex-wrap gap-2">
            {t.siteSlug ? (
              <button
                type="button"
                className="bc-btn-outline !text-xs"
                onClick={() => onOpenSite(t.siteSlug!, 'domains')}
              >
                Domain setup <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : null}
            <button
              type="button"
              disabled={busy}
              className="bc-btn-primary !text-xs"
              onClick={() =>
                run(
                  'Go live',
                  () =>
                    fetch(`/api/admin/sites/${encodeURIComponent(t.siteSlug!)}`, {
                      method: 'PATCH',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ status: 'active' })
                    }),
                  'Site is live 🎉'
                )
              }
            >
              <Rocket className="h-3.5 w-3.5" /> Go live
            </button>
          </div>
        );
      case 'past_due':
        return t.siteSlug ? (
          <button
            type="button"
            className="bc-btn-outline !text-xs"
            onClick={() => onOpenSite(t.siteSlug!, 'settings')}
          >
            Open site <ArrowRight className="h-3.5 w-3.5" />
          </button>
        ) : null;
      case 'enquiry':
        return (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              className="bc-btn-primary !text-xs"
              onClick={() =>
                run(
                  'Enquiry',
                  () =>
                    fetch('/api/admin/enquiries', {
                      method: 'PATCH',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ id: t.enquiryId, status: 'contacted' })
                    }),
                  'Marked as contacted'
                )
              }
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> Mark contacted
            </button>
          </div>
        );
      default:
        return null;
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-5 w-5 animate-spin text-[var(--accent-text)]" />
      </div>
    );
  }

  const hasChat = selected && (selected.orderId || selected.siteSlug) && selected.kind !== 'enquiry';

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-5">
        <div className="bc-surface-cobalt relative overflow-hidden rounded-2xl p-5">
          <BrandWatermark size={160} inverted className="absolute -bottom-8 -right-8" />
          <div className="relative z-10">
            <p className="text-[11px] font-medium text-white/75">bytecrushed studio queue</p>
            <h2 className="font-display mt-1 text-2xl text-white">
              {tasks.length ? `${tasks.length} thing${tasks.length === 1 ? '' : 's'} to do` : 'All caught up'}
            </h2>
            <p className="mt-0.5 text-xs text-white/80">
              Most urgent first. Work from the top.
            </p>
          </div>
        </div>

        {tasks.length === 0 ? (
          <div className="bc-surface rounded-2xl p-8 text-center">
            <BrandBadge size={40} className="mx-auto" />
            <p className="mt-3 text-sm font-medium text-[var(--ink)]">Nothing needs you right now.</p>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">New orders and messages will show up here.</p>
          </div>
        ) : (
          <ol className="bc-surface divide-y divide-[var(--border)] overflow-hidden rounded-2xl">
            {tasks.map((t, i) => {
              const meta = KIND_META[t.kind];
              const Icon = meta.icon;
              const active = selected?.id === t.id;
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(t.id)}
                    className={`flex w-full cursor-pointer items-start gap-3 px-4 py-3 text-left transition-colors ${
                      active ? 'bg-[var(--accent-soft)]' : 'hover:bg-[var(--surface-elevated)]/60'
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                        i === 0 ? 'bg-[var(--accent)] text-white' : 'bg-[var(--surface-elevated)] text-[var(--ink-muted)]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-[13px] font-semibold text-[var(--ink)]">{t.title}</span>
                        {i === 0 ? (
                          <span className="rounded-full bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-text)]">
                            Next up
                          </span>
                        ) : null}
                      </span>
                      <span className="mt-0.5 line-clamp-2 block text-[11px] text-[var(--ink-muted)]">
                        {t.detail}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        )}

        {waiting.length > 0 ? (
          <div>
            <h3 className="mb-2 text-xs font-semibold text-[var(--ink-muted)]">
              In conversation with clients ({waiting.length})
            </h3>
            <div className="bc-surface divide-y divide-[var(--border)] overflow-hidden rounded-2xl">
              {waiting.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => setSelectedId(`wait:${w.orderId}`)}
                  className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-[var(--surface-elevated)]/60"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-medium text-[var(--ink)]">{w.title}</span>
                    <span className="block truncate text-[11px] text-[var(--ink-subtle)]">{w.detail}</span>
                  </span>
                  <MessageCircle className="h-3.5 w-3.5 shrink-0 text-[var(--ink-subtle)]" />
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      <div className="lg:col-span-7">
        {(() => {
          const waitSel = selectedId?.startsWith('wait:')
            ? waiting.find((w) => `wait:${w.orderId}` === selectedId)
            : null;
          if (waitSel) {
            return (
              <div className="bc-surface flex h-[calc(100dvh-14rem)] min-h-[420px] flex-col rounded-2xl p-5">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--ink)]">{waitSel.title}</h3>
                    <p className="text-[11px] text-[var(--ink-muted)]">{waitSel.detail}</p>
                  </div>
                  <div className="flex gap-1.5">
                    {waitSel.siteSlug ? (
                      <>
                        <button
                          type="button"
                          className="bc-btn-outline !px-2.5 !py-1 !text-[11px]"
                          onClick={() => onOpenSite(waitSel.siteSlug!, 'builder')}
                        >
                          <Wand2 className="h-3 w-3" /> Builder
                        </button>
                        <button
                          type="button"
                          className="bc-btn-outline !px-2.5 !py-1 !text-[11px]"
                          onClick={() => onOpenSite(waitSel.siteSlug!, 'settings')}
                        >
                          Go live…
                        </button>
                      </>
                    ) : null}
                  </div>
                </div>
                <ChatThread
                  key={waitSel.id}
                  orderId={waitSel.orderId}
                  siteSlug={waitSel.siteSlug}
                  viewer="admin"
                  className="flex-1"
                />
              </div>
            );
          }
          if (!selected) return null;
          return (
            <div className="bc-surface space-y-4 rounded-2xl p-5">
              <div>
                <p className="font-mono-label text-[10px] uppercase tracking-wide text-[var(--accent-text)]">
                  {KIND_META[selected.kind].label}
                </p>
                <h3 className="font-display mt-1 text-xl text-[var(--ink)]">{selected.title}</h3>
                <p className="mt-1 text-xs text-[var(--ink-muted)]">{selected.detail}</p>
              </div>
              {renderActions(selected)}
              {hasChat ? (
                <div className="flex h-[360px] flex-col border-t border-[var(--border)] pt-3">
                  <p className="mb-1 text-[11px] font-semibold text-[var(--ink-muted)]">
                    Conversation with {selected.customerName || 'client'}
                  </p>
                  <ChatThread
                    key={selected.id}
                    orderId={selected.orderId}
                    siteSlug={selected.siteSlug}
                    viewer="admin"
                    className="flex-1"
                    onActivity={() => refresh(true)}
                  />
                </div>
              ) : null}
            </div>
          );
        })()}
      </div>
    </div>
  );
}
