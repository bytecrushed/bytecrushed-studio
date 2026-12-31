'use client';

import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Copy,
  CreditCard,
  ExternalLink,
  Hammer,
  Loader2,
  Rocket,
  Send,
  Sparkles,
  Wand2
} from 'lucide-react';
import { toast } from 'sonner';
import { ChatThread } from '@/components/ChatThread';
import type { ProjectOrderItem, SiteItem } from '@/components/AdminWorkspace';

export function AdminSiteChatView({
  site,
  order,
  onOpenTab,
  onProvisionOrder,
  onUpdateOrderStatus,
  onGoLive,
  onChatActivity
}: {
  site: SiteItem | null;
  order: ProjectOrderItem | null;
  onOpenTab: (tab: 'builder' | 'style' | 'domains' | 'database' | 'settings') => void;
  onProvisionOrder: (order: ProjectOrderItem, shareWithCustomer: boolean, message?: string) => Promise<void>;
  onUpdateOrderStatus: (orderId: string, paymentStatus: string) => Promise<void>;
  onGoLive: (siteSlug: string) => Promise<void>;
  onChatActivity: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [briefOpen, setBriefOpen] = useState(false);
  const [previewComposerOpen, setPreviewComposerOpen] = useState(false);
  const [previewMsg, setPreviewMsg] = useState('');

  const businessLabel = site?.name || order?.businessName || 'project';
  const customerFirst = (order?.customerName || '').split(' ')[0] || 'there';

  useEffect(() => {
    setPreviewComposerOpen(false);
    setBriefOpen(false);
    setPreviewMsg(
      `Hi ${customerFirst}, the first version of your site is ready to look at. Have a click around and tell me what you'd like changed — we can keep tweaking it together until you're happy, then we'll pick a point to take it live.`
    );
  }, [site?.id, order?.id, customerFirst]);

  async function runBusy(fn: () => Promise<void>) {
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  }

  let nextStepBanner: React.ReactNode = null;

  if (order && !site && order.paymentStatus === 'pending_quote') {
    nextStepBanner = (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--accent)]/25 bg-[var(--accent-soft)]/70 px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-xs text-[var(--ink)]">
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--accent-text)]" />
          <span>
            <strong>Custom quote requested.</strong> Agree the price below, then confirm.
          </span>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => runBusy(() => onUpdateOrderStatus(order.id, 'reserved'))}
          className="bc-btn-primary !px-3 !py-1.5 !text-xs"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
          Quote agreed
        </button>
      </div>
    );
  } else if (order && !site && order.paymentStatus === 'reserved') {
    nextStepBanner = (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--warning)]/30 bg-[var(--warning)]/10 px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-xs text-[var(--ink)]">
          <CreditCard className="h-3.5 w-3.5 shrink-0 text-[var(--warning)]" />
          <span>
            <strong>£{order.dueTodayGbp} due</strong> · Waiting for payment from {order.customerName}.
          </span>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => runBusy(() => onUpdateOrderStatus(order.id, 'paid'))}
          className="bc-btn-primary !px-3 !py-1.5 !text-xs"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
          Payment received
        </button>
      </div>
    );
  } else if (order && !site && order.paymentStatus === 'paid') {
    nextStepBanner = (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--accent)]/25 bg-[var(--accent-soft)]/70 px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-xs text-[var(--ink)]">
          <Hammer className="h-3.5 w-3.5 shrink-0 text-[var(--accent-text)]" />
          <span>
            <strong>Paid £{order.dueTodayGbp}</strong> · Ready to generate the draft site from brief.
          </span>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => runBusy(() => onProvisionOrder(order, false))}
          className="bc-btn-primary !px-3 !py-1.5 !text-xs"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Hammer className="h-3.5 w-3.5" />}
          Create draft from brief
        </button>
      </div>
    );
  } else if (site && site.status === 'draft' && order) {
    nextStepBanner = (
      <div className="space-y-2.5 rounded-xl border border-[var(--accent)]/25 bg-[var(--accent-soft)]/60 px-3.5 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-[var(--ink)]">
            <Wand2 className="h-3.5 w-3.5 shrink-0 text-[var(--accent-text)]" />
            <span>
              <strong>Hidden draft</strong> · Polish it, then share the preview with {customerFirst}.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onOpenTab('builder')}
              className="bc-btn-outline !px-2.5 !py-1 !text-[11px]"
            >
              <Wand2 className="h-3 w-3" /> Builder
            </button>
            <a
              href={`/preview/${site.slug}`}
              target="_blank"
              rel="noreferrer"
              className="bc-btn-outline !px-2.5 !py-1 !text-[11px]"
            >
              <ExternalLink className="h-3 w-3" /> View Draft
            </a>
            <button
              type="button"
              onClick={() => setPreviewComposerOpen((v) => !v)}
              className="bc-btn-primary !px-2.5 !py-1 !text-[11px]"
            >
              <Send className="h-3 w-3" /> Send preview
            </button>
          </div>
        </div>
        {previewComposerOpen ? (
          <div className="space-y-2 border-t border-[var(--border)] pt-2.5">
            <textarea
              value={previewMsg}
              onChange={(e) => setPreviewMsg(e.target.value)}
              rows={3}
              className="bc-input w-full !text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPreviewComposerOpen(false)}
                className="bc-btn-outline !px-2.5 !py-1 !text-[11px]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  runBusy(async () => {
                    await onProvisionOrder(order, true, previewMsg);
                    setPreviewComposerOpen(false);
                  })
                }
                className="bc-btn-primary !px-3 !py-1 !text-[11px]"
              >
                {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Send className="h-3 w-3" />}
                Send preview &amp; message
              </button>
            </div>
          </div>
        ) : null}
      </div>
    );
  } else if (site && site.status === 'staging' && site.approvedForLaunchAt) {
    nextStepBanner = (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--success)]/30 bg-[var(--accent-soft)] px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-xs text-[var(--ink)]">
          <Rocket className="h-3.5 w-3.5 shrink-0 text-[var(--success)]" />
          <span>
            <strong>Approved for launch</strong>{' '}
            ({new Date(site.approvedForLaunchAt).toLocaleDateString('en-GB')}). Connect the domain and go live.
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onOpenTab('domains')}
            className="bc-btn-outline !px-2.5 !py-1 !text-[11px]"
          >
            Domains <ArrowRight className="h-3 w-3" />
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => runBusy(() => onGoLive(site.slug))}
            className="bc-btn-primary !px-3 !py-1 !text-[11px]"
          >
            {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Rocket className="h-3 w-3" />}
            Go live
          </button>
        </div>
      </div>
    );
  } else if (site && site.status === 'past_due') {
    nextStepBanner = (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--danger)]/30 bg-[var(--danger)]/10 px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-xs text-[var(--ink)]">
          <CreditCard className="h-3.5 w-3.5 shrink-0 text-[var(--danger)]" />
          <span>
            <strong>Payment overdue</strong>
            {site.pastDueSince
              ? ` since ${new Date(site.pastDueSince).toLocaleDateString('en-GB')}.`
              : '.'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onOpenTab('settings')}
          className="bc-btn-outline !px-2.5 !py-1 !text-[11px]"
        >
          Open Settings <ArrowRight className="h-3 w-3" />
        </button>
      </div>
    );
  }

  return (
    <div className="bc-surface flex h-[calc(100dvh-16rem)] min-h-[480px] flex-col gap-3 rounded-2xl p-4 sm:p-5">
      {nextStepBanner}

      {order ? (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)]/60">
          <button
            type="button"
            onClick={() => setBriefOpen((v) => !v)}
            className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left text-[11px]"
          >
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-[var(--ink-muted)]">
              <span className="font-semibold text-[var(--ink)]">Brief</span>
              <span>· {order.customerName}</span>
              <span className="hidden truncate sm:inline">· {order.customerEmail}</span>
              <span className="font-mono-label">· {order.industry} · £{order.dueTodayGbp}</span>
              {order.selectedModules.length > 0 ? (
                <span className="hidden md:inline">· {order.selectedModules.length} module(s)</span>
              ) : null}
            </div>
            <ChevronDown
              className={`h-3.5 w-3.5 shrink-0 text-[var(--ink-subtle)] transition-transform ${
                briefOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {briefOpen ? (
            <div className="space-y-2 border-t border-[var(--border)] px-3 py-2.5 text-xs text-[var(--ink-muted)]">
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
                <span><strong className="text-[var(--ink)]">Email:</strong> {order.customerEmail}</span>
                {order.customerPhone ? (
                  <span><strong className="text-[var(--ink)]">Phone:</strong> {order.customerPhone}</span>
                ) : null}
                <span><strong className="text-[var(--ink)]">Plan:</strong> {order.planTier}</span>
                <span><strong className="text-[var(--ink)]">Preset:</strong> {order.presetId}</span>
                {order.domainPreference ? (
                  <span><strong className="text-[var(--ink)]">Domain:</strong> {order.domainPreference}</span>
                ) : null}
              </div>
              {order.businessSummary ? (
                <p className="text-[11px] leading-relaxed">{order.businessSummary}</p>
              ) : null}
              {order.customRequest ? (
                <p className="rounded-lg bg-[var(--surface)] px-2.5 py-1.5 text-[11px]">
                  <strong className="text-[var(--ink)]">Custom request:</strong> {order.customRequest}
                </p>
              ) : null}
              {order.selectedModules.length > 0 ? (
                <div className="flex flex-wrap gap-1">
                  {order.selectedModules.map((m) => (
                    <span
                      key={m}
                      className="rounded-full bg-[var(--surface)] px-2 py-0.5 font-mono-label text-[10px] text-[var(--ink-muted)]"
                    >
                      {m}
                    </span>
                  ))}
                </div>
              ) : null}
              {order.claimUrl ? (
                <div className="flex items-center gap-2 pt-1">
                  <input
                    readOnly
                    value={order.claimUrl}
                    className="bc-input flex-1 !py-1 font-mono-label !text-[10px]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(order.claimUrl!);
                      toast.success('Copied claim URL');
                    }}
                    className="bc-btn-outline shrink-0 !px-2 !py-1 !text-[10px]"
                  >
                    <Copy className="h-3 w-3" /> Copy claim link
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="flex min-h-0 flex-1 flex-col border-t border-[var(--border)] pt-2">
        <ChatThread
          key={`${site?.slug || 'nosite'}:${order?.id || 'noorder'}`}
          siteSlug={site?.slug}
          orderId={order?.id}
          viewer="admin"
          emptyHint={`No messages with ${businessLabel} yet. Send a quick update or question!`}
          className="flex-1"
          onActivity={onChatActivity}
        />
      </div>
    </div>
  );
}
