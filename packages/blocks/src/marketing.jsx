'use client';

import React, { useState } from 'react';
import { ActionButton, Card, DisplayTitle, Eyebrow, InputField, MediaFrame, Section, SectionTitle } from './ui.jsx';

export function AnnouncementBlock({ layout = 'announcement-bar', data = {} }) {
  const { eyebrow, text, linkLabel, linkHref } = data;
  if (layout === 'announcement-card') {
    return (
      <div
        style={{ backgroundColor: 'var(--bc-bg)', borderBottom: 'var(--bc-border-w, 1px) solid var(--bc-border)' }}
        className="w-full py-5"
      >
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <Card className="flex flex-wrap items-center justify-between gap-4 !py-4">
            <div className="space-y-1">
              {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
              <p className="text-sm font-medium">{text}</p>
            </div>
            {linkLabel ? (
              <ActionButton href={linkHref || '#'} variant="outline" className="!px-3.5 !py-2 !text-xs">
                {linkLabel}
              </ActionButton>
            ) : null}
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        backgroundColor: 'var(--bc-primary)',
        color: 'var(--bc-primary-fg)',
        borderBottom: 'var(--bc-border-w, 1px) solid var(--bc-border)'
      }}
      className="w-full px-5 py-2.5 text-xs"
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-3 text-center">
        {eyebrow ? (
          <span style={{ fontFamily: 'var(--bc-font-mono)' }} className="uppercase tracking-[0.14em] opacity-75">
            {eyebrow}
          </span>
        ) : null}
        <span>{text}</span>
        {linkLabel ? (
          <a href={linkHref || '#'} className="font-semibold underline underline-offset-4">
            {linkLabel}
          </a>
        ) : null}
      </div>
    </div>
  );
}

export function HeroBlock({ layout = 'hero-split', data = {} }) {
  const {
    eyebrow,
    heading,
    subheading,
    primaryCtaLabel,
    primaryCtaHref,
    secondaryCtaLabel,
    secondaryCtaHref,
    imageUrl,
    imageAlt
  } = data;

  const actions = (
    <div className="mt-7 flex flex-wrap items-center gap-3">
      {primaryCtaLabel ? (
        <ActionButton href={primaryCtaHref || '/contact'} variant="primary">
          {primaryCtaLabel}
        </ActionButton>
      ) : null}
      {secondaryCtaLabel ? (
        <ActionButton href={secondaryCtaHref || '/about'} variant="outline">
          {secondaryCtaLabel}
        </ActionButton>
      ) : null}
    </div>
  );

  if (layout === 'hero-centered') {
    return (
      <Section>
        <div className="mx-auto max-w-3xl text-center">
          <Eyebrow>{eyebrow}</Eyebrow>
          <DisplayTitle className="mt-4">{heading}</DisplayTitle>
          {subheading ? (
            <p style={{ color: 'var(--bc-fg-muted)' }} className="mx-auto mt-5 max-w-2xl text-base leading-relaxed sm:text-lg">
              {subheading}
            </p>
          ) : null}
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {primaryCtaLabel ? (
              <ActionButton href={primaryCtaHref || '/contact'} variant="primary">
                {primaryCtaLabel}
              </ActionButton>
            ) : null}
            {secondaryCtaLabel ? (
              <ActionButton href={secondaryCtaHref || '/about'} variant="outline">
                {secondaryCtaLabel}
              </ActionButton>
            ) : null}
          </div>
        </div>
      </Section>
    );
  }

  if (layout === 'hero-editorial') {
    return (
      <Section>
        <Eyebrow>{eyebrow}</Eyebrow>
        <DisplayTitle className="mt-4 max-w-4xl">{heading}</DisplayTitle>
        <div className="mt-8 grid gap-6 border-t border-[var(--bc-border)] pt-7 md:grid-cols-12 md:items-end">
          <p style={{ color: 'var(--bc-fg-muted)' }} className="text-base leading-relaxed md:col-span-7 sm:text-lg">
            {subheading}
          </p>
          <div className="flex flex-wrap gap-3 md:col-span-5 md:justify-end">
            {primaryCtaLabel ? (
              <ActionButton href={primaryCtaHref || '/contact'} variant="primary">
                {primaryCtaLabel}
              </ActionButton>
            ) : null}
            {secondaryCtaLabel ? (
              <ActionButton href={secondaryCtaHref || '/about'} variant="outline">
                {secondaryCtaLabel}
              </ActionButton>
            ) : null}
          </div>
        </div>
      </Section>
    );
  }

  if (layout === 'hero-fullbleed') {
    return (
      <Section>
        <div className="max-w-3xl">
          <Eyebrow>{eyebrow}</Eyebrow>
          <DisplayTitle className="mt-4">{heading}</DisplayTitle>
          {subheading ? (
            <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-4 text-base leading-relaxed sm:text-lg">
              {subheading}
            </p>
          ) : null}
          {actions}
        </div>
        <div className="mt-10">
          <MediaFrame url={imageUrl} alt={imageAlt} aspect="21 / 9" label={imageAlt || 'Architectural feature frame'} />
        </div>
      </Section>
    );
  }

  return (
    <Section>
      <div className="grid items-center gap-10 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <Eyebrow>{eyebrow}</Eyebrow>
          <DisplayTitle className="mt-4">{heading}</DisplayTitle>
          {subheading ? (
            <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-5 text-base leading-relaxed sm:text-lg">
              {subheading}
            </p>
          ) : null}
          {actions}
        </div>
        <div className="lg:col-span-6">
          <MediaFrame url={imageUrl} alt={imageAlt} aspect="4 / 3" label={imageAlt || 'Featured photograph'} />
        </div>
      </div>
    </Section>
  );
}

