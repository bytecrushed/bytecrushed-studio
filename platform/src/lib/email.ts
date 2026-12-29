import { Resend } from 'resend';

let resendClient: Resend | null = null;

function getResend(): Resend | null {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) return null;
  if (!resendClient) {
    resendClient = new Resend(key);
  }
  return resendClient;
}

export async function sendPlatformEmail({
  to,
  subject,
  html,
  text
}: {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
}) {
  const from = process.env.RESEND_FROM_EMAIL?.trim() || 'bytecrushed <noreply@bytecrushed.com>';
  const client = getResend();

  if (!client) {
    console.log(
      `\n[bytecrushed Email Fallback]\nTo: ${Array.isArray(to) ? to.join(', ') : to}\nSubject: ${subject}\n${text}\n`
    );
    return { sent: false, provider: 'console-fallback' as const };
  }

  const { data, error } = await client.emails.send({
    from,
    to: Array.isArray(to) ? to : [to],
    subject,
    html,
    text
  });

  if (error) {
    throw new Error(error.message || 'Failed to send email via Resend');
  }

  return { sent: true, provider: 'resend' as const, id: data?.id ?? null };
}
