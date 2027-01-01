import crypto from 'node:crypto';

export function verifyGithubSignature(secret, rawBody, header) {
  if (!secret || !header || !header.startsWith('sha256=')) return false;
  const expected = Buffer.from(crypto.createHmac('sha256', secret).update(rawBody).digest('hex'));
  const given = Buffer.from(header.slice(7));
  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
}

/**
 * Decides whether a commit may deploy.
 * project: { branch, paused, requiredChecks: string[], deployedSeq }
 * commit: { branch, sha, seq, buildOk, checks: { [name]: 'success'|'pending'|'failure'|'cancelled'|'skipped'|undefined } }
 * `seq` is a monotonically increasing push order used to stop stale builds overwriting newer ones.
 * Pausing only defers: when resumed, evaluate the latest eligible commit, not replayed ones.
 */
export function evaluateDeploy(project, commit, latestSeq = commit.seq) {
  if (commit.branch !== project.branch) return { deploy: false, reason: 'not the configured branch' };
  if (project.paused) return { deploy: false, reason: 'automatic deployment paused' };
  if (commit.seq < latestSeq) return { deploy: false, reason: 'superseded by a newer commit' };
  if (project.deployedSeq != null && commit.seq <= project.deployedSeq) return { deploy: false, reason: 'already deployed or older' };
  for (const name of project.requiredChecks ?? []) {
    const state = commit.checks?.[name];
    if (state === 'pending') return { deploy: false, wait: true, reason: `waiting for check ${name}` };
    if (state !== 'success') return { deploy: false, alert: true, reason: `required check ${name} is ${state ?? 'missing'}` };
  }
  if (!commit.buildOk) return { deploy: false, alert: true, reason: 'build failed' };
  return { deploy: true, sha: commit.sha };
}

/** In-memory delivery dedupe; persist ids in production. */
export function createDeliveryDeduper() {
  const seen = new Set();
  return (id) => (seen.has(id) ? false : (seen.add(id), true));
}
