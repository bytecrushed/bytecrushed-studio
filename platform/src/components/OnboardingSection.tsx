'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, CreditCard, MessageSquare } from 'lucide-react';
import { toast } from 'sonner';

export function OnboardingSection({ defaultTab = 'starter' }: { defaultTab?: 'starter' | 'custom' }) {
  const [tab, setTab] = useState<'starter' | 'custom'>(defaultTab);
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState<{ title: string; body: string; ref?: string } | null>(null);

  // Starter package form
  const [starterName, setStarterName] = useState('');
  const [starterEmail, setStarterEmail] = useState('');
  const [starterBusiness, setStarterBusiness] = useState('');
  const [carePlan, setCarePlan] = useState<'essential' | 'commerce'>('essential');
  const [starterNotes, setStarterNotes] = useState('');

  // Custom quote form
  const [customName, setCustomName] = useState('');
  const [customEmail, setCustomEmail] = useState('');
  const [customBusiness, setCustomBusiness] = useState('');
  const [customPhone, setCustomPhone] = useState('');
  const [packageInterest, setPackageInterest] = useState<'commerce' | 'custom' | 'essential'>('commerce');
  const [budget, setBudget] = useState('£2,000 – £4,000');
  const [message, setMessage] = useState('');

  async function submitStarter(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/checkout/starter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: starterName,
          email: starterEmail,
          businessName: starterBusiness,
          carePlan,
          notes: starterNotes
        })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Could not start Starter checkout');

      if (out.mode === 'stripe' && out.checkoutUrl) {
        window.location.href = out.checkoutUrl;
        return;
      }

      toast.success('Starter package reserved');
      setConfirmation({
        title: 'Starter Package Reserved',
        body:
          out.message ||
          'We have logged your project and will email your staging timeline shortly. Create your ByteCrushed account now so your portal is ready on day one.',
        ref: out.enquiryId
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  }

  async function submitCustom(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: customName,
          email: customEmail,
          businessName: customBusiness,
          phone: customPhone,
          packageInterest,
          budget,
          message
        })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Could not submit enquiry');

      toast.success('Enquiry received');
      setConfirmation({
        title: 'Brief Received',
        body: 'Thank you — we review every custom and e-commerce brief within one UK business day and follow up with a clear fixed-price scope.',
        ref: out.enquiry?.id
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  }

  if (confirmation) {
    return (
      <div className="bc-surface rounded-xl p-8 sm:p-10">
        <div className="flex items-start gap-4">
          <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-[var(--success)]" />
          <div>
            <h3 className="font-display text-3xl text-[var(--ink)]">{confirmation.title}</h3>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--ink-muted)]">
              {confirmation.body}
            </p>
            {confirmation.ref ? (
              <p className="font-mono-label mt-4 text-xs text-[var(--ink-subtle)]">
                Reference: {confirmation.ref}
              </p>
            ) : null}
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/sign-up" className="bc-btn-primary">
                Create ByteCrushed Account
                <ArrowRight className="h-4 w-4" />
              </Link>
              <button
                type="button"
                onClick={() => setConfirmation(null)}
                className="bc-btn-outline"
              >
                Submit Another Request
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bc-surface rounded-xl p-6 sm:p-9">
      <div className="flex flex-col gap-3 border-b border-[var(--border)] pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-mono-label text-[11px] uppercase tracking-[0.14em] text-[var(--accent)]">
            Two Ways to Start
          </p>
          <h3 className="font-display mt-1 text-3xl text-[var(--ink)]">
            Book a fixed Starter build or request a bespoke quote
          </h3>
        </div>
        <div className="inline-flex rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] p-1">
          <button
            type="button"
            onClick={() => setTab('starter')}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium transition-colors ${
              tab === 'starter'
                ? 'bg-[var(--ink)] text-[var(--bg)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            <CreditCard className="h-3.5 w-3.5" />
            Starter (£995)
          </button>
          <button
            type="button"
            onClick={() => setTab('custom')}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium transition-colors ${
              tab === 'custom'
                ? 'bg-[var(--ink)] text-[var(--bg)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Custom / Store Quote
          </button>
        </div>
      </div>

      {tab === 'starter' ? (
        <form onSubmit={submitStarter} className="mt-7 grid gap-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5 text-sm">
              <span className="text-xs font-medium text-[var(--ink-muted)]">Your Name *</span>
              <input
                type="text"
                required
                value={starterName}
                onChange={(e) => setStarterName(e.target.value)}
                placeholder="Hannah Reid"
                className="bc-input"
              />
            </label>
            <label className="space-y-1.5 text-sm">
              <span className="text-xs font-medium text-[var(--ink-muted)]">Work Email *</span>
              <input
                type="email"
                required
                value={starterEmail}
                onChange={(e) => setStarterEmail(e.target.value)}
                placeholder="hannah@business.co.uk"
                className="bc-input"
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5 text-sm">
              <span className="text-xs font-medium text-[var(--ink-muted)]">Business Name *</span>
              <input
                type="text"
                required
                value={starterBusiness}
                onChange={(e) => setStarterBusiness(e.target.value)}
                placeholder="Northgate Timber Ltd"
                className="bc-input"
              />
            </label>
            <label className="space-y-1.5 text-sm">
              <span className="text-xs font-medium text-[var(--ink-muted)]">Preferred Care Plan After Launch</span>
              <select
                value={carePlan}
                onChange={(e) => setCarePlan(e.target.value as 'essential' | 'commerce')}
                className="bc-input"
              >
                <option value="essential">Essential Hosting &amp; Care — £40/mo</option>
                <option value="commerce">Commerce &amp; Accounts Care — £89/mo</option>
              </select>
            </label>
          </div>

          <label className="space-y-1.5 text-sm">
            <span className="text-xs font-medium text-[var(--ink-muted)]">
              Brief Notes (domain, pages needed, style preference)
            </span>
            <textarea
              rows={3}
              value={starterNotes}
              onChange={(e) => setStarterNotes(e.target.value)}
              placeholder="We need a 5-page site with gallery, FAQs, and contact enquiry form..."
              className="bc-input"
            />
          </label>

          <div className="flex flex-col items-start justify-between gap-4 border-t border-[var(--border)] pt-5 sm:flex-row sm:items-center">
            <div className="text-xs text-[var(--ink-muted)]">
              Fixed £995 build · Staging preview for approval before launch · Cancel or buy out your code anytime
            </div>
            <button type="submit" disabled={busy} className="bc-btn-accent shrink-0">
              {busy ? 'Preparing...' : 'Continue with Starter (£995)'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={submitCustom} className="mt-7 grid gap-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5 text-sm">
              <span className="text-xs font-medium text-[var(--ink-muted)]">Your Name *</span>
              <input
                type="text"
                required
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="Oliver Grant"
                className="bc-input"
              />
            </label>
            <label className="space-y-1.5 text-sm">
              <span className="text-xs font-medium text-[var(--ink-muted)]">Email Address *</span>
              <input
                type="email"
                required
                value={customEmail}
                onChange={(e) => setCustomEmail(e.target.value)}
                placeholder="oliver@roastery.co.uk"
                className="bc-input"
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <label className="space-y-1.5 text-sm">
              <span className="text-xs font-medium text-[var(--ink-muted)]">Business Name</span>
              <input
                type="text"
                value={customBusiness}
                onChange={(e) => setCustomBusiness(e.target.value)}
                placeholder="Alder & Bean"
                className="bc-input"
              />
            </label>
            <label className="space-y-1.5 text-sm">
              <span className="text-xs font-medium text-[var(--ink-muted)]">Build Type</span>
              <select
                value={packageInterest}
                onChange={(e) => setPackageInterest(e.target.value as 'commerce' | 'custom' | 'essential')}
                className="bc-input"
              >
                <option value="commerce">E-Commerce &amp; Accounts</option>
                <option value="custom">Bespoke Multi-Page / Booking</option>
                <option value="essential">Brochure Website</option>
              </select>
            </label>
            <label className="space-y-1.5 text-sm">
              <span className="text-xs font-medium text-[var(--ink-muted)]">Indicative Budget</span>
              <select value={budget} onChange={(e) => setBudget(e.target.value)} className="bc-input">
                <option value="£1,000 – £2,000">£1,000 – £2,000</option>
                <option value="£2,000 – £4,000">£2,000 – £4,000</option>
                <option value="£4,000+">£4,000+</option>
              </select>
            </label>
          </div>

          <label className="space-y-1.5 text-sm">
            <span className="text-xs font-medium text-[var(--ink-muted)]">Phone (optional)</span>
            <input
              type="tel"
              value={customPhone}
              onChange={(e) => setCustomPhone(e.target.value)}
              placeholder="+44 7700 900000"
              className="bc-input"
            />
          </label>

          <label className="space-y-1.5 text-sm">
            <span className="text-xs font-medium text-[var(--ink-muted)]">Project Brief *</span>
            <textarea
              rows={4}
              required
              minLength={10}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Tell us about your products, booking needs, current domain, and target launch window..."
              className="bc-input"
            />
          </label>

          <div className="flex flex-col items-start justify-between gap-4 border-t border-[var(--border)] pt-5 sm:flex-row sm:items-center">
            <p className="text-xs text-[var(--ink-muted)]">
              Direct response within 1 UK business day with a clear fixed-price scope.
            </p>
            <button type="submit" disabled={busy} className="bc-btn-primary shrink-0">
              {busy ? 'Sending...' : 'Send Project Brief'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
