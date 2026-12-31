import fs from 'node:fs';
import path from 'node:path';
import { resolveDataDir } from '../data-dir.ts';

export type MailConfig = { resendApiKey: string; from: string; appUrl: string };

/** Provider config is deferrable: stored in data/config.json (0600), absent until the admin sets it up. */
export function loadMailConfig(dir: string = resolveDataDir()): MailConfig | null {
  try {
    const c = JSON.parse(fs.readFileSync(path.join(dir, 'config.json'), 'utf8'));
    return c.resendApiKey && c.from && c.appUrl ? c : null;
  } catch {
    return null;
  }
}

export async function sendEmail(
  cfg: MailConfig | null,
  msg: { to: string; subject: string; text: string },
  fetchImpl: typeof fetch = fetch
): Promise<{ sent: boolean; reason?: string }> {
  if (!cfg) return { sent: false, reason: 'email provider not configured' };
  const res = await fetchImpl('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${cfg.resendApiKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: cfg.from, to: [msg.to], subject: msg.subject, text: msg.text })
  });
  return res.ok ? { sent: true } : { sent: false, reason: `provider returned ${res.status}` };
}

export function inviteMessage(cfg: MailConfig, token: string, name: string) {
  return {
    subject: 'Your Melcombe account invitation',
    text: `Hello ${name},\n\nSet your password to join Melcombe:\n${cfg.appUrl}/accept?token=${token}\n\nThis link expires in 7 days and works once.`
  };
}

export function resetMessage(cfg: MailConfig, token: string) {
  return {
    subject: 'Reset your Melcombe password',
    text: `Reset your password:\n${cfg.appUrl}/accept?token=${token}\n\nThis link expires in 1 hour and works once. Ignore this email if you did not ask for it.`
  };
}
