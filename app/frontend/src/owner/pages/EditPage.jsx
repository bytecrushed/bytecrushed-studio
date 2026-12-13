import React from 'react';
import { Button } from '@/components/ui/button';
import { PageHeader } from '../components/ui.jsx';
import { getSitePrefix } from '../lib/api.js';

export function EditPage() {
  const prefix = getSitePrefix();
  const src = `${prefix}/manage/edit?embed=1`;
  return (
    <div className="space-y-4">
      <PageHeader
        title="Edit Website"
        description="Click page text to edit it, click images to replace them, and use Site Text & Images for global names, logo, contact details, and social links."
      />
      <div className="overflow-hidden rounded-lg border bg-card">
        <iframe
          title="Website visual editor"
          src={src}
          className="h-[calc(100dvh-13rem)] min-h-[620px] w-full border-0"
        />
      </div>
    </div>
  );
}
