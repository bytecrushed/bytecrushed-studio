'use client';

import { useState } from 'react';
import { ChevronDown, X } from 'lucide-react';

export interface SecretStatus {
  configured: boolean;
  source: 'db' | 'env' | 'unset';
  updatedAt: string | null;
}

export interface CloudflaredStatus {
  installed: boolean;
  version: string | null;
  binary: string;
  binarySource?: 'managed' | 'system' | 'custom' | 'missing';
  detectedPort?: number;
  hasToken: boolean;
  state: 'stopped' | 'running' | 'errored';
  pid: number | null;
  startedAt: number | null;
  lastError: string | null;
  logs: string[];
}

export interface SettingsSnapshot {
  values: Record<string, string>;
  secrets: Record<string, SecretStatus>;
  meta: {
    stripeMode: 'live' | 'test' | 'unset';
    hasMasterKey: boolean;
    hasAuthSecret: boolean;
    nodeEnv: string;
    detectedPort?: number;
    vapidConfigured?: boolean;
  };
}

export interface SettingsApiResponse extends SettingsSnapshot {
  cloudflared: CloudflaredStatus;
  webhooks: {
    platformBilling: string;
    stripeConnect: string;
  };
}

export function Field({
  label,
  hint,
  children,
  className = ''
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={`block space-y-1 ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-[var(--ink-muted)]">{label}</span>
        {hint ? <span className="font-mono-label text-[10px] text-[var(--ink-subtle)]">{hint}</span> : null}
      </div>
      {children}
    </label>
  );
}

export function SecretField({
  label,
  settingKey,
  value,
  status,
  markedClear,
  placeholder = 'Enter to set or replace...',
  onChange,
  onToggleClear
}: {
  label: string;
  settingKey: string;
  value: string;
  status?: SecretStatus;
  markedClear?: boolean;
  placeholder?: string;
  onChange: (next: string) => void;
  onToggleClear: (key: string) => void;
}) {
  const source = markedClear ? 'unset' : status?.source || 'unset';
  const badgeClass =
    source === 'db'
      ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
      : source === 'env'
        ? 'bg-[var(--bg)] text-[var(--success)]'
        : 'bg-[var(--bg)] text-[var(--ink-subtle)]';
  const badgeLabel = source === 'db' ? 'DB' : source === 'env' ? '.env' : 'Unset';

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-[var(--ink-muted)]">{label}</span>
        <span className={`font-mono-label rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${badgeClass}`}>
          {badgeLabel}
        </span>
      </div>
      <div className="flex items-center gap-1.5">
        <input
          type="password"
          autoComplete="new-password"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={
            markedClear
              ? 'Will clear on save'
              : status?.configured
                ? '•••••••• (unchanged)'
                : placeholder
          }
          className="bc-input flex-1 !py-1.5 !text-xs"
        />
        {status?.source === 'db' ? (
          <button
            type="button"
            onClick={() => onToggleClear(settingKey)}
            title={markedClear ? 'Undo clear' : 'Clear DB override'}
            className={`bc-btn-outline shrink-0 !p-1.5 ${
              markedClear ? 'border-[var(--danger)] text-[var(--danger)]' : ''
            }`}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function ToggleRow({
  label,
  checked,
  onChange
}: {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl bg-[var(--bg)] px-3 py-2">
      <span className="text-xs font-medium text-[var(--ink)]">{label}</span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 rounded accent-[var(--accent)]"
      />
    </label>
  );
}

export function AdvancedDisclosure({
  title = 'Advanced',
  summary,
  defaultOpen = false,
  children
}: {
  title?: string;
  summary?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)]/50">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left text-[11px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]"
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className="shrink-0">{title}</span>
          {summary ? (
            <span className="truncate font-mono-label text-[10px] text-[var(--ink-subtle)]">
              {summary}
            </span>
          ) : null}
        </div>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[var(--ink-subtle)] transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>
      {open ? (
        <div className="space-y-3 border-t border-[var(--border)] px-3 py-3">{children}</div>
      ) : null}
    </div>
  );
}
