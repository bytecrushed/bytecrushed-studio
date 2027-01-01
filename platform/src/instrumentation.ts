export async function register() {
  if (
    process.env.NEXT_RUNTIME === 'nodejs' &&
    process.env.NEXT_PHASE !== 'phase-production-build'
  ) {
    const { maybeAutoStartCloudflared } = await import('@/lib/cloudflared-daemon');
    void maybeAutoStartCloudflared().catch(() => {});
    const { resumeDesiredApps } = await import('@/lib/custom-apps');
    void resumeDesiredApps().catch(() => {});
  }
}