export function LogoCloudBlock({ layout = 'logos-strip', data = {} }) {
  const { eyebrow, heading, logos = [] } = data;
  if (layout === 'logos-titled') {
    return (
      <Section muted>
        <div className="grid items-center gap-8 md:grid-cols-12">
          <div className="md:col-span-4">
            <Eyebrow>{eyebrow}</Eyebrow>
            <h2 style={{ fontFamily: 'var(--bc-font-display)' }} className="mt-2 text-2xl font-semibold">
              {heading}
            </h2>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:col-span-8">
            {logos.map((logo, idx) => (
              <Card key={idx} className="flex items-center justify-center !py-4 text-center">
                <span style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-fg-muted)' }} className="text-xs font-medium tracking-wide">
                  {logo.name}
                </span>
              </Card>
            ))}
          </div>
        </div>
      </Section>
    );
  }

  if (layout === 'logos-grid') {
    return (
      <Section muted>
        <div className="mb-8 text-center">
          <Eyebrow>{eyebrow}</Eyebrow>
          {heading ? <SectionTitle className="mt-2">{heading}</SectionTitle> : null}
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {logos.map((logo, idx) => (
            <Card key={idx} className="flex items-center justify-center !py-6 text-center">
              <span className="text-sm font-semibold tracking-tight">{logo.name}</span>
            </Card>
          ))}
        </div>
      </Section>
    );
  }

  return (
    <Section muted className="!py-10">
      <div className="flex flex-col items-center justify-between gap-6 md:flex-row">
        <div className="shrink-0">
          <Eyebrow>{eyebrow || heading}</Eyebrow>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-3 md:justify-end">
          {logos.map((logo, idx) => (
            <span
              key={idx}
              style={{ color: 'var(--bc-fg-muted)', fontFamily: 'var(--bc-font-display)' }}
              className="text-sm font-semibold tracking-tight"
            >
              {logo.name}
            </span>
          ))}
        </div>
      </div>
    </Section>
  );
}

