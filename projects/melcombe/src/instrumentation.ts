export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { inspectInstallation, issueSetupCode } = await import('./lib/data-dir');
  const state = inspectInstallation();
  if (state.status === 'uninitialized') {
    console.log(`[melcombe] First run: open /setup and enter setup code ${issueSetupCode()}`);
  } else if (state.status === 'invalid') {
    console.error(`[melcombe] data/ is invalid: ${state.reason}`);
  }

  // Single in-process worker: durable push outbox + recurring shifts. Both are idempotent, so restarts are safe.
  const g = globalThis as unknown as { __melWorker?: boolean };
  if (g.__melWorker) return;
  g.__melWorker = true;
  const tick = async () => {
    try {
      if (inspectInstallation().status !== 'ready') return;
      const { getDb } = await import('./lib/server');
      const { processOutbox } = await import('./lib/notifications/outbox');
      const { createWebPushSender } = await import('./lib/notifications/webpush');
      const { loadOrCreateVapid } = await import('./lib/notifications/vapid-store');
      const send = createWebPushSender(loadOrCreateVapid(), process.env.MELCOMBE_VAPID_SUBJECT || 'mailto:admin@localhost');
      await processOutbox(getDb(), send);
    } catch (e) {
      console.error('[melcombe] worker tick failed', e);
    }
  };
  const recurring = async () => {
    try {
      if (inspectInstallation().status !== 'ready') return;
      const { getDb } = await import('./lib/server');
      const { generateRecurringShifts } = await import('./lib/shifts/recurrence');
      generateRecurringShifts(getDb());
    } catch (e) {
      console.error('[melcombe] recurring shifts failed', e);
    }
  };
  setInterval(tick, 15_000).unref();
  setInterval(recurring, 6 * 3600_000).unref();
  void recurring();
}
