'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  CreditCard,
  FileText,
  Mail,
  Palette,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Ticket,
  Briefcase,
  UserCheck
} from 'lucide-react';
import { toast } from 'sonner';
import { AnimatePresence, motion } from 'motion/react';
import { AnimatedPrice, BC_EASE, BC_SPRING } from '@/components/motion/MotionPrimitives';
import {
  ADDON_MODULES,
  EMAIL_PRO_MONTHLY_GBP,
  EMAIL_STANDARD_MONTHLY_GBP,
  INCLUDED_ESSENTIALS,
  INDUSTRY_OPTIONS,
  STYLE_VIBES,
  calculateQuote,
  type AddonModuleId,
  type IndustryId
} from '@/lib/pricing';

interface WizardUser {
  id: string;
  name: string;
  email: string;
  role?: string;
}

interface OrderConfirmation {
  mode: 'test_payment' | 'reservation' | 'custom_quote';
  orderId: string;
  message: string;
  paymentStatus: string;
  dueTodayGbp: number;
  monthlyPriceGbp: number;
  site?: { id: string; slug: string; name: string; status: string } | null;
  linkedOwner?: boolean;
  claimUrl?: string | null;
}

const STEP_LABELS = [
  'Your business',
  'Features & quote',
  'Look & feel',
  'Your details',
  'Review & pay'
];

const ACCENT_SWATCHES = [
  { label: 'Keep style default', value: '' },
  { label: 'Electric Cobalt', value: '#3404d1' },
  { label: 'Forest Green', value: '#15803d' },
  { label: 'Warm Terracotta', value: '#b45309' },
  { label: 'Deep Navy', value: '#1d4ed8' },
  { label: 'Berry Rose', value: '#be123c' },
  { label: 'Charcoal', value: '#18181b' }
];

function getAddonIcon(id: AddonModuleId) {
  switch (id) {
    case 'store':
      return ShoppingBag;
    case 'booking':
      return Calendar;
    case 'events':
      return Ticket;
    case 'blog':
      return FileText;
    case 'jobs':
      return Briefcase;
    default:
      return Sparkles;
  }
}

