'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Copy, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { twoFactor } from '@/lib/auth-client';

export function TwoFactorSetupCard({
  alreadyEnabled,
  redirectAfterEnable
}: {
  alreadyEnabled: boolean;
  redirectAfterEnable?: string;
}) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(alreadyEnabled);
  const [password, setPassword] = useState('');
  const [totpUri, setTotpUri] = useState('');
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [verifyCode, setVerifyCode] = useState('');
  const [busy, setBusy] = useState(false);

  function extractSecret(uri: string): string {
    try {
      return new URL(uri).searchParams.get('secret') || '';
    } catch {
      return '';
    }
  }

  async function startSetup(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await twoFactor.enable({ password });
      if (res.error) {
        toast.error(res.error.message || 'Could not start 2FA setup');
        return;
      }
      const data = res.data;
      if (data && 'totpURI' in data) {
        setTotpUri(data.totpURI || '');
        setBackupCodes(Array.isArray(data.backupCodes) ? data.backupCodes : []);
      }
      toast.success('Add the secret to your authenticator app, then verify a 6-digit code.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '2FA setup failed');
    } finally {
      setBusy(false);
    }
  }

  async function confirmTotp(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await twoFactor.verifyTotp({ code: verifyCode.trim() });
      if (res.error) {
        toast.error(res.error.message || 'Incorrect 6-digit code');
        return;
      }
      setEnabled(true);
      toast.success('Two-factor authentication enabled');
      if (redirectAfterEnable) {
        router.push(redirectAfterEnable);
      }
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setBusy(false);
    }
  }

  if (enabled) {
    return (
      <div className="bc-surface rounded-xl p-6">
        <div className="flex items-center gap-2.5 text-[var(--success)]">
          <CheckCircle2 className="h-5 w-5" />
          <h3 className="text-sm font-semibold text-[var(--ink)]">Two-Factor Authentication Active</h3>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-[var(--ink-muted)]">
          Your bytecrushed account is protected with TOTP authenticator verification.
        </p>
      </div>
    );
  }

  const secret = extractSecret(totpUri);

  return (
    <div className="bc-surface rounded-xl p-6">
      <div className="flex items-center gap-2 text-xs text-[var(--accent)]">
        <ShieldCheck className="h-4 w-4" />
        <span className="font-mono-label uppercase tracking-[0.12em]">Account Security</span>
      </div>
      <h3 className="mt-2 text-base font-semibold text-[var(--ink)]">
        Enable Authenticator 2FA (TOTP)
      </h3>
      <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
        Use 1Password, Apple Passwords, Authy, or Google Authenticator to protect your account.
      </p>

      {!totpUri ? (
        <form onSubmit={startSetup} className="mt-5 space-y-3">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[var(--ink-muted)]">Confirm Your Password</span>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter current password"
              className="bc-input"
            />
          </label>
          <button type="submit" disabled={busy} className="bc-btn-accent w-full">
            {busy ? 'Generating Secret...' : 'Generate Authenticator Secret'}
          </button>
        </form>
      ) : (
        <div className="mt-5 space-y-4">
          <div className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] p-4">
            <p className="text-xs font-medium text-[var(--ink-muted)]">Manual Setup Key</p>
            <div className="mt-2 flex items-center justify-between gap-2">
              <code className="font-mono-label break-all text-xs text-[var(--accent)]">
                {secret || totpUri}
              </code>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(secret || totpUri);
                  toast.success('Copied setup key');
                }}
                className="bc-btn-outline !px-2.5 !py-1.5 !text-xs shrink-0"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy
              </button>
            </div>
          </div>

          {backupCodes.length > 0 ? (
            <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-4">
              <p className="text-xs font-medium text-[var(--ink-muted)]">
                Save these backup codes somewhere safe:
              </p>
              <div className="font-mono-label mt-2 grid grid-cols-2 gap-1.5 text-xs text-[var(--ink)]">
                {backupCodes.map((c) => (
                  <span key={c}>{c}</span>
                ))}
              </div>
            </div>
          ) : null}

          <form onSubmit={confirmTotp} className="space-y-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[var(--ink-muted)]">
                Enter the 6-digit code from your authenticator app
              </span>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                value={verifyCode}
                onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                className="bc-input text-center font-mono text-xl tracking-[0.3em]"
              />
            </label>
            <button
              type="submit"
              disabled={busy || verifyCode.length !== 6}
              className="bc-btn-primary w-full"
            >
              {busy ? 'Verifying...' : 'Confirm & Activate 2FA'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
