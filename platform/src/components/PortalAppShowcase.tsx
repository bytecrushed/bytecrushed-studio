'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  Calendar,
  Check,
  Edit3,
  MessageSquare,
  ShoppingBag,
  Smartphone,
  Sparkles
} from 'lucide-react';
import { BrandIcon } from '@/components/BrandMark';
import { BC_EASE, BC_SPRING } from '@/components/motion/MotionPrimitives';

type ShowcaseTab = 'edit' | 'orders' | 'bookings' | 'messages';

const TABS: Array<{
  id: ShowcaseTab;
  label: string;
  icon: typeof Edit3;
  headline: string;
  description: string;
  notificationTitle: string;
  notificationBody: string;
  notificationTime: string;
}> = [
  {
    id: 'edit',
    label: 'Edit text & photos',
    icon: Edit3,
    headline: 'Update your website in seconds — no developer needed',
    description:
      'Changed your opening hours, added a new photo, or running a weekend offer? Type it into bytecrushed workspace and tap Publish. Your live site updates immediately.',
    notificationTitle: 'Homepage published',
    notificationBody: 'Your updated weekend opening hours are now live.',
    notificationTime: 'Just now'
  },
  {
    id: 'orders',
    label: 'Track shop orders',
    icon: ShoppingBag,
    headline: 'See every order the moment a customer buys',
    description:
      'Get instant order alerts on your phone, mark parcels as dispatched, and keep 100% of your sales with zero platform commission fees.',
    notificationTitle: 'New order · £46.50',
    notificationBody: 'Claire H. ordered Clifton House Blend + Ceramic Cup',
    notificationTime: '2m ago'
  },
  {
    id: 'bookings',
    label: 'Approve bookings',
    icon: Calendar,
    headline: 'Fill your diary without back-and-forth texts',
    description:
      'Customers pick a service and preferred time on your site. Review, confirm, or reschedule appointments with one tap from your phone.',
    notificationTitle: 'Booking request · Thu 11:00',
    notificationBody: 'David P. requested Lived-In Colour & Cut (£165)',
    notificationTime: '8m ago'
  },
  {
    id: 'messages',
    label: 'Customer enquiries',
    icon: MessageSquare,
    headline: 'Every website enquiry kept tidy in one place',
    description:
      'Never lose a lead in a messy inbox. See every quote request and message neatly organised in bytecrushed workspace and reply straight away.',
    notificationTitle: 'New quote enquiry',
    notificationBody: 'Sarah B. asked about bespoke oak alcove shelving.',
    notificationTime: '14m ago'
  }
];

function AppleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5 shrink-0">
      <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.33c.67-.81 1.12-1.94 1-3.08-.96.04-2.13.64-2.82 1.45-.61.7-.115 1.85-1 2.96 1.07.08 2.16-.52 2.82-1.33z" />
    </svg>
  );
}

function PlayStoreMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5 shrink-0">
      <path d="M3.609 1.814L13.792 12 3.61 22.186a.996.996 0 01-.61-.92V2.734a1 1 0 01.609-.92zm10.89 10.893l2.302 2.302-10.937 6.333 8.635-8.635zm3.199-3.198l2.807 1.626a1 1 0 010 1.73l-2.808 1.626L15.206 12l2.492-2.491zM5.864 2.658L16.8 8.99l-2.302 2.302-8.634-8.634z" />
    </svg>
  );
}

