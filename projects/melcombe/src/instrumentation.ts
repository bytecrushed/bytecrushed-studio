export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { inspectInstallation, issueSetupCode } = await import('./lib/data-dir');
  const state = inspectInstallation();
  if (state.status === 'uninitialized') {
    console.log(`[melcombe] First run: open /setup and enter setup code ${issueSetupCode()}`);
  } else if (state.status === 'invalid') {
    console.error(`[melcombe] data/ is invalid: ${state.reason}`);
  }
}