export function ProjectOrderWizard({
  mode = 'public',
  initialUser = null,
  initialIndustry = 'trade',
  initialModules = [],
  stripeConfigured = false,
  pricingConfig
}: {
  mode?: 'public' | 'portal';
  initialUser?: WizardUser | null;
  initialIndustry?: IndustryId;
  initialModules?: AddonModuleId[];
  stripeConfigured?: boolean;
  pricingConfig?: {
    baseBuildGbp: number;
    baseMonthlyGbp: number;
    baseBuyoutGbp: number;
    addons: typeof ADDON_MODULES;
  };
}) {
  const addonCatalog = pricingConfig?.addons ?? ADDON_MODULES;
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<OrderConfirmation | null>(null);

  // Step 1: Business & Industry
  const [businessName, setBusinessName] = useState('');
  const [industry, setIndustry] = useState<IndustryId>(initialIndustry);
  const [businessSummary, setBusinessSummary] = useState('');

  // Step 2: Features & Quote
  const [selectedModules, setSelectedModules] = useState<AddonModuleId[]>(initialModules);
  const [customRequest, setCustomRequest] = useState('');
  const [emailSeatsStandard, setEmailSeatsStandard] = useState(0);
  const [emailSeatsPro, setEmailSeatsPro] = useState(0);
  const [currentEmailProvider, setCurrentEmailProvider] = useState('none');

  // Step 3: Look & Feel
  const defaultPresetForIndustry =
    INDUSTRY_OPTIONS.find((opt) => opt.id === initialIndustry)?.defaultPreset || 'swiss-minimal';
  const [presetId, setPresetId] = useState<string>(defaultPresetForIndustry);
  const [brandColor, setBrandColor] = useState<string>('');
  const [domainPreference, setDomainPreference] = useState('');

  // Step 4: Contact Details
  const [customerName, setCustomerName] = useState(initialUser?.name || '');
  const [customerEmail, setCustomerEmail] = useState(initialUser?.email || '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [notes, setNotes] = useState('');

  const quote = useMemo(
    () =>
      calculateQuote({
        selectedModules,
        customRequest,
        pricing: pricingConfig,
        emailSeatsStandard,
        emailSeatsPro
      }),
    [selectedModules, customRequest, pricingConfig, emailSeatsStandard, emailSeatsPro]
  );

  const selectedIndustryMeta = INDUSTRY_OPTIONS.find((i) => i.id === industry) || INDUSTRY_OPTIONS[0];
  const selectedVibeMeta = STYLE_VIBES.find((v) => v.id === presetId) || STYLE_VIBES[0];

  function toggleModule(id: AddonModuleId) {
    setSelectedModules((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function selectIndustry(nextId: IndustryId) {
    setIndustry(nextId);
    const meta = INDUSTRY_OPTIONS.find((i) => i.id === nextId);
    if (meta) {
      setPresetId(meta.defaultPreset);
    }
  }

  function validateStep(currentStep: number): string | null {
    if (currentStep === 0) {
      if (businessName.trim().length < 2) {
        return 'Please enter your business or project name to continue.';
      }
    }
    if (currentStep === 3) {
      if (customerName.trim().length < 2) {
        return 'Please enter your name.';
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())) {
        return 'Please enter a valid email address so we can send your preview link.';
      }
    }
    return null;
  }

  function goToStep(nextStep: number) {
    setDirection(nextStep >= step ? 1 : -1);
    setStep(nextStep);
  }

  function goNext() {
    const err = validateStep(step);
    if (err) {
      toast.error(err);
      return;
    }
    setDirection(1);
    setStep((s) => Math.min(STEP_LABELS.length - 1, s + 1));
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function goBack() {
    setDirection(-1);
    setStep((s) => Math.max(0, s - 1));
  }

  async function submitOrder(checkoutAction: 'pay_now' | 'reserve' | 'custom_quote') {
    const step0Err = validateStep(0);
    if (step0Err) {
      toast.error(step0Err);
      setStep(0);
      return;
    }
    const step3Err = validateStep(3);
    if (step3Err) {
      toast.error(step3Err);
      setStep(3);
      return;
    }

    setBusyAction(checkoutAction);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessName,
          industry,
          businessSummary,
          selectedModules,
          customRequest,
          presetId,
          brandColor,
          domainPreference,
          emailSeatsStandard,
          emailSeatsPro,
          currentEmailProvider: currentEmailProvider === 'none' ? '' : currentEmailProvider,
          customerName,
          customerEmail,
          customerPhone,
          notes,
          checkoutAction,
          source: mode
        })
      });

      const out = await res.json();
      if (!res.ok) {
        throw new Error(out.error || 'Could not submit your website specification');
      }

      if (out.mode === 'stripe' && out.checkoutUrl) {
        window.location.href = out.checkoutUrl;
        return;
      }

      toast.success(
        checkoutAction === 'pay_now'
          ? 'Order confirmed — our UK studio has received your brief!'
          : checkoutAction === 'custom_quote'
            ? 'Custom quote request sent!'
            : 'Website slot reserved!'
      );

      setConfirmation({
        mode: out.mode || (checkoutAction === 'custom_quote' ? 'custom_quote' : 'reservation'),
        orderId: out.orderId,
        message: out.message,
        paymentStatus: out.paymentStatus,
        dueTodayGbp: out.quote?.dueTodayGbp ?? quote.dueTodayGbp,
        monthlyPriceGbp: out.quote?.monthlyPriceGbp ?? quote.monthlyPriceGbp
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setBusyAction(null);
    }
  }

  if (confirmation) {
    const isPaid = confirmation.paymentStatus === 'paid';
    return (
      <div className="bc-surface rounded-2xl p-8 sm:p-10">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <div className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--success)]">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div className="flex-1">
            <p className="bc-eyebrow">
              {isPaid
                ? 'Order confirmed'
                : confirmation.mode === 'custom_quote'
                  ? 'Custom quote requested'
                  : 'Slot reserved'}
            </p>
            <h2 className="font-display mt-2 text-3xl text-[var(--ink)] sm:text-4xl">
              {isPaid
                ? `Welcome aboard — we've started ${businessName}.`
                : confirmation.mode === 'custom_quote'
                  ? `We've received your specification for ${businessName}.`
                  : `Your slot for ${businessName} is reserved.`}
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--ink-muted)]">
              {confirmation.message}
            </p>

            <div className="mt-6 grid gap-3 rounded-xl bg-[var(--bg)] p-4 sm:grid-cols-3">
              <div>
                <p className="text-[11px] font-medium text-[var(--ink-subtle)]">Reference</p>
                <p className="font-mono-label mt-0.5 truncate text-xs text-[var(--ink)]">
                  {confirmation.orderId}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-[var(--ink-subtle)]">Plan &amp; Total Today</p>
                <p className="mt-0.5 text-sm font-semibold text-[var(--ink)]">
                  {quote.planLabel} · £{confirmation.dueTodayGbp}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-[var(--ink-subtle)]">Ongoing Care</p>
                <p className="mt-0.5 text-sm font-semibold text-[var(--accent-text)]">
                  £{confirmation.monthlyPriceGbp}/month
                </p>
              </div>
            </div>

            {isPaid ? (
              <div className="mt-5 rounded-xl bg-[var(--accent-soft)] p-4">
                <p className="text-xs font-semibold text-[var(--accent-text)]">
                  What happens next
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
                  Our UK design team is reviewing your specification and crafting{' '}
                  <strong className="text-[var(--ink)]">{businessName}</strong>. As soon as your
                  first preview is ready, we&apos;ll email you a private preview link so you can
                  check every page and share feedback before anything goes live.
                </p>
              </div>
            ) : null}

            <div className="mt-7 flex flex-wrap gap-3">
              {initialUser || mode === 'portal' ? (
                <Link href="/workspace" className="bc-btn-primary">
                  Open bytecrushed workspace
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <Link
                  href={`/sign-up?email=${encodeURIComponent(customerEmail)}`}
                  className="bc-btn-primary"
                >
                  Create Your bytecrushed Account
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}

              <button
                type="button"
                onClick={() => {
                  setConfirmation(null);
                  setStep(0);
                  setBusinessName('');
                  setBusinessSummary('');
                  setSelectedModules([]);
                  setCustomRequest('');
                  setNotes('');
                }}
                className="bc-btn-outline"
              >
                Order Another Website
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Stepper Header with Animated Progress */}
      <nav aria-label="Order steps" className="bc-surface rounded-2xl p-4 sm:p-5">
        <div className="mb-3 h-1 w-full overflow-hidden rounded-full bg-[var(--surface-elevated)]">
          <motion.div
            className="h-full rounded-full bg-[var(--accent)]"
            initial={false}
            animate={{ width: `${((step + 1) / STEP_LABELS.length) * 100}%` }}
            transition={BC_SPRING}
          />
        </div>
        <ol className="grid grid-cols-5 gap-2">
          {STEP_LABELS.map((label, idx) => {
            const done = idx < step;
            const current = idx === step;
            return (
              <li key={label}>
                <button
                  type="button"
                  onClick={() => {
                    if (idx < step) goToStep(idx);
                  }}
                  disabled={idx > step}
                  className={`relative flex w-full flex-col items-start gap-1.5 rounded-xl px-2.5 py-2 text-left transition-colors ${
                    current
                      ? 'text-[var(--accent-text)]'
                      : done
                        ? 'cursor-pointer text-[var(--ink)] hover:bg-[var(--surface-elevated)]'
                        : 'cursor-default text-[var(--ink-subtle)]'
                  }`}
                >
                  {current ? (
                    <motion.span
                      layoutId="bc-wizard-step-pill"
                      transition={BC_SPRING}
                      className="absolute inset-0 rounded-xl bg-[var(--accent-soft)]"
                    />
                  ) : null}
                  <span
                    className={`relative z-10 inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-semibold transition-colors ${
                      current
                        ? 'bg-[var(--accent)] text-white'
                        : done
                          ? 'bg-[var(--success)] text-white'
                          : 'border border-[var(--border-strong)] text-[var(--ink-subtle)]'
                    }`}
                  >
                    {done ? <Check className="h-3 w-3" /> : idx + 1}
                  </span>
                  <span className="relative z-10 hidden text-xs font-medium sm:inline">
                    {label}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="grid items-start gap-8 lg:grid-cols-12">
        {/* Main Step Card */}
        <div className="bc-surface overflow-hidden rounded-2xl p-6 sm:p-9 lg:col-span-8">
          <AnimatePresence mode="wait" initial={false} custom={direction}>
            <motion.div
              key={step}
              custom={direction}
              initial={{ opacity: 0, x: direction > 0 ? 22 : -22 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: direction > 0 ? -18 : 18 }}
              transition={{ duration: 0.26, ease: BC_EASE }}
            >
              {/* STEP 1: Business & Industry */}
              {step === 0 ? (
            <div className="space-y-6">
              <div>
                <p className="bc-eyebrow">Step 1 of 5</p>
                <h2 className="font-display mt-2 text-3xl text-[var(--ink)]">
                  Tell us about your business
                </h2>
                <p className="mt-2 text-sm text-[var(--ink-muted)]">
                  We tailor your website layout and starter pages to match what you do — no blank
                  screens or guesswork.
                </p>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[var(--ink)]">
                  Business or brand name *
                </span>
                <input
                  type="text"
                  required
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="e.g. Oak & Hearth Bakery"
                  className="bc-input"
                />
              </label>

              <div className="space-y-2.5">
                <span className="block text-xs font-semibold text-[var(--ink)]">
                  What kind of business are you? *
                </span>
                <div className="grid gap-3 sm:grid-cols-2">
                  {INDUSTRY_OPTIONS.map((opt) => {
                    const active = industry === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => selectIndustry(opt.id)}
                        className={`cursor-pointer rounded-xl border p-4 text-left transition-all ${
                          active
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                            : 'border-[var(--border)] bg-[var(--bg)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-sm font-semibold text-[var(--ink)]">
                            {opt.label}
                          </span>
                          <span
                            className={`mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                              active
                                ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                                : 'border-[var(--border-strong)]'
                            }`}
                          >
                            {active ? <Check className="h-2.5 w-2.5" /> : null}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
                          {opt.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[var(--ink)]">
                  In one or two sentences, what do you offer? (optional)
                </span>
                <textarea
                  rows={3}
                  value={businessSummary}
                  onChange={(e) => setBusinessSummary(e.target.value)}
                  placeholder="e.g. Family-run joinery workshop in Yorkshire building bespoke kitchens, wardrobes, and staircases."
                  className="bc-input"
                />
              </label>
            </div>
          ) : null}

          {/* STEP 2: Interactive Feature & Quote Builder */}
          {step === 1 ? (
            <div className="space-y-6">
              <div>
                <p className="bc-eyebrow">Step 2 of 5</p>
                <h2 className="font-display mt-2 text-3xl text-[var(--ink)]">
                  Pick the features you need
                </h2>
                <p className="mt-2 text-sm text-[var(--ink-muted)]">
                  Every website starts with our Bytecrushed Website foundation (£149 build + £49/month). Add
                  extra features only if you need them — your price updates instantly.
                </p>
              </div>

              {/* Included in Essential */}
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--ink)]">
                    Already included in every Bytecrushed Website
                  </span>
                  <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-text)]">
                    £149 build · £49/mo
                  </span>
                </div>
                <ul className="mt-3.5 grid gap-2 text-xs text-[var(--ink-muted)] sm:grid-cols-2">
                  {INCLUDED_ESSENTIALS.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-text)]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Optional Professional Modules */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--ink)]">
                    Optional Professional add-ons (click to add or remove)
                  </span>
                  {selectedIndustryMeta.suggestedModules.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => setSelectedModules(selectedIndustryMeta.suggestedModules)}
                      className="cursor-pointer text-xs font-medium text-[var(--accent-text)] hover:underline"
                    >
                      Select typical {selectedIndustryMeta.label.split(',')[0].toLowerCase()} add-ons
                    </button>
                  ) : null}
                </div>

                <div className="grid gap-3">
                  {addonCatalog.map((mod) => {
                    const active = selectedModules.includes(mod.id);
                    const Icon = getAddonIcon(mod.id);
                    return (
                      <button
                        key={mod.id}
                        type="button"
                        onClick={() => toggleModule(mod.id)}
                        className={`cursor-pointer rounded-xl border p-4 text-left transition-all active:scale-[0.985] ${
                          active
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                            : 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex items-start gap-3">
                            <span
                              className={`mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                                active
                                  ? 'bg-[var(--accent)] text-white'
                                  : 'bg-[var(--surface-elevated)] text-[var(--accent-text)]'
                              }`}
                            >
                              <Icon className="h-4 w-4" />
                            </span>
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-semibold text-[var(--ink)]">
                                  {mod.name}
                                </span>
                                {mod.popular ? (
                                  <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-[10px] font-semibold text-white">
                                    Popular
                                  </span>
                                ) : null}
                              </div>
                              <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
                                {mod.description}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 sm:flex-col sm:items-end sm:gap-1">
                            <span className="text-sm font-semibold text-[var(--ink)] tabular-nums">
                              +£{mod.buildGbp} build
                            </span>
                            <span className="text-xs font-medium text-[var(--accent-text)] tabular-nums">
                              +£{mod.monthlyGbp}/mo
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Business Email Hosting */}
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
                      <Mail className="h-4 w-4 text-[var(--accent-text)]" />
                      <span>Business Email on your domain</span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--ink-muted)]">
                      Switch your team onto managed IMAP/SMTP mailboxes with branded webmail and automated migration.
                    </p>
                  </div>
                  <span className="text-[11px] font-medium text-[var(--ink-subtle)]">
                    No setup fee
                  </span>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5">
                    <div>
                      <p className="text-xs font-semibold text-[var(--ink)]">Standard (10 GB)</p>
                      <p className="text-[11px] text-[var(--ink-subtle)]">{`£${EMAIL_STANDARD_MONTHLY_GBP}/mailbox/mo`}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEmailSeatsStandard((n) => Math.max(0, n - 1))}
                        className="h-7 w-7 rounded-md border border-[var(--border)] text-xs font-semibold text-[var(--ink)] hover:bg-[var(--bg)] cursor-pointer"
                        aria-label="Decrease standard mailboxes"
                      >
                        −
                      </button>
                      <span className="w-6 text-center text-xs font-semibold tabular-nums text-[var(--ink)]">
                        {emailSeatsStandard}
                      </span>
                      <button
                        type="button"
                        onClick={() => setEmailSeatsStandard((n) => Math.min(200, n + 1))}
                        className="h-7 w-7 rounded-md border border-[var(--border)] text-xs font-semibold text-[var(--ink)] hover:bg-[var(--bg)] cursor-pointer"
                        aria-label="Increase standard mailboxes"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5">
                    <div>
                      <p className="text-xs font-semibold text-[var(--ink)]">Pro (50 GB)</p>
                      <p className="text-[11px] text-[var(--ink-subtle)]">{`£${EMAIL_PRO_MONTHLY_GBP}/mailbox/mo`}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEmailSeatsPro((n) => Math.max(0, n - 1))}
                        className="h-7 w-7 rounded-md border border-[var(--border)] text-xs font-semibold text-[var(--ink)] hover:bg-[var(--bg)] cursor-pointer"
                        aria-label="Decrease pro mailboxes"
                      >
                        −
                      </button>
                      <span className="w-6 text-center text-xs font-semibold tabular-nums text-[var(--ink)]">
                        {emailSeatsPro}
                      </span>
                      <button
                        type="button"
                        onClick={() => setEmailSeatsPro((n) => Math.min(200, n + 1))}
                        className="h-7 w-7 rounded-md border border-[var(--border)] text-xs font-semibold text-[var(--ink)] hover:bg-[var(--bg)] cursor-pointer"
                        aria-label="Increase pro mailboxes"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[var(--ink-muted)]">
                    Where is your business email hosted today?
                  </label>
                  <select
                    value={currentEmailProvider}
                    onChange={(e) => setCurrentEmailProvider(e.target.value)}
                    className="bc-input mt-1 !py-2 !text-xs"
                  >
                    <option value="none">None / New domain</option>
                    <option value="google_workspace">Google Workspace (we will migrate it over)</option>
                    <option value="microsoft_365">Microsoft 365 (we will migrate it over)</option>
                    <option value="custom">cPanel / Other IMAP provider</option>
                  </select>
                </div>
              </div>

              {/* Custom Feature Request Box */}
              <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg)] p-5">
                <label className="block space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--ink)]">
                      Need something custom or bespoke? (quoted individually)
                    </span>
                    <span className="text-[11px] font-medium text-[var(--ink-subtle)]">
                      Optional
                    </span>
                  </div>
                  <p className="text-xs text-[var(--ink-muted)]">
                    Want a trade calculator, member area, multi-location menu, or something unique?
                    Describe it below and we&apos;ll give you a clear separate quote for that part.
                  </p>
                  <textarea
                    rows={3}
                    value={customRequest}
                    onChange={(e) => setCustomRequest(e.target.value)}
                    placeholder="e.g. A postcode delivery checker for local flower orders..."
                    className="bc-input"
                  />
                </label>
              </div>
            </div>
          ) : null}

          {/* STEP 3: Visual Style & Brand Colour */}
          {step === 2 ? (
            <div className="space-y-6">
              <div>
                <p className="bc-eyebrow">Step 3 of 5</p>
                <h2 className="font-display mt-2 text-3xl text-[var(--ink)]">
                  Choose your look &amp; feel
                </h2>
                <p className="mt-2 text-sm text-[var(--ink-muted)]">
                  Pick the style closest to your brand. Don&apos;t worry — we can adjust colours,
                  fonts, and photos together before your site goes live.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {STYLE_VIBES.map((vibe) => {
                  const active = presetId === vibe.id;
                  return (
                    <button
                      key={vibe.id}
                      type="button"
                      onClick={() => setPresetId(vibe.id)}
                      className={`cursor-pointer rounded-xl border p-4 text-left transition-all ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'border-[var(--border)] bg-[var(--bg)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[var(--ink)]">{vibe.name}</span>
                        <div className="flex items-center gap-1">
                          {vibe.swatches.map((hex, i) => (
                            <span
                              key={i}
                              style={{ backgroundColor: hex }}
                              className="h-4 w-4 rounded-full border border-black/15"
                            />
                          ))}
                        </div>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-muted)]">
                        {vibe.tagline}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2.5 border-t border-[var(--border)] pt-5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
                  <Palette className="h-4 w-4 text-[var(--accent-text)]" />
                  <span>Main brand colour (optional)</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {ACCENT_SWATCHES.map((sw) => {
                    const active = brandColor === sw.value;
                    return (
                      <button
                        key={sw.label}
                        type="button"
                        onClick={() => setBrandColor(sw.value)}
                        className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                          active
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                            : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                        }`}
                      >
                        {sw.value ? (
                          <span
                            style={{ backgroundColor: sw.value }}
                            className="h-3 w-3 rounded-full border border-black/15"
                          />
                        ) : null}
                        <span>{sw.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[var(--ink)]">
                  Website address or existing site (optional)
                </span>
                <input
                  type="text"
                  value={domainPreference}
                  onChange={(e) => setDomainPreference(e.target.value)}
                  placeholder="e.g. oakandhearth.co.uk — or leave blank if you need a new one"
                  className="bc-input"
                />
              </label>
            </div>
          ) : null}

          {/* STEP 4: Contact Details */}
          {step === 3 ? (
            <div className="space-y-6">
              <div>
                <p className="bc-eyebrow">Step 4 of 5</p>
                <h2 className="font-display mt-2 text-3xl text-[var(--ink)]">
                  Where should we send your preview?
                </h2>
                <p className="mt-2 text-sm text-[var(--ink-muted)]">
                  We&apos;ll email you a private preview link to check your new website before
                  anything goes public.
                </p>
              </div>

              {initialUser ? (
                <div className="flex items-center gap-3 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-4 py-3 text-xs text-[var(--ink)]">
                  <UserCheck className="h-4 w-4 shrink-0 text-[var(--accent-text)]" />
                  <span>
                    Signed in as <strong>{initialUser.email}</strong> — this website will link
                    straight to bytecrushed workspace automatically.
                  </span>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-xs text-[var(--ink-muted)]">
                  <span>Already have a bytecrushed account?</span>
                  <Link
                    href="/sign-in?next=/workspace/new"
                    className="font-semibold text-[var(--accent-text)] hover:underline"
                  >
                    Sign in to prefill &amp; link automatically →
                  </Link>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1.5">
                  <span className="text-xs font-semibold text-[var(--ink)]">Your name *</span>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Hannah Reid"
                    className="bc-input"
                  />
                </label>
                <label className="space-y-1.5">
                  <span className="text-xs font-semibold text-[var(--ink)]">Email address *</span>
                  <input
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="hannah@business.co.uk"
                    className="bc-input"
                  />
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[var(--ink)]">
                  Phone number (optional)
                </span>
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="07700 900123"
                  className="bc-input"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[var(--ink)]">
                  Any extra notes, pages, or launch date goals? (optional)
                </span>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. We're opening our second shop next month and already have photos ready..."
                  className="bc-input"
                />
              </label>
            </div>
          ) : null}

          {/* STEP 5: Review & Payment Groundwork */}
          {step === 4 ? (
            <div className="space-y-6">
              <div>
                <p className="bc-eyebrow">Step 5 of 5</p>
                <h2 className="font-display mt-2 text-3xl text-[var(--ink)]">
                  Review your specification &amp; start
                </h2>
                <p className="mt-2 text-sm text-[var(--ink-muted)]">
                  No hidden extras. Your website build and first month of hosting &amp; workspace
                  care are itemised clearly below.
                </p>
              </div>

              {/* Specification Recap */}
              <div className="grid gap-4 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-5 sm:grid-cols-2">
                <div>
                  <p className="text-[11px] font-medium text-[var(--ink-subtle)]">Business</p>
                  <p className="mt-0.5 text-sm font-semibold text-[var(--ink)]">{businessName}</p>
                  <p className="text-xs text-[var(--ink-muted)]">{selectedIndustryMeta.label}</p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[var(--ink-subtle)]">Visual style</p>
                  <p className="mt-0.5 text-sm font-semibold text-[var(--ink)]">
                    {selectedVibeMeta.name}
                    {brandColor ? ` · Custom accent` : ''}
                  </p>
                  <p className="text-xs text-[var(--ink-muted)]">
                    {domainPreference || 'Domain sorted together at launch'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[var(--ink-subtle)]">Contact</p>
                  <p className="mt-0.5 text-sm font-semibold text-[var(--ink)]">{customerName}</p>
                  <p className="text-xs text-[var(--ink-muted)]">{customerEmail}</p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[var(--ink-subtle)]">Selected add-ons</p>
                  <p className="mt-0.5 text-sm font-semibold text-[var(--ink)]">
                    {quote.selectedAddons.length > 0
                      ? quote.selectedAddons.map((a) => a.shortName).join(', ')
                      : 'Bytecrushed Website (all core features)'}
                  </p>
                </div>
              </div>

              {quote.hasCustomRequest ? (
                <div className="rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] p-4">
                  <p className="text-xs font-semibold text-[var(--accent-text)]">
                    Custom feature request included
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--ink)]">
                    &ldquo;{customRequest}&rdquo;
                  </p>
                  <p className="mt-2 text-xs text-[var(--ink-muted)]">
                    You can submit for a fixed quote first, or go ahead and start your core website
                    now and we&apos;ll quote the custom extra separately.
                  </p>
                </div>
              ) : null}

              {/* Itemised Receipt */}
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
                <h3 className="text-xs font-semibold text-[var(--ink)]">Price breakdown</h3>
                <dl className="mt-4 space-y-2.5 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-[var(--ink-muted)]">Website build (one-off)</dt>
                    <dd className="font-semibold text-[var(--ink)] tabular-nums">
                      £{quote.baseBuildGbp}
                    </dd>
                  </div>
                  {quote.selectedAddons.map((addon) => (
                    <div key={addon.id} className="flex justify-between">
                      <dt className="text-[var(--ink-muted)]">
                        {addon.shortName} setup (one-off)
                      </dt>
                      <dd className="font-semibold text-[var(--ink)] tabular-nums">
                        +£{addon.buildGbp}
                      </dd>
                    </div>
                  ))}
                  {quote.emailMonthlyGbp > 0 ? (
                    <div className="flex justify-between">
                      <dt className="text-[var(--ink-muted)]">
                        Business Email ({quote.emailSeatsStandard} std
                        {quote.emailSeatsPro > 0 ? `, ${quote.emailSeatsPro} pro` : ''})
                      </dt>
                      <dd className="font-semibold text-[var(--ink)] tabular-nums">
                        £{quote.emailMonthlyGbp}/mo
                      </dd>
                    </div>
                  ) : null}
                  <div className="flex justify-between border-t border-[var(--border)] pt-2.5">
                    <dt className="text-[var(--ink-muted)]">
                      Month 1 Care &amp; Workspace ({quote.planLabel})
                      <span className="block text-[11px] text-[var(--ink-subtle)]">
                        First month is billed alongside your build — no surprise bill at launch
                      </span>
                    </dt>
                    <dd className="font-semibold text-[var(--ink)] tabular-nums">
                      £{quote.firstMonthGbp}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between border-t border-[var(--border)] pt-3">
                    <dt className="text-base font-semibold text-[var(--ink)]">Total due today</dt>
                    <dd className="font-display text-3xl text-[var(--accent-text)] tabular-nums">
                      £{quote.dueTodayGbp}
                    </dd>
                  </div>
                  <div className="flex justify-between text-xs text-[var(--ink-muted)]">
                    <dt>Then ongoing monthly care &amp; workspace</dt>
                    <dd className="font-semibold text-[var(--ink)] tabular-nums">
                      £{quote.monthlyPriceGbp}/month
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Payment Groundwork Box */}
              <div className="rounded-xl border border-[var(--accent-border)] bg-[var(--bg)] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
                    <CreditCard className="h-4 w-4 text-[var(--accent-text)]" />
                    <span>
                      {stripeConfigured
                        ? 'Secure UK card checkout'
                        : 'Checkout ready (test mode groundwork)'}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] text-[var(--success)]">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Preview before launch · No lock-in
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[var(--ink-muted)]">
                  {stripeConfigured
                    ? 'You will be taken to our secure card checkout to complete payment. As soon as payment clears, our UK studio begins crafting your website and will email your private preview link when it is ready to review.'
                    : 'Online card payments are currently running in preview mode while live billing is being connected. Clicking below confirms your order and sends your specification straight to our UK studio to begin your build.'}
                </p>

                <div className="mt-5 flex flex-wrap gap-3">
                  {quote.hasCustomRequest ? (
                    <>
                      <button
                        type="button"
                        disabled={Boolean(busyAction)}
                        onClick={() => submitOrder('custom_quote')}
                        className="bc-btn-primary"
                      >
                        {busyAction === 'custom_quote'
                          ? 'Sending...'
                          : 'Request Fixed Quote (Includes Custom Extra)'}
                        <ArrowRight className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(busyAction)}
                        onClick={() => submitOrder('pay_now')}
                        className="bc-btn-outline"
                      >
                        {busyAction === 'pay_now'
                          ? 'Starting...'
                          : `Pay Core Website Now (£${quote.dueTodayGbp})`}
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={Boolean(busyAction)}
                        onClick={() => submitOrder('pay_now')}
                        className="bc-btn-primary"
                      >
                        {busyAction === 'pay_now'
                          ? 'Processing...'
                          : stripeConfigured
                            ? `Pay £${quote.dueTodayGbp} & Start My Website`
                            : `Complete Order (£${quote.dueTodayGbp}) & Start Build`}
                        <ArrowRight className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(busyAction)}
                        onClick={() => submitOrder('reserve')}
                        className="bc-btn-outline"
                      >
                        {busyAction === 'reserve' ? 'Saving...' : 'Reserve Slot & Pay by Invoice'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ) : null}
            </motion.div>
          </AnimatePresence>

          {/* Bottom Step Navigation */}
          <div className="mt-8 flex items-center justify-between border-t border-[var(--border)] pt-6">
            {step > 0 ? (
              <button type="button" onClick={goBack} className="bc-btn-outline !px-4 !py-2.5">
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
            ) : (
              <span className="text-xs text-[var(--ink-subtle)]">Takes about 2 minutes</span>
            )}

            {step < STEP_LABELS.length - 1 ? (
              <button type="button" onClick={goNext} className="bc-btn-primary">
                Continue
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : null}
          </div>
        </div>

        {/* Sticky Live Quote Summary Sidebar */}
        <aside className="space-y-4 lg:sticky lg:top-24 lg:col-span-4">
          <div className="bc-surface rounded-2xl p-6">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--ink)]">Live quote summary</span>
              <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-text)]">
                {quote.planLabel}
              </span>
            </div>

            <div className="mt-5 space-y-3 border-t border-[var(--border)] pt-4 text-sm">
              <div className="flex justify-between">
                <span className="text-[var(--ink-muted)]">Website build</span>
                <AnimatedPrice
                  value={quote.buildPriceGbp}
                  className="font-semibold text-[var(--ink)]"
                />
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--ink-muted)]">Month 1 care &amp; workspace</span>
                <AnimatedPrice
                  value={quote.firstMonthGbp}
                  className="font-semibold text-[var(--ink)]"
                />
              </div>
              {quote.emailMonthlyGbp > 0 ? (
                <div className="flex justify-between text-xs">
                  <span className="text-[var(--ink-muted)]">
                    Includes email ({quote.emailSeatsStandard + quote.emailSeatsPro} seat
                    {quote.emailSeatsStandard + quote.emailSeatsPro === 1 ? '' : 's'})
                  </span>
                  <span className="font-semibold text-[var(--accent-text)] tabular-nums">
                    £{quote.emailMonthlyGbp}/mo
                  </span>
                </div>
              ) : null}
              <div className="flex items-baseline justify-between border-t border-[var(--border)] pt-3">
                <span className="font-semibold text-[var(--ink)]">Due today</span>
                <AnimatedPrice
                  value={quote.dueTodayGbp}
                  className="font-display text-3xl text-[var(--accent-text)]"
                />
              </div>
              <div className="flex justify-between text-xs text-[var(--ink-muted)]">
                <span>Ongoing care after Month 1</span>
                <AnimatedPrice
                  value={quote.monthlyPriceGbp}
                  suffix="/mo"
                  className="font-semibold text-[var(--ink)]"
                />
              </div>
            </div>

            <AnimatePresence initial={false}>
              {quote.selectedAddons.length > 0 ? (
                <motion.div
                  key="added-modules"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.24, ease: BC_EASE }}
                  className="overflow-hidden"
                >
                  <div className="mt-5 border-t border-[var(--border)] pt-4">
                    <p className="text-[11px] font-semibold text-[var(--ink-subtle)]">
                      Added modules
                    </p>
                    <ul className="mt-2 space-y-1.5 text-xs text-[var(--ink-muted)]">
                      <AnimatePresence initial={false}>
                        {quote.selectedAddons.map((addon) => (
                          <motion.li
                            key={addon.id}
                            initial={{ opacity: 0, x: -8 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: 8 }}
                            transition={{ duration: 0.2, ease: BC_EASE }}
                            className="flex items-center justify-between gap-2"
                          >
                            <span className="truncate text-[var(--ink)]">{addon.shortName}</span>
                            <span className="shrink-0 tabular-nums">
                              +£{addon.buildGbp} · +£{addon.monthlyGbp}/mo
                            </span>
                          </motion.li>
                        ))}
                      </AnimatePresence>
                    </ul>
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>

            <AnimatePresence initial={false}>
              {quote.hasCustomRequest ? (
                <motion.div
                  key="custom-request-badge"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: BC_EASE }}
                  className="mt-4 rounded-lg bg-[var(--accent-soft)] px-3 py-2 text-[11px] font-medium text-[var(--accent-text)]"
                >
                  + Custom feature request (quoted individually)
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>

          <div className="bc-surface rounded-2xl p-5">
            <ul className="space-y-2.5 text-xs text-[var(--ink-muted)]">
              <li className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-text)]" />
                <span>You preview &amp; approve your finished website before it goes live.</span>
              </li>
              <li className="flex items-start gap-2">
                <Store className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-text)]" />
                <span>Keep 100% of your sales — zero commission on online orders.</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-text)]" />
                <span>
                  No lock-in — you own your website and can take it with you anytime.
                </span>
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