export function FeaturesBlock({ layout = 'features-grid', data = {} }) {
  const { eyebrow, heading, description, items = [] } = data;

  const header = (
    <div className="max-w-2xl">
      <Eyebrow>{eyebrow}</Eyebrow>
      <SectionTitle className="mt-3">{heading}</SectionTitle>
      {description ? (
        <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-3 text-base leading-relaxed">
          {description}
        </p>
      ) : null}
    </div>
  );

  if (layout === 'features-list') {
    return (
      <Section>
        {header}
        <div className="mt-10 divide-y divide-[var(--bc-border)] border-y border-[var(--bc-border)]">
          {items.map((item, idx) => (
            <div key={idx} className="grid gap-3 py-6 md:grid-cols-12 md:items-baseline">
              <span style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-accent)' }} className="text-xs md:col-span-2">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <h3 style={{ fontFamily: 'var(--bc-font-display)' }} className="text-xl font-semibold md:col-span-4">
                {item.title}
              </h3>
              <p style={{ color: 'var(--bc-fg-muted)' }} className="text-sm leading-relaxed md:col-span-6">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </Section>
    );
  }

  if (layout === 'features-bento') {
    return (
      <Section>
        {header}
        <div className="mt-10 grid gap-5 md:grid-cols-12">
          {items.map((item, idx) => (
            <Card key={idx} elevated={idx === 0} className={idx === 0 ? 'md:col-span-7' : 'md:col-span-5'}>
              <span style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-accent)' }} className="text-xs">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <h3 style={{ fontFamily: 'var(--bc-font-display)' }} className="mt-3 text-xl font-semibold">
                {item.title}
              </h3>
              <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-2 text-sm leading-relaxed">
                {item.description}
              </p>
            </Card>
          ))}
        </div>
      </Section>
    );
  }

  return (
    <Section>
      {header}
      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item, idx) => (
          <Card key={idx}>
            <span style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-accent)' }} className="text-xs">
              {String(idx + 1).padStart(2, '0')}
            </span>
            <h3 style={{ fontFamily: 'var(--bc-font-display)' }} className="mt-3 text-lg font-semibold">
              {item.title}
            </h3>
            <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-2 text-sm leading-relaxed">
              {item.description}
            </p>
          </Card>
        ))}
      </div>
    </Section>
  );
}

export function AboutBlock({ layout = 'about-split', data = {} }) {
  const { eyebrow, heading, intro, body, imageUrl, imageAlt, values = [] } = data;

  if (layout === 'about-story') {
    return (
      <Section>
        <div className="mx-auto max-w-3xl">
          <Eyebrow>{eyebrow}</Eyebrow>
          <SectionTitle className="mt-3">{heading}</SectionTitle>
          {intro ? <p className="mt-6 text-lg font-medium leading-relaxed">{intro}</p> : null}
          {body ? (
            <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-4 text-base leading-relaxed">
              {body}
            </p>
          ) : null}
        </div>
      </Section>
    );
  }

  if (layout === 'about-values') {
    return (
      <Section>
        <div className="max-w-3xl">
          <Eyebrow>{eyebrow}</Eyebrow>
          <SectionTitle className="mt-3">{heading}</SectionTitle>
          {intro ? (
            <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-4 text-base leading-relaxed">
              {intro}
            </p>
          ) : null}
        </div>
        <div className="mt-10 grid gap-5 sm:grid-cols-3">
          {values.map((v, idx) => (
            <Card key={idx}>
              <h3 style={{ fontFamily: 'var(--bc-font-display)' }} className="text-lg font-semibold">
                {v.title}
              </h3>
              <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-2 text-sm leading-relaxed">
                {v.description}
              </p>
            </Card>
          ))}
        </div>
      </Section>
    );
  }

  return (
    <Section>
      <div className="grid items-center gap-10 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <MediaFrame url={imageUrl} alt={imageAlt} aspect="4 / 3" label={imageAlt || 'About our studio'} />
        </div>
        <div className="lg:col-span-6">
          <Eyebrow>{eyebrow}</Eyebrow>
          <SectionTitle className="mt-3">{heading}</SectionTitle>
          {intro ? <p className="mt-5 text-base font-medium leading-relaxed">{intro}</p> : null}
          {body ? (
            <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-3 text-sm leading-relaxed">
              {body}
            </p>
          ) : null}
        </div>
      </div>
    </Section>
  );
}

