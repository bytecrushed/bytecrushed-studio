import Link from 'next/link';
import { Wrench } from 'lucide-react';
import { BrandLockup } from '@/components/BrandMark';

export function MaintenanceScreen({
  message,
  contactEmail
}: {
  message?: string;
  contactEmail?: string;
}) {
  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center px-6 py-16">
      <div className="bc-surface w-full max-w-md rounded-2xl p-8 text-center">
        <div className="flex justify-center">
          <BrandLockup href={null} compact />
        </div>
        <div className="mx-auto mt-6 flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
          <Wrench className="h-5 w-5" />
        </div>
        <h1 className="font-display mt-4 text-3xl text-[var(--ink)]">Back shortly</h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
          {message || 'We are making a few quick improvements and will be back shortly.'}
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-xs">
          {contactEmail ? (
            <a href={`mailto:${contactEmail}`} className="bc-btn-outline !px-3.5 !py-2 !text-xs">
              {contactEmail}
            </a>
          ) : null}
          <Link href="/workspace" className="bc-btn-primary !px-3.5 !py-2 !text-xs">
            Client Workspace
          </Link>
        </div>
      </div>
    </div>
  );
}