export function PortalAppShowcase() {
  const [activeTab, setActiveTab] = useState<ShowcaseTab>('edit');
  const current = TABS.find((t) => t.id === activeTab) || TABS[0];

  return (
    <div className="space-y-8">
      {/* Interactive Feature Tabs with Sliding Blue Pill */}
      <div className="flex flex-wrap gap-2">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`relative inline-flex cursor-pointer items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold transition-colors sm:text-sm ${
                active
                  ? 'text-white'
                  : 'bg-[var(--surface)] text-[var(--ink-muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-text)]'
              }`}
            >
              {active ? (
                <motion.span
                  layoutId="bc-showcase-tab-pill"
                  transition={BC_SPRING}
                  className="absolute inset-0 rounded-full bg-[var(--accent)] shadow-md"
                />
              ) : null}
              <Icon className="relative z-10 h-4 w-4" />
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Desktop bytecrushed workspace + Mobile App Split Stage */}
      <div className="grid items-center gap-8 lg:grid-cols-12">
        {/* Desktop bytecrushed workspace Mockup */}
        <div className="bc-surface overflow-hidden rounded-3xl lg:col-span-8">
          {/* Browser Chrome */}
          <div className="flex items-center justify-between bg-[var(--surface-elevated)] px-6 py-3.5">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[var(--ink-subtle)]/30" />
              <span className="h-2.5 w-2.5 rounded-full bg-[var(--ink-subtle)]/30" />
              <span className="h-2.5 w-2.5 rounded-full bg-[var(--ink-subtle)]/30" />
            </div>
            <div className="flex items-center gap-2 rounded-full bg-[var(--surface)] px-3.5 py-1 text-[11px] font-medium text-[var(--ink-muted)]">
              <BrandIcon size={14} />
              <span>bytecrushed workspace · Alder &amp; Bean</span>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--success)]">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--success)]" />
              Live
            </span>
          </div>

          <div className="grid min-h-[24rem] sm:grid-cols-12">
            {/* Portal Sidebar */}
            <div className="hidden bg-[var(--bg)] p-5 sm:col-span-4 sm:block">
              <p className="px-3 text-[11px] font-semibold text-[var(--ink-subtle)]">
                Your business
              </p>
              <ul className="mt-3 space-y-1.5">
                {TABS.map((item) => {
                  const Icon = item.icon;
                  const active = item.id === activeTab;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => setActiveTab(item.id)}
                        className={`relative flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-medium transition-colors ${
                          active
                            ? 'text-[var(--accent-text)]'
                            : 'text-[var(--ink-muted)] hover:bg-[var(--surface)] hover:text-[var(--ink)]'
                        }`}
                      >
                        {active ? (
                          <motion.span
                            layoutId="bc-showcase-sidebar-pill"
                            transition={BC_SPRING}
                            className="absolute inset-0 rounded-xl bg-[var(--accent-soft)]"
                          />
                        ) : null}
                        <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" />
                        <span className="relative z-10 truncate">{item.label}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>

              <div className="mt-6 rounded-2xl bg-[var(--surface)] p-4">
                <p className="text-[11px] font-semibold text-[var(--ink)]">This month</p>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <div>
                    <p className="text-lg font-semibold text-[var(--ink)] tabular-nums">£3,420</p>
                    <p className="text-[10px] text-[var(--ink-subtle)]">Online sales</p>
                  </div>
                  <div>
                    <p className="text-lg font-semibold text-[var(--accent-text)] tabular-nums">28</p>
                    <p className="text-[10px] text-[var(--ink-subtle)]">Enquiries</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Active Portal Panel */}
            <div className="flex flex-col justify-between overflow-hidden p-6 sm:col-span-8 sm:p-8">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={current.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.24, ease: BC_EASE }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-semibold text-[var(--accent-text)]">
                      <Sparkles className="h-3 w-3" />
                      {current.label}
                    </span>
                    <span className="text-xs text-[var(--ink-subtle)]">Updated live</span>
                  </div>

                  <h3 className="font-display mt-4 text-2xl text-[var(--ink)] sm:text-3xl">
                    {current.headline}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-muted)]">
                    {current.description}
                  </p>

                  {/* Tab-specific Realistic UI Preview */}
                  {activeTab === 'edit' ? (
                    <div className="mt-6 space-y-3 rounded-2xl bg-[var(--bg)] p-5">
                      <div>
                        <span className="text-[11px] font-medium text-[var(--ink-subtle)]">
                          Homepage banner headline
                        </span>
                        <div className="mt-1.5 rounded-xl bg-[var(--surface)] px-4 py-2.5 text-sm font-medium text-[var(--ink)] shadow-xs">
                          Freshly roasted every Tuesday — free UK delivery over £35
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-xs text-[var(--ink-muted)]">
                          Changes save directly to your live website
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-white">
                          <Check className="h-3.5 w-3.5" />
                          Published
                        </span>
                      </div>
                    </div>
                  ) : null}

                  {activeTab === 'orders' ? (
                    <div className="mt-6 space-y-2.5 rounded-2xl bg-[var(--bg)] p-4">
                      {[
                        { ref: '#1048', customer: 'Claire Hughes', items: '2 items · Tracked UK', total: '£46.50', status: 'Ready to pack' },
                        { ref: '#1047', customer: 'Martin Dawson', items: '1 item · Click & Collect', total: '£28.00', status: 'Collected' }
                      ].map((row, i) => (
                        <motion.div
                          key={row.ref}
                          initial={{ opacity: 0, x: -8 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ duration: 0.24, delay: i * 0.06, ease: BC_EASE }}
                          className="flex items-center justify-between gap-3 rounded-xl bg-[var(--surface)] px-4 py-3 text-xs"
                        >
                          <div>
                            <p className="font-semibold text-[var(--ink)]">
                              {row.customer}{' '}
                              <span className="font-normal text-[var(--ink-subtle)]">{row.ref}</span>
                            </p>
                            <p className="text-[var(--ink-muted)]">{row.items}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-semibold text-[var(--ink)] tabular-nums">{row.total}</p>
                            <span className="text-[11px] font-medium text-[var(--accent-text)]">
                              {row.status}
                            </span>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  ) : null}

                  {activeTab === 'bookings' ? (
                    <div className="mt-6 space-y-2.5 rounded-2xl bg-[var(--bg)] p-4 text-xs">
                      {[
                        { time: 'Thu 11:00', guest: 'David Patel', service: 'Lived-In Colour & Cut', badge: 'Confirm' },
                        { time: 'Fri 14:30', guest: 'Hannah Bellamy', service: 'Cut & Signature Finish', badge: 'Confirmed' }
                      ].map((b, i) => (
                        <motion.div
                          key={b.time}
                          initial={{ opacity: 0, x: -8 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ duration: 0.24, delay: i * 0.06, ease: BC_EASE }}
                          className="flex items-center justify-between gap-3 rounded-xl bg-[var(--surface)] px-4 py-3"
                        >
                          <div>
                            <p className="font-semibold text-[var(--ink)]">
                              {b.time} · {b.guest}
                            </p>
                            <p className="text-[var(--ink-muted)]">{b.service}</p>
                          </div>
                          <span
                            className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                              b.badge === 'Confirm'
                                ? 'bg-[var(--accent)] text-white'
                                : 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                            }`}
                          >
                            {b.badge}
                          </span>
                        </motion.div>
                      ))}
                    </div>
                  ) : null}

                  {activeTab === 'messages' ? (
                    <div className="mt-6 rounded-2xl bg-[var(--bg)] p-5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[var(--ink)]">Sarah Bennett · Harrogate</span>
                        <span className="text-[var(--ink-subtle)]">14m ago</span>
                      </div>
                      <p className="mt-2 leading-relaxed text-[var(--ink-muted)]">
                        &ldquo;Hi! We&apos;d love a quote for two fitted alcove cupboards and floating oak
                        shelves in our sitting room.&rdquo;
                      </p>
                      <div className="mt-4 flex gap-2">
                        <span className="rounded-lg bg-[var(--accent)] px-3.5 py-1.5 font-semibold text-white">
                          Reply by email
                        </span>
                        <span className="rounded-lg bg-[var(--surface)] px-3.5 py-1.5 font-medium text-[var(--ink-muted)]">
                          Mark replied
                        </span>
                      </div>
                    </div>
                  ) : null}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Mobile App Companion Mockup + Store Buttons */}
        <div className="flex flex-col items-center lg:col-span-4">
          {/* Sleek Phone Frame */}
          <div className="w-full max-w-[19rem] rounded-[2.5rem] bg-[var(--surface)] p-4 shadow-2xl ring-[6px] ring-[var(--ink)]/90">
            <div className="mx-auto mb-4 h-1.5 w-16 rounded-full bg-[var(--ink-subtle)]/25" />

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BrandIcon size={22} />
                <div>
                  <p className="text-xs font-semibold leading-none text-[var(--ink)]">
                    bytecrushed workspace
                  </p>
                  <p className="mt-0.5 text-[10px] text-[var(--ink-subtle)]">Mobile Companion</p>
                </div>
              </div>
              <motion.span
                key={`bell-${current.id}`}
                initial={{ rotate: -14, scale: 0.9 }}
                animate={{ rotate: [0, -14, 12, -8, 0], scale: 1 }}
                transition={{ duration: 0.48, ease: BC_EASE }}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent-text)]"
              >
                <Bell className="h-3.5 w-3.5" />
              </motion.span>
            </div>

            <div className="mt-4 min-h-[5.5rem]">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`alert-${current.id}`}
                  initial={{ opacity: 0, y: -10, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.97 }}
                  transition={BC_SPRING}
                  className="rounded-2xl bg-[var(--accent)] p-3.5 text-white shadow-sm"
                >
                  <div className="flex items-center justify-between text-[10px] text-white/75">
                    <span className="font-semibold">Instant alert</span>
                    <span>{current.notificationTime}</span>
                  </div>
                  <p className="mt-1 text-xs font-semibold">{current.notificationTitle}</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-white/85">
                    {current.notificationBody}
                  </p>
                </motion.div>
              </AnimatePresence>
            </div>

            <div className="mt-3.5 grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-[var(--bg)] p-3">
                <p className="text-[10px] text-[var(--ink-subtle)]">Today&apos;s visits</p>
                <p className="mt-0.5 text-base font-semibold text-[var(--ink)] tabular-nums">184</p>
              </div>
              <div className="rounded-xl bg-[var(--bg)] p-3">
                <p className="text-[10px] text-[var(--ink-subtle)]">Open tasks</p>
                <p className="mt-0.5 text-base font-semibold text-[var(--accent-text)] tabular-nums">
                  3 new
                </p>
              </div>
            </div>

            <div className="mt-3.5 space-y-2">
              {['Edit homepage text', 'Upload new gallery photos', 'Check today’s bookings'].map(
                (action) => (
                  <div
                    key={action}
                    className="flex items-center justify-between rounded-xl bg-[var(--bg)] px-3.5 py-2.5 text-[11px] font-medium text-[var(--ink)]"
                  >
                    <span>{action}</span>
                    <span className="text-[var(--accent-text)]">›</span>
                  </div>
                )
              )}
            </div>
          </div>

          {/* Mobile App Store Badges — Laid Out Ready with "Coming soon" */}
          <div className="mt-6 w-full max-w-[19rem] space-y-2.5">
            <div className="flex items-center justify-center gap-1.5 text-xs font-medium text-[var(--ink-muted)]">
              <Smartphone className="h-3.5 w-3.5 text-[var(--accent-text)]" />
              <span>Dedicated iOS &amp; Android apps</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div
                aria-disabled="true"
                className="bc-surface flex flex-col justify-between rounded-xl px-3.5 py-3"
              >
                <div className="flex items-center gap-2 text-[var(--ink)]">
                  <AppleMark />
                  <div className="min-w-0">
                    <span className="block text-[9px] leading-none text-[var(--ink-subtle)]">
                      iOS App Store
                    </span>
                    <span className="mt-0.5 block text-xs font-semibold leading-tight">
                      Coming soon
                    </span>
                  </div>
                </div>
              </div>

              <div
                aria-disabled="true"
                className="bc-surface flex flex-col justify-between rounded-xl px-3.5 py-3"
              >
                <div className="flex items-center gap-2 text-[var(--ink)]">
                  <PlayStoreMark />
                  <div className="min-w-0">
                    <span className="block text-[9px] leading-none text-[var(--ink-subtle)]">
                      Google Play
                    </span>
                    <span className="mt-0.5 block text-xs font-semibold leading-tight">
                      Coming soon
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <p className="text-center text-[11px] text-[var(--ink-subtle)]">
              bytecrushed workspace runs smoothly on every phone &amp; laptop today.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