export function StatsBlock({ layout = 'stats-band', data = {} }) {
  const { eyebrow, heading, metrics = [] } = data;

  if (layout === 'stats-editorial') {
    return (
      <Section muted>
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <Eyebrow>{eyebrow}</Eyebrow>
            <SectionTitle className="mt-3">{heading}</SectionTitle>
          </div>
          <div className="grid grid-cols-2 gap-6 lg:col-span-7">
            {metrics.map((m, idx) => (
              <div key={idx} className="border-t border-[var(--bc-border)] pt-4">
                <div style={{ fontFamily: 'var(--bc-font-display)' }} className="text-3xl font-semibold sm:text-4xl">
                  {m.value}
                </div>
                <div style={{ color: 'var(--bc-fg-muted)' }} className="mt-1 text-xs uppercase tracking-wider">
                  {m.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </Section>
    );
  }

  if (layout === 'stats-cards') {
    return (
      <Section>
        <div className="mb-8">
          <Eyebrow>{eyebrow}</Eyebrow>
          {heading ? <SectionTitle className="mt-2">{heading}</SectionTitle> : null}
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {metrics.map((m, idx) => (
            <Card key={idx} elevated>
              <div style={{ fontFamily: 'var(--bc-font-display)', color: 'var(--bc-accent)' }} className="text-3xl font-semibold">
                {m.value}
              </div>
              <div style={{ color: 'var(--bc-fg-muted)' }} className="mt-2 text-sm">
                {m.label}
              </div>
            </Card>
          ))}
        </div>
      </Section>
    );
  }

  return (
    <Section muted>
      {heading ? (
        <div className="mb-8">
          <Eyebrow>{eyebrow}</Eyebrow>
          <SectionTitle className="mt-2">{heading}</SectionTitle>
        </div>
      ) : null}
      <div className="grid gap-6 border-y border-[var(--bc-border)] py-8 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((m, idx) => (
          <div key={idx}>
            <div style={{ fontFamily: 'var(--bc-font-display)' }} className="text-4xl font-semibold">
              {m.value}
            </div>
            <div style={{ color: 'var(--bc-fg-muted)' }} className="mt-1 text-sm">
              {m.label}
            </div>
          </div>
        ))}
      </div>
    </Section>
  );
}

export function ProcessBlock({ layout = 'process-steps', data = {} }) {
  const { eyebrow, heading, steps = [] } = data;

  if (layout === 'process-timeline') {
    return (
      <Section>
        <Eyebrow>{eyebrow}</Eyebrow>
        <SectionTitle className="mt-3">{heading}</SectionTitle>
        <div className="mt-10 space-y-6 border-l-2 border-[var(--bc-border)] pl-6">
          {steps.map((s, idx) => (
            <div key={idx} className="relative">
              <span style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-accent)' }} className="text-xs font-semibold">
                STEP {s.step || String(idx + 1).padStart(2, '0')}
              </span>
              <h3 style={{ fontFamily: 'var(--bc-font-display)' }} className="mt-1 text-xl font-semibold">
                {s.title}
              </h3>
              <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-2 max-w-2xl text-sm leading-relaxed">
                {s.description}
              </p>
            </div>
          ))}
        </div>
      </Section>
    );
  }

  if (layout === 'process-cards') {
    return (
      <Section muted>
        <Eyebrow>{eyebrow}</Eyebrow>
        <SectionTitle className="mt-3">{heading}</SectionTitle>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {steps.map((s, idx) => (
            <Card key={idx} elevated>
              <span style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-accent)' }} className="text-xs">
                {s.step || String(idx + 1).padStart(2, '0')}
              </span>
              <h3 style={{ fontFamily: 'var(--bc-font-display)' }} className="mt-3 text-lg font-semibold">
                {s.title}
              </h3>
              <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-2 text-sm leading-relaxed">
                {s.description}
              </p>
            </Card>
          ))}
        </div>
      </Section>
    );
  }

  return (
    <Section>
      <Eyebrow>{eyebrow}</Eyebrow>
      <SectionTitle className="mt-3">{heading}</SectionTitle>
      <div className="mt-10 grid gap-8 md:grid-cols-3">
        {steps.map((s, idx) => (
          <div key={idx} className="border-t border-[var(--bc-border)] pt-5">
            <span style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-accent)' }} className="text-xs">
              {s.step || String(idx + 1).padStart(2, '0')}
            </span>
            <h3 style={{ fontFamily: 'var(--bc-font-display)' }} className="mt-2 text-lg font-semibold">
              {s.title}
            </h3>
            <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-2 text-sm leading-relaxed">
              {s.description}
            </p>
          </div>
        ))}
      </div>
    </Section>
  );
}

