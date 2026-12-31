import { inspectInstallation } from '@/lib/data-dir';

export const dynamic = 'force-dynamic';

export default function Home() {
  const state = inspectInstallation();
  return (
    <main>
      <h1>Melcombe Portal</h1>
      <p>
        {state.status === 'uninitialized' && 'Setup required. Use the setup code shown in the server console.'}
        {state.status === 'ready' && 'Installation ready.'}
        {state.status === 'invalid' && `Data directory problem: ${state.reason}`}
      </p>
    </main>
  );
}
