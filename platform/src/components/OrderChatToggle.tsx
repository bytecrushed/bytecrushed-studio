'use client';

import { useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { ChatThread } from '@/components/ChatThread';

/** Lets a customer chat with the studio about an order before their site is shared. */
export function OrderChatToggle({ orderId, siteSlug }: { orderId: string; siteSlug?: string | null }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="w-full">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="bc-btn-outline !px-3.5 !py-2 !text-xs"
      >
        <MessageCircle className="h-3.5 w-3.5" />
        {open ? 'Hide chat' : 'Message the team'}
      </button>
      {open ? (
        <div className="mt-3 flex h-[340px] flex-col rounded-xl bg-[var(--bg)] p-3">
          <ChatThread
            orderId={orderId}
            siteSlug={siteSlug}
            viewer="client"
            className="flex-1"
            emptyHint="Anything you'd like us to know about your site? Message us here."
          />
        </div>
      ) : null}
    </div>
  );
}