export function TestimonialsBlock({ layout = 'testimonials-grid', data = {} }) {
  const { eyebrow, heading, quotes = [] } = data;

  if (layout === 'testimonials-featured' && quotes[0]) {
    const lead = quotes[0];
    return (
      <Section muted>
        <div className="mx-auto max-w-3xl text-center">
          <Eyebrow>{eyebrow}</Eyebrow>
          <blockquote
            style={{ fontFamily: 'var(--bc-font-display)' }}
            className="mt-6 text-2xl font-medium leading-snug sm:text-4xl"
          >
            &ldquo;{lead.quote}&rdquo;
          </blockquote>
          <p className="mt-6 text-sm font-semibold">{lead.author}</p>
          <p style={{ color: 'var(--bc-fg-muted)' }} className="text-xs">
            {lead.role}
          </p>
        </div>
      </Section>
    );
  }

  if (layout === 'testimonials-strip') {
    return (
      <Section>
        <Eyebrow>{eyebrow}</Eyebrow>
        <SectionTitle className="mt-2">{heading}</SectionTitle>
        <div className="mt-8 divide-y divide-[var(--bc-border)] border-y border-[var(--bc-border)]">
          {quotes.map((q, idx) => (
            <div key={idx} className="grid gap-4 py-5 md:grid-cols-12 md:items-center">
              <div style={{ color: 'var(--bc-accent)' }} className="text-xs font-semibold md:col-span-2">
                {'★'.repeat(q.rating || 5)}
              </div>
              <p className="text-sm leading-relaxed md:col-span-7">&ldquo;{q.quote}&rdquo;</p>
              <div className="text-xs md:col-span-3 md:text-right">
                <div className="font-semibold">{q.author}</div>
                <div style={{ color: 'var(--bc-fg-muted)' }}>{q.role}</div>
              </div>
            </div>
          ))}
        </div>
      </Section>
    );
  }

  return (
    <Section muted>
      <Eyebrow>{eyebrow}</Eyebrow>
      <SectionTitle className="mt-3">{heading}</SectionTitle>
      <div className="mt-10 grid gap-5 md:grid-cols-2">
        {quotes.map((q, idx) => (
          <Card key={idx}>
            <div style={{ color: 'var(--bc-accent)' }} className="text-xs tracking-wider">
              {'★'.repeat(q.rating || 5)}
            </div>
            <p className="mt-4 text-base leading-relaxed">&ldquo;{q.quote}&rdquo;</p>
            <div className="mt-5 border-t border-[var(--bc-border)] pt-4 text-xs">
              <div className="font-semibold">{q.author}</div>
              <div style={{ color: 'var(--bc-fg-muted)' }}>{q.role}</div>
            </div>
          </Card>
        ))}
      </div>
    </Section>
  );
}

export function TeamBlock({ layout = 'team-grid', data = {} }) {
  const { eyebrow, heading, members = [] } = data;

  if (layout === 'team-compact') {
    return (
      <Section>
        <Eyebrow>{eyebrow}</Eyebrow>
        <SectionTitle className="mt-2">{heading}</SectionTitle>
        <div className="mt-8 divide-y divide-[var(--bc-border)] border-y border-[var(--bc-border)]">
          {members.map((m, idx) => (
            <div key={idx} className="flex flex-wrap items-center justify-between gap-4 py-4">
              <div>
                <div className="text-base font-semibold">{m.name}</div>
                <div style={{ color: 'var(--bc-fg-muted)' }} className="text-xs">
                  {m.role}
                </div>
              </div>
              <p style={{ color: 'var(--bc-fg-muted)' }} className="max-w-md text-sm">
                {m.bio}
              </p>
            </div>
          ))}
        </div>
      </Section>
    );
  }

  if (layout === 'team-profiles') {
    return (
      <Section>
        <Eyebrow>{eyebrow}</Eyebrow>
        <SectionTitle className="mt-2">{heading}</SectionTitle>
        <div className="mt-10 space-y-6">
          {members.map((m, idx) => (
            <Card key={idx} className="grid items-center gap-6 md:grid-cols-12">
              <div className="md:col-span-3">
                <MediaFrame url={m.imageUrl} alt={m.name} aspect="1 / 1" label={m.name} />
              </div>
              <div className="md:col-span-9">
                <h3 style={{ fontFamily: 'var(--bc-font-display)' }} className="text-xl font-semibold">
                  {m.name}
                </h3>
                <p style={{ color: 'var(--bc-accent)' }} className="mt-1 text-xs font-medium uppercase tracking-wider">
                  {m.role}
                </p>
                <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-3 text-sm leading-relaxed">
                  {m.bio}
                </p>
              </div>
            </Card>
          ))}
        </div>
      </Section>
    );
  }

  return (
    <Section>
      <Eyebrow>{eyebrow}</Eyebrow>
      <SectionTitle className="mt-3">{heading}</SectionTitle>
      <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {members.map((m, idx) => (
          <Card key={idx} className="!p-0 overflow-hidden">
            <MediaFrame url={m.imageUrl} alt={m.name} aspect="4 / 3" label={m.name} />
            <div className="p-5">
              <h3 style={{ fontFamily: 'var(--bc-font-display)' }} className="text-lg font-semibold">
                {m.name}
              </h3>
              <p style={{ color: 'var(--bc-accent)' }} className="mt-0.5 text-xs font-medium">
                {m.role}
              </p>
              <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-2 text-sm leading-relaxed">
                {m.bio}
              </p>
            </div>
          </Card>
        ))}
      </div>
    </Section>
  );
}

