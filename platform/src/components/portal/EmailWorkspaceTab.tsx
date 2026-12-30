'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  KeyRound,
  Mail,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2
} from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from './ConfirmDialog';

const PROVIDER_GUIDES: Record<string, { label: string; defaultHost: string; defaultPort: number; steps: string }> = {
  google_workspace: {
    label: 'Google Workspace',
    defaultHost: 'imap.gmail.com',
    defaultPort: 993,
    steps: 'Turn on 2-Step Verification in Google Account -> Security -> App passwords -> generate a 16-character password for "Mail".'
  },
  microsoft_365: {
    label: 'Microsoft 365',
    defaultHost: 'outlook.office365.com',
    defaultPort: 993,
    steps: 'Enable Authenticated IMAP in Microsoft 365 Admin Center, then generate an App Password in Security info (if MFA is enabled).'
  },
  custom: {
    label: 'cPanel / Other IMAP',
    defaultHost: '',
    defaultPort: 993,
    steps: 'Use your existing mail server IMAP hostname (usually mail.yourdomain.co.uk), port 993 (SSL/TLS), and full email address + password.'
  }
};

export function EmailWorkspaceTab({ slug, isOwner }: { slug: string; isOwner: boolean }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);

  // Create mailbox form
  const [localPart, setLocalPart] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [tier, setTier] = useState<'standard' | 'pro'>('standard');

  // Password reset modal-less inline state
  const [resetId, setResetId] = useState<string | null>(null);
  const [resetPassword, setResetPassword] = useState('');

  // Alias form
  const [aliasLocal, setAliasLocal] = useState('');
  const [aliasTargets, setAliasTargets] = useState('');
  const [isCatchAll, setIsCatchAll] = useState(false);

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; email: string } | null>(null);

  // Migration wizard
  const [sourceProvider, setSourceProvider] = useState<'google_workspace' | 'microsoft_365' | 'custom'>('google_workspace');
  const [sourceHost, setSourceHost] = useState('imap.gmail.com');
  const [sourcePort, setSourcePort] = useState(993);
  const [migMailboxId, setMigMailboxId] = useState('');
  const [migUsername, setMigUsername] = useState('');
  const [migPassword, setMigPassword] = useState('');
  const [enableDomainInput, setEnableDomainInput] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['portal-email', slug],
    queryFn: async () => {
      const res = await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/email`);
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Could not load business email');
      return out;
    }
  });

  async function callEmailApi(payload: Record<string, any>, successMsg?: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Email action failed');
      if (successMsg) toast.success(successMsg);
      await qc.invalidateQueries({ queryKey: ['portal-email', slug] });
      await qc.invalidateQueries({ queryKey: ['portal-billing', slug] });
      return out;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Action failed');
      return null;
    } finally {
      setBusy(false);
    }
  }

  function copyText(text: string, label: string) {
    navigator.clipboard.writeText(text).then(
      () => toast.success(`${label} copied`),
      () => toast.error('Could not copy to clipboard')
    );
  }

  if (isLoading) {
    return (
      <div className="bc-surface flex items-center justify-center rounded-xl p-10 text-xs text-[var(--ink-muted)]">
        <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
        Loading business email…
      </div>
    );
  }

  const emailDomain = data?.emailDomain;
  const siteDomain = data?.siteDomain;
  const clientConfig = data?.clientConfig || {};
  const mailboxesList: Array<any> = data?.mailboxes || [];
  const aliasesList: Array<any> = data?.aliases || [];
  const migrationsList: Array<any> = data?.migrations || [];
  const tiers = data?.tiers || {
    standard: { monthlyGbp: 4, quotaMb: 10240 },
    pro: { monthlyGbp: 8, quotaMb: 51200 }
  };
  const guide = PROVIDER_GUIDES[sourceProvider] || PROVIDER_GUIDES.custom;

  const stdCount = mailboxesList.filter((m) => m.tier !== 'pro').length;
  const proCount = mailboxesList.filter((m) => m.tier === 'pro').length;
  const monthlyTotal = stdCount * tiers.standard.monthlyGbp + proCount * tiers.pro.monthlyGbp;

  return (
    <div className="space-y-6">
      {/* Domain Status Header */}
      <div className="bc-surface rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-[var(--accent-text)]">
              <Mail className="h-4 w-4" />
              <span className="font-mono-label">Business Email Hosting</span>
              {data?.providerMode === 'simulated' ? (
                <span className="rounded bg-[var(--bg)] px-2 py-0.5 font-mono-label text-[10px] text-[var(--ink-subtle)]">
                  Simulated Mode
                </span>
              ) : null}
            </div>
            <h3 className="mt-1 text-lg font-semibold text-[var(--ink)]">
              {emailDomain ? `@${emailDomain.domain}` : siteDomain ? `@${siteDomain.domain}` : 'Connect a Domain First'}
            </h3>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              {emailDomain ? (
                <>
                  Status:{' '}
                  <span className="font-mono-label text-[var(--ink)]">{emailDomain.status}</span> ·{' '}
                  {mailboxesList.length} mailbox{mailboxesList.length === 1 ? '' : 'es'} (£{monthlyTotal}/mo)
                  {emailDomain.mxCutoverAt ? (
                    <> · MX switched live {new Date(emailDomain.mxCutoverAt).toLocaleDateString('en-GB')}</>
                  ) : null}
                </>
              ) : (
                'Managed IMAP/SMTP mailboxes, branded webmail, and zero-downtime IMAP migration on your domain.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {emailDomain ? (
              <a
                href={clientConfig.webmailUrl || 'https://webmail.bytecrushed.com'}
                target="_blank"
                rel="noopener noreferrer"
                className="bc-btn-primary !text-xs"
              >
                Open Webmail
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ) : null}
          </div>
        </div>

        {!emailDomain ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await callEmailApi(
                { action: 'enable-domain', domain: enableDomainInput || siteDomain?.domain || '' },
                'Business Email enabled and DNS records staged'
              );
            }}
            className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-4"
          >
            <input
              type="text"
              required
              value={enableDomainInput || siteDomain?.domain || ''}
              onChange={(e) => setEnableDomainInput(e.target.value)}
              placeholder="yourdomain.co.uk"
              className="bc-input flex-1 !py-1.5 !text-xs"
            />
            <button type="submit" disabled={busy} className="bc-btn-accent !text-xs">
              <ShieldCheck className="h-3.5 w-3.5" />
              Enable Business Email
            </button>
          </form>
        ) : emailDomain.status === 'external_override' ? (
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              This domain is currently set to keep an external MX provider by your studio admin. Contact support to switch over to bytecrushed Business Email.
            </p>
          </div>
        ) : emailDomain.status === 'grace_buyout' ? (
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              Post-buyout email migration grace period ends{' '}
              <strong>{emailDomain.emailGraceEndsAt ? new Date(emailDomain.emailGraceEndsAt).toLocaleDateString('en-GB') : 'in 30 days'}</strong>.
            </p>
          </div>
        ) : (
          <div className="grid gap-2 border-t border-[var(--border)] pt-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg bg-[var(--bg)] p-3">
              <div className="font-mono-label text-[10px] text-[var(--ink-subtle)]">IMAP Server (SSL)</div>
              <button
                type="button"
                onClick={() => copyText(`${clientConfig.imapHost}:${clientConfig.imapPort}`, 'IMAP host')}
                className="mt-1 flex items-center gap-1.5 font-mono text-[11px] text-[var(--ink)] hover:text-[var(--accent-text)] cursor-pointer"
              >
                {clientConfig.imapHost}:{clientConfig.imapPort}
                <Copy className="h-3 w-3 opacity-60" />
              </button>
            </div>
            <div className="rounded-lg bg-[var(--bg)] p-3">
              <div className="font-mono-label text-[10px] text-[var(--ink-subtle)]">SMTP Server (SSL)</div>
              <button
                type="button"
                onClick={() => copyText(`${clientConfig.smtpHost}:${clientConfig.smtpPort}`, 'SMTP host')}
                className="mt-1 flex items-center gap-1.5 font-mono text-[11px] text-[var(--ink)] hover:text-[var(--accent-text)] cursor-pointer"
              >
                {clientConfig.smtpHost}:{clientConfig.smtpPort}
                <Copy className="h-3 w-3 opacity-60" />
              </button>
            </div>
            <div className="rounded-lg bg-[var(--bg)] p-3">
              <div className="font-mono-label text-[10px] text-[var(--ink-subtle)]">Detected Previous Provider</div>
              <div className="mt-1 text-[11px] font-medium text-[var(--ink)] capitalize">
                {String(emailDomain.detectedProvider || 'none').replace('_', ' ')}
              </div>
            </div>
            <div className="rounded-lg bg-[var(--bg)] p-3">
              <div className="font-mono-label text-[10px] text-[var(--ink-subtle)]">Active Email Seats</div>
              <div className="mt-1 text-[11px] font-medium text-[var(--ink)]">
                {stdCount} Standard · {proCount} Pro
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Mailboxes Section */}
      {emailDomain ? (
        <div className="bc-surface rounded-xl p-6 space-y-5">
          <div>
            <h4 className="text-sm font-semibold text-[var(--ink)]">Mailboxes</h4>
            <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
              Add team mailboxes anytime — seats sync automatically to your monthly billing with proration.
            </p>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const out = await callEmailApi(
                { action: 'create-mailbox', localPart, displayName, password, tier },
                `Mailbox ${localPart}@${emailDomain.domain} created`
              );
              if (out) {
                setLocalPart('');
                setDisplayName('');
                setPassword('');
              }
            }}
            className="grid gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 sm:grid-cols-12"
          >
            <div className="sm:col-span-3">
              <label className="font-mono-label text-[10px] text-[var(--ink-subtle)]">Address</label>
              <div className="mt-1 flex items-center">
                <input
                  type="text"
                  required
                  value={localPart}
                  onChange={(e) => setLocalPart(e.target.value)}
                  placeholder="hello"
                  className="bc-input !rounded-r-none !py-1.5 !text-xs"
                />
                <span className="rounded-r-lg border border-l-0 border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-[11px] text-[var(--ink-muted)]">
                  @{emailDomain.domain.length > 14 ? `${emailDomain.domain.slice(0, 12)}…` : emailDomain.domain}
                </span>
              </div>
            </div>
            <div className="sm:col-span-3">
              <label className="font-mono-label text-[10px] text-[var(--ink-subtle)]">Display Name</label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Alex Smith"
                className="bc-input mt-1 !py-1.5 !text-xs"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="font-mono-label text-[10px] text-[var(--ink-subtle)]">Password</label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 8 chars"
                className="bc-input mt-1 !py-1.5 !text-xs"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="font-mono-label text-[10px] text-[var(--ink-subtle)]">Storage Tier</label>
              <select
                value={tier}
                onChange={(e) => setTier(e.target.value === 'pro' ? 'pro' : 'standard')}
                className="bc-input mt-1 !py-1.5 !text-xs"
              >
                <option value="standard">Standard 10GB (£{tiers.standard.monthlyGbp}/mo)</option>
                <option value="pro">Pro 50GB (£{tiers.pro.monthlyGbp}/mo)</option>
              </select>
            </div>
            <div className="flex items-end sm:col-span-2">
              <button type="submit" disabled={busy} className="bc-btn-primary w-full !py-1.5 !text-xs">
                <Plus className="h-3.5 w-3.5" />
                Add Mailbox
              </button>
            </div>
          </form>

          {mailboxesList.length === 0 ? (
            <p className="py-4 text-center text-xs text-[var(--ink-subtle)]">
              No mailboxes yet. Create your first address above.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)]">
              {mailboxesList.map((mb) => (
                <div key={mb.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-xs">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[var(--ink)]">{mb.email}</span>
                      <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 font-mono-label text-[10px] text-[var(--accent-text)]">
                        {mb.tier === 'pro' ? 'Pro 50GB' : 'Standard 10GB'}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono-label text-[10px] ${
                          mb.status === 'active'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {mb.status}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[var(--ink-muted)]">
                      {mb.displayName || mb.localPart} · £{mb.tier === 'pro' ? tiers.pro.monthlyGbp : tiers.standard.monthlyGbp}/mo
                      {mb.graceDeletesAt ? ` · Deletes ${new Date(mb.graceDeletesAt).toLocaleDateString('en-GB')}` : ''}
                    </p>
                    {resetId === mb.id ? (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const out = await callEmailApi(
                            { action: 'reset-password', mailboxId: mb.id, password: resetPassword },
                            `Password updated for ${mb.email}`
                          );
                          if (out) {
                            setResetId(null);
                            setResetPassword('');
                          }
                        }}
                        className="mt-2 flex items-center gap-2"
                      >
                        <input
                          type="password"
                          required
                          minLength={8}
                          value={resetPassword}
                          onChange={(e) => setResetPassword(e.target.value)}
                          placeholder="New password (min 8 chars)"
                          className="bc-input !py-1 !text-xs"
                        />
                        <button type="submit" disabled={busy} className="bc-btn-accent !px-2.5 !py-1 !text-[11px]">
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setResetId(null);
                            setResetPassword('');
                          }}
                          className="bc-btn-outline !px-2.5 !py-1 !text-[11px]"
                        >
                          Cancel
                        </button>
                      </form>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <a
                      href={`/api/portal/sites/${encodeURIComponent(slug)}/email/mobileconfig?mailboxId=${encodeURIComponent(mb.id)}`}
                      className="bc-btn-outline !px-2.5 !py-1 !text-[11px]"
                      title="Download Apple Mail / iOS configuration profile"
                    >
                      <Download className="h-3 w-3" />
                      Apple Setup
                    </a>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        callEmailApi(
                          {
                            action: 'update-mailbox',
                            mailboxId: mb.id,
                            tier: mb.tier === 'pro' ? 'standard' : 'pro'
                          },
                          `Updated ${mb.email} to ${mb.tier === 'pro' ? 'Standard 10GB' : 'Pro 50GB'}`
                        )
                      }
                      className="bc-btn-outline !px-2.5 !py-1 !text-[11px]"
                    >
                      {mb.tier === 'pro' ? 'Downgrade' : 'Upgrade Pro'}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setResetId(resetId === mb.id ? null : mb.id)}
                      className="bc-btn-outline !px-2.5 !py-1 !text-[11px]"
                    >
                      <KeyRound className="h-3 w-3" />
                      Password
                    </button>
                    {mb.status === 'active' ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          callEmailApi({ action: 'suspend-mailbox', mailboxId: mb.id, allowInbound: true }, `${mb.email} suspended (inbound kept)`)
                        }
                        className="bc-btn-outline !px-2.5 !py-1 !text-[11px]"
                      >
                        <PauseCircle className="h-3 w-3" />
                        Suspend
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          callEmailApi({ action: 'restore-mailbox', mailboxId: mb.id }, `${mb.email} restored`)
                        }
                        className="bc-btn-outline !px-2.5 !py-1 !text-[11px]"
                      >
                        <PlayCircle className="h-3 w-3" />
                        Restore
                      </button>
                    )}
                    {isOwner ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setDeleteTarget({ id: mb.id, email: mb.email })}
                        className="bc-btn-outline !px-2.5 !py-1 !text-[11px] text-[var(--danger)]"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {/* Aliases & Forwarders */}
      {emailDomain ? (
        <div className="bc-surface rounded-xl p-6 space-y-4">
          <div>
            <h4 className="text-sm font-semibold text-[var(--ink)]">Aliases &amp; Forwarders</h4>
            <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
              Create free forwarding addresses (e.g. sales@ -&gt; info@) or a catch-all address.
            </p>
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const out = await callEmailApi(
                {
                  action: 'create-alias',
                  sourceLocalPart: isCatchAll ? '*' : aliasLocal,
                  targets: aliasTargets.split(',').map((t) => t.trim()).filter(Boolean),
                  isCatchAll
                },
                'Alias saved'
              );
              if (out) {
                setAliasLocal('');
                setAliasTargets('');
                setIsCatchAll(false);
              }
            }}
            className="grid gap-3 sm:grid-cols-12"
          >
            <div className="sm:col-span-3">
              <input
                type="text"
                disabled={isCatchAll}
                required={!isCatchAll}
                value={isCatchAll ? '*' : aliasLocal}
                onChange={(e) => setAliasLocal(e.target.value)}
                placeholder="sales"
                className="bc-input !py-1.5 !text-xs"
              />
            </div>
            <div className="sm:col-span-5">
              <input
                type="text"
                required
                value={aliasTargets}
                onChange={(e) => setAliasTargets(e.target.value)}
                placeholder="Forward to (comma-separated emails)"
                className="bc-input !py-1.5 !text-xs"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-[var(--ink-muted)] sm:col-span-2">
              <input type="checkbox" checked={isCatchAll} onChange={(e) => setIsCatchAll(e.target.checked)} />
              Catch-all
            </label>
            <div className="sm:col-span-2">
              <button type="submit" disabled={busy} className="bc-btn-outline w-full !py-1.5 !text-xs">
                Save Alias
              </button>
            </div>
          </form>

          {aliasesList.length > 0 ? (
            <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)]">
              {aliasesList.map((a) => (
                <div key={a.id} className="flex items-center justify-between gap-2 p-3 text-xs">
                  <div>
                    <span className="font-semibold text-[var(--ink)]">{a.sourceEmail}</span>
                    {a.isCatchAll ? (
                      <span className="ml-2 rounded bg-[var(--accent-soft)] px-1.5 py-0.5 font-mono-label text-[10px] text-[var(--accent-text)]">
                        catch-all
                      </span>
                    ) : null}
                    <span className="ml-2 text-[var(--ink-muted)]">→ {a.targets.join(', ')}</span>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => callEmailApi({ action: 'delete-alias', aliasId: a.id }, `Deleted ${a.sourceEmail}`)}
                    className="bc-btn-outline !px-2 !py-1 !text-[11px] text-[var(--danger)]"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Guided Automated IMAP Migration Wizard */}
      {emailDomain && mailboxesList.length > 0 ? (
        <div className="bc-surface rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-xs text-[var(--accent-text)]">
            <ArrowRightLeft className="h-4 w-4" />
            <span className="font-mono-label">Automated IMAP Migration &amp; Cutover</span>
          </div>
          <p className="text-xs text-[var(--ink-muted)]">
            Credentials are encrypted with AES-256-GCM only while syncing and permanently deleted as soon as the sync completes or fails.
            MX records flip automatically only when pre-sync completes with zero errors.
          </p>

          <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3 text-xs text-[var(--ink-muted)]">
            <strong className="text-[var(--ink)]">{guide.label} Setup:</strong> {guide.steps}
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const targetId = migMailboxId || mailboxesList[0]?.id;
              const out = await callEmailApi(
                {
                  action: 'start-migration',
                  sourceProvider,
                  sourceHost,
                  sourcePort,
                  accounts: [
                    {
                      mailboxId: targetId,
                      sourceUsername: migUsername,
                      sourcePassword: migPassword
                    }
                  ]
                },
                undefined
              );
              if (out) {
                setMigPassword('');
                if (out.autoCutover) {
                  toast.success('Migration succeeded! MX switched live and +2h/+24h delta syncs queued.');
                } else if (out.heldForAdmin) {
                  toast.error('Pre-sync completed with errors. MX was held safely for admin review.');
                }
              }
            }}
            className="grid gap-3 sm:grid-cols-12"
          >
            <div className="sm:col-span-3">
              <label className="font-mono-label text-[10px] text-[var(--ink-subtle)]">Previous Provider</label>
              <select
                value={sourceProvider}
                onChange={(e) => {
                  const next = e.target.value as 'google_workspace' | 'microsoft_365' | 'custom';
                  setSourceProvider(next);
                  const g = PROVIDER_GUIDES[next];
                  if (g.defaultHost) setSourceHost(g.defaultHost);
                  setSourcePort(g.defaultPort);
                }}
                className="bc-input mt-1 !py-1.5 !text-xs"
              >
                <option value="google_workspace">Google Workspace</option>
                <option value="microsoft_365">Microsoft 365</option>
                <option value="custom">cPanel / Other IMAP</option>
              </select>
            </div>
            <div className="sm:col-span-4">
              <label className="font-mono-label text-[10px] text-[var(--ink-subtle)]">IMAP Host</label>
              <input
                type="text"
                required
                value={sourceHost}
                onChange={(e) => setSourceHost(e.target.value)}
                placeholder="imap.gmail.com"
                className="bc-input mt-1 !py-1.5 !text-xs"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="font-mono-label text-[10px] text-[var(--ink-subtle)]">Port</label>
              <input
                type="number"
                required
                value={sourcePort}
                onChange={(e) => setSourcePort(Number(e.target.value) || 993)}
                className="bc-input mt-1 !py-1.5 !text-xs"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="font-mono-label text-[10px] text-[var(--ink-subtle)]">Target Mailbox</label>
              <select
                value={migMailboxId || mailboxesList[0]?.id || ''}
                onChange={(e) => setMigMailboxId(e.target.value)}
                className="bc-input mt-1 !py-1.5 !text-xs"
              >
                {mailboxesList.map((m) => (
                  <option key={m.id} value={m.id}>{m.email}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-5">
              <label className="font-mono-label text-[10px] text-[var(--ink-subtle)]">Source Email / Username</label>
              <input
                type="text"
                required
                value={migUsername}
                onChange={(e) => setMigUsername(e.target.value)}
                placeholder={`you@${emailDomain.domain}`}
                className="bc-input mt-1 !py-1.5 !text-xs"
              />
            </div>
            <div className="sm:col-span-4">
              <label className="font-mono-label text-[10px] text-[var(--ink-subtle)]">App Password / Password</label>
              <input
                type="password"
                required
                value={migPassword}
                onChange={(e) => setMigPassword(e.target.value)}
                placeholder="Wiped immediately after sync"
                className="bc-input mt-1 !py-1.5 !text-xs"
              />
            </div>
            <div className="flex items-end sm:col-span-3">
              <button type="submit" disabled={busy} className="bc-btn-primary w-full !py-1.5 !text-xs">
                Start Sync &amp; Switch
              </button>
            </div>
          </form>

          {migrationsList.length > 0 ? (
            <div className="space-y-2 border-t border-[var(--border)] pt-4">
              <div className="font-mono-label text-[10px] text-[var(--ink-subtle)]">Migration &amp; Delta Sync History</div>
              {migrationsList.slice(0, 8).map((mig) => (
                <div
                  key={mig.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2">
                    {mig.status === 'completed' ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                    ) : mig.status === 'failed' ? (
                      <AlertTriangle className="h-3.5 w-3.5 text-red-500" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                    )}
                    <span className="font-mono-label text-[10px] uppercase">{mig.phase}</span>
                    <span className="text-[var(--ink)]">{mig.sourceUsername}</span>
                    <span className="text-[var(--ink-muted)]">({mig.status})</span>
                  </div>
                  <div className="text-[11px] text-[var(--ink-muted)]">
                    {mig.migratedCount} migrated · {mig.errorCount} errors
                    {mig.errors?.length ? ` — ${mig.errors[0]}` : ''}
                    {mig.status === 'queued' && mig.scheduledFor
                      ? ` · Scheduled ${new Date(mig.scheduledFor).toLocaleString('en-GB')}`
                      : ''}
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete mailbox?"
        description={
          deleteTarget
            ? `Permanently delete ${deleteTarget.email} and reduce your billed seat count?`
            : ''
        }
        confirmLabel="Delete Mailbox"
        destructive
        onConfirm={async () => {
          if (!deleteTarget) return;
          const target = deleteTarget;
          setDeleteTarget(null);
          await callEmailApi({ action: 'delete-mailbox', mailboxId: target.id }, `Deleted ${target.email}`);
        }}
      />
    </div>
  );
}
