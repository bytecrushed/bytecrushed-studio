/**
 * Pure reconciler: compares persisted desired state with observed systemd state and
 * returns actions. The caller applies them; one unit per slug guarantees a single
 * writer for each project's SQLite data.
 *
 * desired: [{ slug, run: boolean }]
 * observed: { [slug]: { active: 'active'|'inactive'|'failed'|'activating', failures: number, healthy: boolean } }
 */
export function reconcile(desired, observed, { maxFailures = 5 } = {}) {
  const actions = [];
  const known = new Set();
  for (const { slug, run } of desired) {
    known.add(slug);
    const o = observed[slug];
    if (!run) {
      if (o && (o.active === 'active' || o.active === 'activating')) actions.push({ type: 'stop', slug });
      continue;
    }
    if (!o || o.active === 'inactive') {
      actions.push({ type: 'start', slug });
    } else if (o.active === 'failed') {
      actions.push(o.failures >= maxFailures
        ? { type: 'alert', slug, reason: `failed ${o.failures} times; restarts exhausted` }
        : { type: 'start', slug });
    } else if (o.active === 'active' && o.healthy === false) {
      actions.push({ type: 'alert', slug, reason: 'running but health check failing' });
    }
  }
  for (const slug of Object.keys(observed)) {
    if (!known.has(slug) && ['active', 'activating'].includes(observed[slug].active)) {
      actions.push({ type: 'alert', slug, reason: 'running project has no desired-state record' });
    }
  }
  return actions;
}