export function PricingBlock({ layout = 'pricing-cards', data = {} }) {
  const { eyebrow, heading, description, tiers = [] } = data;

  if (layout === 'pricing-minimal') {
    return (
      <Section>
        <Eyebrow>{eyebrow}</Eyebrow>
        <SectionTitle className="mt-2">{heading}</SectionTitle>
        <div className="mt-8 divide-y divide-[var(--bc-border)] border-y border-[var(--bc-border)]">
          {tiers.map((t, idx) => (
            <div key={idx} className="grid items-center gap-4 py-6 md:grid-cols-12">
              <div className="md:col-span-4">
                <h3 style={{ fontFamily: 'var(--bc-font-display)' }} className="text-xl font-semibold">
                  {t.name}
                </h3>
                <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-1 text-sm">
                  {t.description}
                </p>
              </div>
              <div className="md:col-span-5">
                <ul style={{ color: 'var(--bc-fg-muted)' }} className="space-y-1 text-sm">
                  {(t.features || []).map((f, i) => (
                    <li key={i}>• {f}</li>
                  ))}
                </ul>
              </div>
              <div className="flex items-center justify-between gap-4 md:col-span-3 md:justify-end">
                <div className="text-right">
                  <div style={{ fontFamily: 'var(--bc-font-display)' }} className="text-2xl font-semibold">
                    {t.price}
                  </div>
                  <div style={{ color: 'var(--bc-fg-muted)' }} className="text-xs">
                    {t.period}
                  </div>
                </div>
                <ActionButton href={t.ctaHref || '/contact'} variant={t.featured ? 'primary' : 'outline'}>
                  {t.ctaLabel || 'Enquire'}
                </ActionButton>
              </div>
            </div>
          ))}
        </div>
      </Section>
    );
  }

  if (layout === 'pricing-comparison') {
    return (
      <Section muted>
        <Eyebrow>{eyebrow}</Eyebrow>
        <SectionTitle className="mt-2">{heading}</SectionTitle>
        {description ? (
          <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-2 text-sm">
            {description}
          </p>
        ) : null}
        <div className="mt-8 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--bc-border)]">
                <th className="py-3 pr-4 font-semibold">Package</th>
                <th className="py-3 pr-4 font-semibold">Price</th>
                <th className="py-3 pr-4 font-semibold">Included</th>
                <th className="py-3 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--bc-border)]">
              {tiers.map((t, idx) => (
                <tr key={idx}>
                  <td className="py-4 pr-4 font-semibold">{t.name}</td>
                  <td className="py-4 pr-4">
                    {t.price} <span style={{ color: 'var(--bc-fg-muted)' }} className="text-xs">{t.period}</span>
                  </td>
                  <td style={{ color: 'var(--bc-fg-muted)' }} className="py-4 pr-4">
                    {(t.features || []).join(' · ')}
                  </td>
                  <td className="py-4 text-right">
                    <ActionButton href={t.ctaHref || '/contact'} variant={t.featured ? 'primary' : 'outline'} className="!px-3.5 !py-1.5 !text-xs">
                      {t.ctaLabel || 'Select'}
                    </ActionButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    );
  }

  return (
    <Section>
      <div className="max-w-2xl">
        <Eyebrow>{eyebrow}</Eyebrow>
        <SectionTitle className="mt-3">{heading}</SectionTitle>
        {description ? (
          <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-3 text-base">
            {description}
          </p>
        ) : null}
      </div>
      <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {tiers.map((t, idx) => (
          <Card
            key={idx}
            elevated={Boolean(t.featured)}
            style={t.featured ? { borderColor: 'var(--bc-accent)' } : {}}
            className="flex flex-col justify-between"
          >
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <h3 style={{ fontFamily: 'var(--bc-font-display)' }} className="text-xl font-semibold">
                  {t.name}
                </h3>
                {t.featured ? (
                  <span style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-accent)' }} className="text-[11px] uppercase tracking-wider">
                    Recommended
                  </span>
                ) : null}
              </div>
              <div className="mt-4 flex items-baseline gap-1.5">
                <span style={{ fontFamily: 'var(--bc-font-display)' }} className="text-4xl font-semibold">
                  {t.price}
                </span>
                <span style={{ color: 'var(--bc-fg-muted)' }} className="text-xs">
                  {t.period}
                </span>
              </div>
              <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-2 text-sm">
                {t.description}
              </p>
              <ul className="mt-6 space-y-2 border-t border-[var(--bc-border)] pt-5 text-sm">
                {(t.features || []).map((f, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span style={{ color: 'var(--bc-accent)' }}>✓</span>
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="mt-8">
              <ActionButton href={t.ctaHref || '/contact'} variant={t.featured ? 'primary' : 'outline'} className="w-full">
                {t.ctaLabel || 'Choose Package'}
              </ActionButton>
            </div>
          </Card>
        ))}
      </div>
    </Section>
  );
}

export function FaqBlock({ layout = 'faq-accordion', data = {} }) {
  const { eyebrow, heading, items = [] } = data;
  const [openIdx, setOpenIdx] = useState(0);

  if (layout === 'faq-grid') {
    return (
      <Section muted>
        <Eyebrow>{eyebrow}</Eyebrow>
        <SectionTitle className="mt-3">{heading}</SectionTitle>
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          {items.map((item, idx) => (
            <Card key={idx}>
              <h3 className="text-base font-semibold">{item.question}</h3>
              <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-2 text-sm leading-relaxed">
                {item.answer}
              </p>
            </Card>
          ))}
        </div>
      </Section>
    );
  }

  const list = (
    <div className="divide-y divide-[var(--bc-border)] border-y border-[var(--bc-border)]">
      {items.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div key={idx} className="py-4">
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? -1 : idx)}
              className="flex w-full cursor-pointer items-center justify-between gap-4 text-left text-base font-semibold"
            >
              <span>{item.question}</span>
              <span style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-accent)' }} className="text-sm">
                {isOpen ? '−' : '+'}
              </span>
            </button>
            {isOpen ? (
              <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-3 text-sm leading-relaxed">
                {item.answer}
              </p>
            ) : null}
          </div>
        );
      })}
    </div>
  );

  if (layout === 'faq-split') {
    return (
      <Section>
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <Eyebrow>{eyebrow}</Eyebrow>
            <SectionTitle className="mt-3">{heading}</SectionTitle>
          </div>
          <div className="lg:col-span-8">{list}</div>
        </div>
      </Section>
    );
  }

  return (
    <Section>
      <div className="mx-auto max-w-3xl">
        <Eyebrow>{eyebrow}</Eyebrow>
        <SectionTitle className="mt-3">{heading}</SectionTitle>
        <div className="mt-8">{list}</div>
      </div>
    </Section>
  );
}

