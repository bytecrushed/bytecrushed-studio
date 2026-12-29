import crypto from 'node:crypto';
import Link from 'next/link';
import { eq } from 'drizzle-orm';
import { claimTokens, getDb, sites } from '@/db';
import { getServerAuthContext } from '@/lib/guards';
import { ClaimClient } from '@/components/ClaimClient';

export default async function ClaimPage({
  params
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const { user } = await getServerAuthContext();
  const db = getDb();
  const tokenHash = crypto.createHash('sha256').update(token.trim()).digest('hex');

  const row = db
    .select({ claim: claimTokens, site: sites })
    .from(claimTokens)
    .innerJoin(sites, eq(claimTokens.siteId, sites.id))
    .where(eq(claimTokens.tokenHash, tokenHash))
    .get();

  const invalidReason = !row
    ? 'This claim link is invalid or could not be found.'
    : row.claim.claimedAt
      ? 'This claim link has already been used.'
      : row.claim.expiresAt.getTime() < Date.now()
        ? 'This claim link has expired. Ask bytecrushed for a fresh link.'
        : null;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-5 py-14">
      <Link href="/" className="mb-8 flex items-center gap-2.5 text-sm font-semibold tracking-tight">
        <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[var(--accent)]" aria-hidden="true" />
        <span>bytecrushed studios</span>
      </Link>

      {invalidReason || !row ? (
        <div className="bc-surface w-full max-w-md rounded-xl p-8 text-center">
          <h1 className="font-display text-3xl text-[var(--ink)]">Claim link unavailable</h1>
          <p className="mt-2 text-sm text-[var(--ink-muted)]">{invalidReason}</p>
          <div className="mt-6 flex justify-center gap-3">
            <Link href="/portal" className="bc-btn-primary">
              Go to Portal
            </Link>
            <Link href="/" className="bc-btn-outline">
              Home
            </Link>
          </div>
        </div>
      ) : (
        <ClaimClient
          token={token}
          signedInEmail={user?.email ?? null}
          claim={{
            invitedEmail: row.claim.invitedEmail,
            role: row.claim.role,
            planTier: row.claim.planTier,
            site: {
              id: row.site.id,
              slug: row.site.slug,
              name: row.site.name,
              industry: row.site.industry,
              status: row.site.status
            }
          }}
        />
      )}
    </div>
  );
}