export function CtaBlock({ layout = 'cta-band', data = {} }) {
  const { eyebrow, heading, description, primaryCtaLabel, primaryCtaHref, secondaryCtaLabel, secondaryCtaHref } = data;

  if (layout === 'cta-split') {
    return (
      <Section>
        <Card elevated className="flex flex-wrap items-center justify-between gap-6 p-8">
          <div className="max-w-xl">
            <Eyebrow>{eyebrow}</Eyebrow>
            <SectionTitle className="mt-2">{heading}</SectionTitle>
            {description ? (
              <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-2 text-sm leading-relaxed">
                {description}
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-3">
            {primaryCtaLabel ? (
              <ActionButton href={primaryCtaHref || '/contact'} variant="primary">
                {primaryCtaLabel}
              </ActionButton>
            ) : null}
            {secondaryCtaLabel ? (
              <ActionButton href={secondaryCtaHref || '/about'} variant="outline">
                {secondaryCtaLabel}
              </ActionButton>
            ) : null}
          </div>
        </Card>
      </Section>
    );
  }

  if (layout === 'cta-card') {
    return (
      <Section muted>
        <Card elevated className="mx-auto max-w-3xl p-10 text-center">
          <Eyebrow>{eyebrow}</Eyebrow>
          <SectionTitle className="mt-3">{heading}</SectionTitle>
          {description ? (
            <p style={{ color: 'var(--bc-fg-muted)' }} className="mx-auto mt-3 max-w-xl text-sm leading-relaxed">
              {description}
            </p>
          ) : null}
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            {primaryCtaLabel ? (
              <ActionButton href={primaryCtaHref || '/contact'} variant="primary">
                {primaryCtaLabel}
              </ActionButton>
            ) : null}
          </div>
        </Card>
      </Section>
    );
  }

  return (
    <Section inverted>
      <div className="flex flex-wrap items-center justify-between gap-6">
        <div className="max-w-2xl">
          <Eyebrow inverted>{eyebrow}</Eyebrow>
          <SectionTitle className="mt-3">{heading}</SectionTitle>
          {description ? <p className="mt-3 text-base opacity-80">{description}</p> : null}
        </div>
        <div className="flex flex-wrap gap-3">
          {primaryCtaLabel ? (
            <ActionButton href={primaryCtaHref || '/contact'} variant="accent">
              {primaryCtaLabel}
            </ActionButton>
          ) : null}
        </div>
      </div>
    </Section>
  );
}

export function NewsletterBlock({ layout = 'newsletter-inline', data = {}, previewMode = false }) {
  const { eyebrow, heading, description, buttonLabel = 'Subscribe', benefits = [] } = data;
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!email.trim()) return;
    if (previewMode) {
      setStatus({ ok: true, message: 'Preview mode: subscription captured.' });
      setEmail('');
      return;
    }
    try {
      const res = await fetch('/api/public/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      if (!res.ok) throw new Error('Failed to subscribe');
      setStatus({ ok: true, message: 'Thanks — you are subscribed.' });
      setEmail('');
    } catch {
      setStatus({ ok: false, message: 'Could not subscribe right now. Please try again.' });
    }
  }

  const form = (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
      <input
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@example.co.uk"
        style={{
          backgroundColor: 'var(--bc-bg)',
          color: 'var(--bc-fg)',
          border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
          borderRadius: 'var(--bc-radius-sm, 6px)'
        }}
        className="flex-1 px-3.5 py-2.5 text-sm outline-none"
      />
      <ActionButton type="submit" variant="primary">
        {buttonLabel}
      </ActionButton>
    </form>
  );

  if (layout === 'newsletter-split') {
    return (
      <Section muted>
        <div className="grid items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <Eyebrow>{eyebrow}</Eyebrow>
            <SectionTitle className="mt-2">{heading}</SectionTitle>
            {description ? (
              <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-2 text-sm">
                {description}
              </p>
            ) : null}
            <ul className="mt-4 space-y-1.5 text-sm">
              {benefits.map((b, i) => (
                <li key={i}>✓ {b}</li>
              ))}
            </ul>
          </div>
          <Card className="lg:col-span-6">
            {form}
            {status ? <p className="mt-3 text-xs">{status.message}</p> : null}
          </Card>
        </div>
      </Section>
    );
  }

  if (layout === 'newsletter-card') {
    return (
      <Section>
        <Card elevated className="mx-auto max-w-2xl p-8 text-center">
          <Eyebrow>{eyebrow}</Eyebrow>
          <SectionTitle className="mt-2">{heading}</SectionTitle>
          {description ? (
            <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-2 text-sm">
              {description}
            </p>
          ) : null}
          <div className="mt-6">{form}</div>
          {status ? <p className="mt-3 text-xs">{status.message}</p> : null}
        </Card>
      </Section>
    );
  }

  return (
    <Section muted>
      <div className="grid items-center gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <Eyebrow>{eyebrow}</Eyebrow>
          <h2 style={{ fontFamily: 'var(--bc-font-display)' }} className="mt-2 text-2xl font-semibold">
            {heading}
          </h2>
          {description ? (
            <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-1 text-sm">
              {description}
            </p>
          ) : null}
        </div>
        <div className="lg:col-span-6">
          {form}
          {status ? <p className="mt-2 text-xs">{status.message}</p> : null}
        </div>
      </div>
    </Section>
  );
}
