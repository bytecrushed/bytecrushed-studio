'use client';

import React, { useMemo, useState } from 'react';
import {
  ActionButton,
  Badge,
  Card,
  DisplayTitle,
  Eyebrow,
  InputField,
  MediaFrame,
  Section,
  SectionTitle
} from './ui.jsx';

function CheckIcon({ className = 'h-3.5 w-3.5' }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.1" className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 10.5l3.5 3.5 7.5-8" />
    </svg>
  );
}

function DashIcon({ className = 'h-3.5 w-3.5' }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" className={className}>
      <path strokeLinecap="round" d="M5.5 10h9" />
    </svg>
  );
}

function ArrowRightIcon({ className = 'h-4 w-4' }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 10h12m-4.5-4.5L16 10l-4.5 4.5" />
    </svg>
  );
}

function StarRow({ rating = 5, size = 'h-3.5 w-3.5' }) {
  const count = Math.max(1, Math.min(5, Math.round(Number(rating) || 5)));
  return (
    <div className="inline-flex items-center gap-0.5" aria-label={`${count} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <svg
          key={star}
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill={star <= count ? 'currentColor' : 'none'}
          stroke="currentColor"
          strokeWidth="1.4"
          style={{ color: star <= count ? 'var(--bc-accent)' : 'var(--bc-border)' }}
          className={size}
        >
          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.957a1 1 0 00.95.69h4.162c.969 0 1.371 1.24.588 1.81l-3.367 2.447a1 1 0 00-.364 1.118l1.287 3.957c.3.921-.755 1.688-1.54 1.118l-3.367-2.447a1 1 0 00-1.176 0l-3.367 2.447c-.784.57-1.838-.197-1.539-1.118l1.286-3.957a1 1 0 00-.364-1.118L2.063 9.384c-.783-.57-.38-1.81.588-1.81h4.162a1 1 0 00.95-.69l1.286-3.957z" />
        </svg>
      ))}
    </div>
  );
}

function getInitials(name = '') {
  return String(name)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'UK';
}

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
    imageAlt,
    highlights = []
  } = data;

  const trustHighlights = Array.isArray(highlights) && highlights.length > 0 ? highlights : [];

  const actions = (
    <div className="mt-8 flex flex-wrap items-center gap-3">
      {primaryCtaLabel ? (
        <ActionButton href={primaryCtaHref || '/contact'} variant="primary">
          <span>{primaryCtaLabel}</span>
          <ArrowRightIcon className="h-3.5 w-3.5" />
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
          {eyebrow ? (
            <div className="mb-5 flex justify-center">
              <Badge variant="outline">{eyebrow}</Badge>
            </div>
          ) : null}
          <DisplayTitle>{heading}</DisplayTitle>
          {subheading ? (
            <p
              style={{ color: 'var(--bc-fg-muted)' }}
              className="mx-auto mt-6 max-w-2xl text-base leading-relaxed sm:text-lg"
            >
              {subheading}
            </p>
          ) : null}
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {primaryCtaLabel ? (
              <ActionButton href={primaryCtaHref || '/contact'} variant="primary">
                <span>{primaryCtaLabel}</span>
                <ArrowRightIcon className="h-3.5 w-3.5" />
              </ActionButton>
            ) : null}
            {secondaryCtaLabel ? (
              <ActionButton href={secondaryCtaHref || '/about'} variant="outline">
                {secondaryCtaLabel}
              </ActionButton>
            ) : null}
          </div>
          {trustHighlights.length > 0 ? (
            <div
              style={{ borderColor: 'var(--bc-border)', color: 'var(--bc-fg-muted)' }}
              className="mt-10 flex flex-wrap items-center justify-center gap-x-7 gap-y-2 border-t pt-6 text-xs"
            >
              {trustHighlights.map((item, idx) => (
                <span key={idx} className="inline-flex items-center gap-1.5">
                  <span style={{ color: 'var(--bc-accent)' }}>
                    <CheckIcon className="h-3.5 w-3.5" />
                  </span>
                  <span>{item}</span>
                </span>
              ))}
            </div>
          ) : null}
        </div>
        {imageUrl ? (
          <div className="mt-12">
            <MediaFrame
              url={imageUrl}
              alt={imageAlt || heading}
              aspect="21 / 9"
              label={imageAlt || 'Studio showcase'}
            />
          </div>
        ) : null}
      </Section>
    );
  }

  if (layout === 'hero-editorial') {
    return (
      <Section>
        <div
          style={{ borderColor: 'var(--bc-border)' }}
          className="flex flex-wrap items-center justify-between gap-3 border-b pb-4"
        >
          <Eyebrow>{eyebrow || 'Featured Studio'}</Eyebrow>
          <span
            style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-fg-muted)' }}
            className="text-[11px] uppercase tracking-[0.14em]"
          >
            {imageAlt || 'United Kingdom'}
          </span>
        </div>

        <DisplayTitle className="mt-7 max-w-5xl sm:text-7xl">{heading}</DisplayTitle>

        <div
          style={{ borderColor: 'var(--bc-border)' }}
          className="mt-10 grid gap-8 border-t pt-8 md:grid-cols-12 md:items-end"
        >
          <div className="md:col-span-7">
            {subheading ? (
              <p style={{ color: 'var(--bc-fg-muted)' }} className="max-w-xl text-base leading-relaxed sm:text-lg">
                {subheading}
              </p>
            ) : null}
            {trustHighlights.length > 0 ? (
              <div className="mt-5 flex flex-wrap gap-2">
                {trustHighlights.map((item, idx) => (
                  <Badge key={idx} variant="muted">
                    {item}
                  </Badge>
                ))}
              </div>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-3 md:col-span-5 md:justify-end">
            {primaryCtaLabel ? (
              <ActionButton href={primaryCtaHref || '/contact'} variant="primary">
                <span>{primaryCtaLabel}</span>
                <ArrowRightIcon className="h-3.5 w-3.5" />
              </ActionButton>
            ) : null}
            {secondaryCtaLabel ? (
              <ActionButton href={secondaryCtaHref || '/about'} variant="outline">
                {secondaryCtaLabel}
              </ActionButton>
            ) : null}
          </div>
        </div>

        {imageUrl ? (
          <div className="mt-10">
            <MediaFrame url={imageUrl} alt={imageAlt || heading} aspect="21 / 9" label={imageAlt || 'Editorial frame'} />
          </div>
        ) : null}
      </Section>
    );
  }

  if (layout === 'hero-fullbleed') {
    return (
      <Section className="!py-10 sm:!py-14">
        <div
          style={{
            borderRadius: 'var(--bc-radius-lg, 12px)',
            border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
            backgroundColor: 'var(--bc-primary)',
            color: imageUrl ? '#ffffff' : 'var(--bc-primary-fg)',
            boxShadow: 'var(--bc-shadow-md, none)'
          }}
          className="relative overflow-hidden"
        >
          {imageUrl ? (
            <>
              <img
                src={imageUrl}
                alt={imageAlt || heading || 'Featured showcase'}
                className="absolute inset-0 h-full w-full object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/15"
              />
            </>
          ) : null}

          <div className="relative z-10 flex min-h-[26rem] flex-col justify-end p-7 sm:min-h-[32rem] sm:p-12 lg:p-16">
            <div className="max-w-3xl">
              {eyebrow ? (
                <p
                  style={{ fontFamily: 'var(--bc-font-mono)' }}
                  className="text-[11px] font-medium uppercase tracking-[0.16em] opacity-85"
                >
                  {eyebrow}
                </p>
              ) : null}
              <h1
                style={{
                  fontFamily: 'var(--bc-font-display)',
                  letterSpacing: 'var(--bc-display-tracking, -0.025em)'
                }}
                className="mt-3 text-4xl font-semibold leading-[1.04] sm:text-6xl"
              >
                {heading}
              </h1>
              {subheading ? (
                <p className="mt-5 max-w-xl text-base leading-relaxed opacity-85 sm:text-lg">
                  {subheading}
                </p>
              ) : null}
              <div className="mt-8 flex flex-wrap items-center gap-3">
                {primaryCtaLabel ? (
                  <ActionButton href={primaryCtaHref || '/contact'} variant="accent">
                    <span>{primaryCtaLabel}</span>
                    <ArrowRightIcon className="h-3.5 w-3.5" />
                  </ActionButton>
                ) : null}
                {secondaryCtaLabel ? (
                  <a
                    href={secondaryCtaHref || '/about'}
                    style={{
                      borderRadius: 'var(--bc-radius-sm, 6px)',
                      color: imageUrl ? '#ffffff' : 'var(--bc-primary-fg)',
                      border: imageUrl ? '1px solid rgba(255,255,255,0.45)' : '1px solid currentColor'
                    }}
                    className="inline-flex items-center justify-center px-5 py-2.5 text-sm font-semibold transition-opacity hover:opacity-80"
                  >
                    {secondaryCtaLabel}
                  </a>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </Section>
    );
  }

  return (
    <Section>
      <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-6">
          {eyebrow ? (
            <div className="mb-4">
              <Badge variant="outline">{eyebrow}</Badge>
            </div>
          ) : null}
          <DisplayTitle>{heading}</DisplayTitle>
          {subheading ? (
            <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-5 max-w-xl text-base leading-relaxed sm:text-lg">
              {subheading}
            </p>
          ) : null}
          {actions}
          {trustHighlights.length > 0 ? (
            <div
              style={{ borderColor: 'var(--bc-border)', color: 'var(--bc-fg-muted)' }}
              className="mt-8 flex flex-wrap gap-x-6 gap-y-2 border-t pt-5 text-xs"
            >
              {trustHighlights.map((item, idx) => (
                <span key={idx} className="inline-flex items-center gap-1.5">
                  <span style={{ color: 'var(--bc-accent)' }}>
                    <CheckIcon className="h-3.5 w-3.5" />
                  </span>
                  <span>{item}</span>
                </span>
              ))}
            </div>
          ) : null}
        </div>
        <div className="lg:col-span-6">
          <div className="relative">
            <MediaFrame
              url={imageUrl}
              alt={imageAlt || heading}
              aspect="4 / 3"
              label={imageAlt || 'Featured photograph'}
            />
            {imageAlt ? (
              <div
                style={{
                  backgroundColor: 'var(--bc-surface)',
                  border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
                  borderRadius: 'var(--bc-radius-sm, 6px)',
                  fontFamily: 'var(--bc-font-mono)',
                  color: 'var(--bc-fg-muted)'
                }}
                className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 text-[11px]"
              >
                <span
                  style={{ backgroundColor: 'var(--bc-accent)' }}
                  className="h-1.5 w-1.5 rounded-full"
                />
                <span>{imageAlt}</span>
              </div>
            ) : null}
          </div>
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
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <div className="lg:sticky lg:top-24">
              <Eyebrow>{eyebrow}</Eyebrow>
              <SectionTitle className="mt-3">{heading}</SectionTitle>
              {description ? (
                <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-4 text-sm leading-relaxed">
                  {description}
                </p>
              ) : null}
            </div>
          </div>

          <div
            style={{ borderColor: 'var(--bc-border)' }}
            className="divide-y divide-[var(--bc-border)] border-y lg:col-span-8"
          >
            {items.map((item, idx) => (
              <div
                key={idx}
                className="group grid gap-3 py-6 transition-colors sm:grid-cols-12 sm:items-baseline"
              >
                <div className="flex items-center gap-3 sm:col-span-2">
                  <span
                    style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-accent)' }}
                    className="text-xs font-semibold"
                  >
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                </div>
                <div className="sm:col-span-4">
                  <h3
                    style={{ fontFamily: 'var(--bc-font-display)' }}
                    className="text-lg font-semibold leading-snug sm:text-xl"
                  >
                    {item.title}
                  </h3>
                  {item.meta ? (
                    <span
                      style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-fg-muted)' }}
                      className="mt-1 block text-[11px]"
                    >
                      {item.meta}
                    </span>
                  ) : null}
                </div>
                <p
                  style={{ color: 'var(--bc-fg-muted)' }}
                  className="text-sm leading-relaxed sm:col-span-6"
                >
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </Section>
    );
  }

  if (layout === 'features-bento') {
    const lead = items[0];
    const sideItems = items.slice(1, 3);
    const extraItems = items.slice(3);

    return (
      <Section>
        {header}
        <div className="mt-10 grid gap-5 lg:grid-cols-12">
          {lead ? (
            <div
              style={{
                backgroundColor: 'var(--bc-primary)',
                color: 'var(--bc-primary-fg)',
                border: 'var(--bc-border-w, 1px) solid var(--bc-primary)',
                borderRadius: 'var(--bc-radius-lg, 12px)',
                boxShadow: 'var(--bc-shadow-md, none)'
              }}
              className="flex flex-col justify-between p-7 sm:p-9 lg:col-span-7"
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span
                    style={{ fontFamily: 'var(--bc-font-mono)' }}
                    className="text-xs font-medium uppercase tracking-[0.14em] opacity-75"
                  >
                    01 · Core Highlight
                  </span>
                  {lead.meta ? (
                    <span
                      style={{
                        border: '1px solid currentColor',
                        borderRadius: 'var(--bc-radius-pill, 9999px)',
                        fontFamily: 'var(--bc-font-mono)'
                      }}
                      className="px-2.5 py-0.5 text-[11px] opacity-85"
                    >
                      {lead.meta}
                    </span>
                  ) : null}
                </div>
                <h3
                  style={{ fontFamily: 'var(--bc-font-display)', letterSpacing: 'var(--bc-display-tracking, -0.02em)' }}
                  className="mt-6 text-2xl font-semibold leading-tight sm:text-3xl"
                >
                  {lead.title}
                </h3>
                <p className="mt-3 max-w-lg text-sm leading-relaxed opacity-85 sm:text-base">
                  {lead.description}
                </p>
              </div>
              <div
                style={{ borderColor: 'rgba(255,255,255,0.18)', fontFamily: 'var(--bc-font-mono)' }}
                className="mt-8 flex items-center justify-between border-t pt-4 text-xs opacity-80"
              >
                <span>Standard across every commission</span>
                <ArrowRightIcon className="h-4 w-4" />
              </div>
            </div>
          ) : null}

          {sideItems.length > 0 ? (
            <div className="grid gap-5 lg:col-span-5">
              {sideItems.map((item, idx) => (
                <Card key={idx} className="flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        style={{
                          fontFamily: 'var(--bc-font-mono)',
                          color: 'var(--bc-accent)',
                          backgroundColor: 'var(--bc-surface-muted)',
                          border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
                          borderRadius: 'var(--bc-radius-sm, 6px)'
                        }}
                        className="inline-flex h-7 w-7 items-center justify-center text-[11px] font-semibold"
                      >
                        {String(idx + 2).padStart(2, '0')}
                      </span>
                      {item.meta ? <Badge variant="outline">{item.meta}</Badge> : null}
                    </div>
                    <h3 style={{ fontFamily: 'var(--bc-font-display)' }} className="mt-4 text-xl font-semibold">
                      {item.title}
                    </h3>
                    <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-2 text-sm leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </Card>
              ))}
            </div>
          ) : null}
        </div>

        {extraItems.length > 0 ? (
          <div
            className={`mt-5 grid gap-5 ${
              extraItems.length === 1
                ? 'grid-cols-1'
                : extraItems.length === 2
                  ? 'sm:grid-cols-2'
                  : 'sm:grid-cols-2 lg:grid-cols-3'
            }`}
          >
            {extraItems.map((item, idx) => (
              <Card key={idx}>
                <span style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-accent)' }} className="text-xs font-semibold">
                  {String(idx + 4).padStart(2, '0')}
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
        ) : null}
      </Section>
    );
  }

  return (
    <Section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        {header}
        <span
          style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-fg-muted)' }}
          className="text-xs"
        >
          {items.length} core capabilities
        </span>
      </div>

      <div
        style={{
          backgroundColor: 'var(--bc-border)',
          border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
          borderRadius: 'var(--bc-radius-lg, 12px)'
        }}
        className={`mt-10 grid gap-px overflow-hidden ${
          items.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3'
        }`}
      >
        {items.map((item, idx) => (
          <div
            key={idx}
            style={{ backgroundColor: 'var(--bc-surface)', color: 'var(--bc-fg)' }}
            className="flex flex-col justify-between p-6 sm:p-7"
          >
            <div>
              <div className="flex items-center justify-between gap-3">
                <span
                  style={{
                    fontFamily: 'var(--bc-font-mono)',
                    color: 'var(--bc-accent)',
                    backgroundColor: 'var(--bc-surface-muted)',
                    border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
                    borderRadius: 'var(--bc-radius-sm, 6px)'
                  }}
                  className="inline-flex h-8 w-8 items-center justify-center text-xs font-semibold"
                >
                  {String(idx + 1).padStart(2, '0')}
                </span>
                {item.meta ? <Badge variant="outline">{item.meta}</Badge> : null}
              </div>
              <h3 style={{ fontFamily: 'var(--bc-font-display)' }} className="mt-5 text-lg font-semibold">
                {item.title}
              </h3>
              <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-2 text-sm leading-relaxed">
                {item.description}
              </p>
            </div>
          </div>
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
  const [activeIndex, setActiveIndex] = useState(0);

  const avgRating = useMemo(() => {
    if (!quotes.length) return '5.0';
    const sum = quotes.reduce((acc, q) => acc + (Number(q.rating) || 5), 0);
    return (sum / quotes.length).toFixed(1);
  }, [quotes]);

  if (layout === 'testimonials-featured' && quotes.length > 0) {
    const safeIdx = activeIndex % quotes.length;
    const lead = quotes[safeIdx] || quotes[0];

    return (
      <Section muted>
        <div className="mx-auto max-w-4xl">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Eyebrow>{eyebrow}</Eyebrow>
            <div className="flex items-center gap-2">
              <StarRow rating={lead.rating || 5} />
              <span
                style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-fg-muted)' }}
                className="text-xs"
              >
                {String(safeIdx + 1).padStart(2, '0')} / {String(quotes.length).padStart(2, '0')}
              </span>
            </div>
          </div>

          <blockquote
            style={{
              fontFamily: 'var(--bc-font-display)',
              letterSpacing: 'var(--bc-display-tracking, -0.02em)'
            }}
            className="mt-7 text-2xl font-medium leading-[1.22] sm:text-4xl"
          >
            &ldquo;{lead.quote}&rdquo;
          </blockquote>

          <div
            style={{ borderColor: 'var(--bc-border)' }}
            className="mt-8 flex flex-wrap items-center justify-between gap-6 border-t pt-6"
          >
            <div className="flex items-center gap-3.5">
              <span
                style={{
                  backgroundColor: 'var(--bc-primary)',
                  color: 'var(--bc-primary-fg)',
                  fontFamily: 'var(--bc-font-mono)'
                }}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full text-xs font-semibold"
              >
                {getInitials(lead.author)}
              </span>
              <div>
                <div className="text-sm font-semibold">{lead.author}</div>
                <div style={{ color: 'var(--bc-fg-muted)' }} className="text-xs">
                  {lead.role}
                </div>
              </div>
            </div>

            {quotes.length > 1 ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveIndex((prev) => (prev - 1 + quotes.length) % quotes.length)}
                  aria-label="Previous testimonial"
                  style={{
                    backgroundColor: 'var(--bc-surface)',
                    border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
                    borderRadius: 'var(--bc-radius-sm, 6px)',
                    color: 'var(--bc-fg)'
                  }}
                  className="cursor-pointer px-3 py-1.5 text-xs font-medium transition-opacity hover:opacity-80"
                >
                  ← Prev
                </button>
                <button
                  type="button"
                  onClick={() => setActiveIndex((prev) => (prev + 1) % quotes.length)}
                  aria-label="Next testimonial"
                  style={{
                    backgroundColor: 'var(--bc-surface)',
                    border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
                    borderRadius: 'var(--bc-radius-sm, 6px)',
                    color: 'var(--bc-fg)'
                  }}
                  className="cursor-pointer px-3 py-1.5 text-xs font-medium transition-opacity hover:opacity-80"
                >
                  Next →
                </button>
              </div>
            ) : null}
          </div>

          {quotes.length > 1 ? (
            <div className="mt-6 flex flex-wrap gap-2">
              {quotes.map((q, idx) => {
                const isCurrent = idx === safeIdx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    style={{
                      backgroundColor: isCurrent ? 'var(--bc-primary)' : 'var(--bc-surface)',
                      color: isCurrent ? 'var(--bc-primary-fg)' : 'var(--bc-fg-muted)',
                      border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
                      borderRadius: 'var(--bc-radius-pill, 9999px)'
                    }}
                    className="cursor-pointer px-3 py-1 text-xs font-medium transition-opacity hover:opacity-85"
                  >
                    {q.author}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
      </Section>
    );
  }

  if (layout === 'testimonials-strip') {
    return (
      <Section>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Eyebrow>{eyebrow}</Eyebrow>
            <SectionTitle className="mt-2">{heading}</SectionTitle>
          </div>
          {quotes.length > 0 ? (
            <div
              style={{
                backgroundColor: 'var(--bc-surface-muted)',
                border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
                borderRadius: 'var(--bc-radius-pill, 9999px)'
              }}
              className="inline-flex items-center gap-2.5 px-3.5 py-1.5 text-xs"
            >
              <StarRow rating={5} size="h-3 w-3" />
              <span style={{ fontFamily: 'var(--bc-font-mono)' }} className="font-semibold">
                {avgRating} / 5
              </span>
              <span style={{ color: 'var(--bc-fg-muted)' }}>· {quotes.length} reviews</span>
            </div>
          ) : null}
        </div>

        <div
          style={{ borderColor: 'var(--bc-border)' }}
          className="mt-9 divide-y divide-[var(--bc-border)] border-y"
        >
          {quotes.map((q, idx) => (
            <div key={idx} className="grid gap-4 py-6 md:grid-cols-12 md:items-center">
              <div className="flex items-center gap-3 md:col-span-3">
                <span
                  style={{
                    backgroundColor: 'var(--bc-surface-muted)',
                    border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
                    fontFamily: 'var(--bc-font-mono)'
                  }}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold"
                >
                  {getInitials(q.author)}
                </span>
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold">{q.author}</div>
                  <div style={{ color: 'var(--bc-fg-muted)' }} className="truncate text-xs">
                    {q.role}
                  </div>
                </div>
              </div>

              <p className="text-sm leading-relaxed md:col-span-7">&ldquo;{q.quote}&rdquo;</p>

              <div className="flex items-center md:col-span-2 md:justify-end">
                <StarRow rating={q.rating || 5} />
              </div>
            </div>
          ))}
        </div>
      </Section>
    );
  }

  return (
    <Section muted>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Eyebrow>{eyebrow}</Eyebrow>
          <SectionTitle className="mt-3">{heading}</SectionTitle>
        </div>
        {quotes.length > 0 ? (
          <div className="flex items-center gap-2.5 text-xs">
            <StarRow rating={5} />
            <span style={{ fontFamily: 'var(--bc-font-mono)' }} className="font-semibold">
              {avgRating} average
            </span>
          </div>
        ) : null}
      </div>

      <div
        className={`mt-10 grid gap-5 ${
          quotes.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-2 lg:grid-cols-3'
        }`}
      >
        {quotes.map((q, idx) => (
          <Card key={idx} className="flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2">
                <StarRow rating={q.rating || 5} />
                <span
                  style={{ fontFamily: 'var(--bc-font-display)', color: 'var(--bc-accent)' }}
                  className="text-2xl leading-none opacity-40"
                  aria-hidden="true"
                >
                  &ldquo;
                </span>
              </div>
              <p className="mt-4 text-sm leading-relaxed sm:text-base">&ldquo;{q.quote}&rdquo;</p>
            </div>

            <div
              style={{ borderColor: 'var(--bc-border)' }}
              className="mt-6 flex items-center gap-3 border-t pt-4"
            >
              <span
                style={{
                  backgroundColor: 'var(--bc-surface-muted)',
                  border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
                  fontFamily: 'var(--bc-font-mono)'
                }}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold"
              >
                {getInitials(q.author)}
              </span>
              <div className="min-w-0 text-xs">
                <div className="truncate font-semibold">{q.author}</div>
                <div style={{ color: 'var(--bc-fg-muted)' }} className="truncate">
                  {q.role}
                </div>
              </div>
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
  const hasAnnualOption = useMemo(() => tiers.some((t) => Boolean(t.annualPrice)), [tiers]);
  const [annual, setAnnual] = useState(false);

  const billingToggle = hasAnnualOption ? (
    <div
      style={{
        backgroundColor: 'var(--bc-surface-muted)',
        border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
        borderRadius: 'var(--bc-radius-pill, 9999px)'
      }}
      className="inline-flex items-center p-1 text-xs font-medium"
      role="group"
      aria-label="Billing interval"
    >
      <button
        type="button"
        onClick={() => setAnnual(false)}
        style={{
          backgroundColor: !annual ? 'var(--bc-primary)' : 'transparent',
          color: !annual ? 'var(--bc-primary-fg)' : 'var(--bc-fg-muted)',
          borderRadius: 'var(--bc-radius-pill, 9999px)'
        }}
        className="cursor-pointer px-3.5 py-1.5 transition-opacity hover:opacity-85"
      >
        Monthly
      </button>
      <button
        type="button"
        onClick={() => setAnnual(true)}
        style={{
          backgroundColor: annual ? 'var(--bc-primary)' : 'transparent',
          color: annual ? 'var(--bc-primary-fg)' : 'var(--bc-fg-muted)',
          borderRadius: 'var(--bc-radius-pill, 9999px)'
        }}
        className="cursor-pointer px-3.5 py-1.5 transition-opacity hover:opacity-85"
      >
        Annual
      </button>
    </div>
  ) : null;

  const getPrice = (tier) => (annual && tier.annualPrice ? tier.annualPrice : tier.price);
  const getPeriod = (tier) => (annual && tier.annualPeriod ? tier.annualPeriod : tier.period);

  if (layout === 'pricing-minimal') {
    return (
      <Section>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <Eyebrow>{eyebrow}</Eyebrow>
            <SectionTitle className="mt-2">{heading}</SectionTitle>
            {description ? (
              <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-2 text-sm leading-relaxed">
                {description}
              </p>
            ) : null}
          </div>
          {billingToggle}
        </div>

        <div
          style={{ borderColor: 'var(--bc-border)' }}
          className="mt-10 divide-y divide-[var(--bc-border)] border-y"
        >
          {tiers.map((t, idx) => (
            <div key={idx} className="grid items-center gap-6 py-7 md:grid-cols-12">
              <div className="md:col-span-4">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 style={{ fontFamily: 'var(--bc-font-display)' }} className="text-xl font-semibold">
                    {t.name}
                  </h3>
                  {t.featured ? <Badge variant="accent">Recommended</Badge> : null}
                </div>
                <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-1.5 text-sm leading-relaxed">
                  {t.description}
                </p>
              </div>

              <div className="md:col-span-5">
                <ul className="grid gap-1.5 text-sm sm:grid-cols-2">
                  {(t.features || []).map((f, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span style={{ color: 'var(--bc-accent)' }} className="mt-0.5 shrink-0">
                        <CheckIcon className="h-3.5 w-3.5" />
                      </span>
                      <span style={{ color: 'var(--bc-fg-muted)' }}>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex items-center justify-between gap-5 md:col-span-3 md:justify-end">
                <div className="md:text-right">
                  <div
                    style={{ fontFamily: 'var(--bc-font-display)' }}
                    className="text-2xl font-semibold tabular-nums"
                  >
                    {getPrice(t)}
                  </div>
                  <div style={{ color: 'var(--bc-fg-muted)', fontFamily: 'var(--bc-font-mono)' }} className="text-[11px]">
                    {getPeriod(t)}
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
    const allFeatures = Array.from(
      new Set(tiers.flatMap((t) => (Array.isArray(t.features) ? t.features : [])))
    );

    return (
      <Section muted>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <Eyebrow>{eyebrow}</Eyebrow>
            <SectionTitle className="mt-2">{heading}</SectionTitle>
            {description ? (
              <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-2 text-sm leading-relaxed">
                {description}
              </p>
            ) : null}
          </div>
          {billingToggle}
        </div>

        <div
          style={{
            backgroundColor: 'var(--bc-surface)',
            border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
            borderRadius: 'var(--bc-radius-lg, 12px)',
            boxShadow: 'var(--bc-shadow-sm, none)'
          }}
          className="mt-10 overflow-x-auto"
        >
          <table className="w-full min-w-[600px] border-collapse text-left text-sm">
            <thead>
              <tr style={{ borderBottom: 'var(--bc-border-w, 1px) solid var(--bc-border)' }}>
                <th className="w-2/5 p-5 align-bottom">
                  <span
                    style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-fg-muted)' }}
                    className="text-[11px] font-medium uppercase tracking-[0.14em]"
                  >
                    Compare Deliverables
                  </span>
                </th>
                {tiers.map((t, idx) => (
                  <th
                    key={idx}
                    style={{
                      backgroundColor: t.featured ? 'var(--bc-surface-muted)' : 'transparent',
                      borderLeft: 'var(--bc-border-w, 1px) solid var(--bc-border)'
                    }}
                    className="p-5 align-top font-normal"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span style={{ fontFamily: 'var(--bc-font-display)' }} className="text-base font-semibold">
                        {t.name}
                      </span>
                      {t.featured ? <Badge variant="accent">Popular</Badge> : null}
                    </div>
                    <div className="mt-3 flex items-baseline gap-1.5">
                      <span
                        style={{ fontFamily: 'var(--bc-font-display)' }}
                        className="text-2xl font-semibold tabular-nums"
                      >
                        {getPrice(t)}
                      </span>
                      <span style={{ color: 'var(--bc-fg-muted)' }} className="text-xs">
                        {getPeriod(t)}
                      </span>
                    </div>
                    <div className="mt-4">
                      <ActionButton
                        href={t.ctaHref || '/contact'}
                        variant={t.featured ? 'primary' : 'outline'}
                        className="w-full !px-3 !py-1.5 !text-xs"
                      >
                        {t.ctaLabel || 'Select'}
                      </ActionButton>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--bc-border)]">
              {allFeatures.map((feature, fIdx) => (
                <tr key={fIdx}>
                  <td className="px-5 py-3.5 text-sm font-medium">{feature}</td>
                  {tiers.map((t, tIdx) => {
                    const included = (t.features || []).includes(feature);
                    return (
                      <td
                        key={tIdx}
                        style={{
                          backgroundColor: t.featured ? 'var(--bc-surface-muted)' : 'transparent',
                          borderLeft: 'var(--bc-border-w, 1px) solid var(--bc-border)'
                        }}
                        className="px-5 py-3.5 text-center"
                      >
                        {included ? (
                          <span
                            style={{
                              backgroundColor: 'var(--bc-accent)',
                              color: 'var(--bc-accent-fg)'
                            }}
                            className="inline-flex h-5 w-5 items-center justify-center rounded-full"
                            aria-label="Included"
                          >
                            <CheckIcon className="h-3 w-3" />
                          </span>
                        ) : (
                          <span
                            style={{ color: 'var(--bc-fg-muted)' }}
                            className="inline-flex opacity-40"
                            aria-label="Not included"
                          >
                            <DashIcon className="h-3.5 w-3.5" />
                          </span>
                        )}
                      </td>
                    );
                  })}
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
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <Eyebrow>{eyebrow}</Eyebrow>
          <SectionTitle className="mt-3">{heading}</SectionTitle>
          {description ? (
            <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-3 text-base leading-relaxed">
              {description}
            </p>
          ) : null}
        </div>
        {billingToggle}
      </div>

      <div
        className={`mt-10 grid gap-6 ${
          tiers.length === 2 ? 'mx-auto max-w-4xl md:grid-cols-2' : 'md:grid-cols-2 lg:grid-cols-3'
        }`}
      >
        {tiers.map((t, idx) => (
          <Card
            key={idx}
            elevated={Boolean(t.featured)}
            style={
              t.featured
                ? {
                    borderColor: 'var(--bc-accent)',
                    borderWidth: '2px'
                  }
                : {}
            }
            className="relative flex flex-col justify-between overflow-hidden"
          >
            {t.featured ? (
              <div
                aria-hidden="true"
                style={{ backgroundColor: 'var(--bc-accent)' }}
                className="absolute inset-x-0 top-0 h-1"
              />
            ) : null}

            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 style={{ fontFamily: 'var(--bc-font-display)' }} className="text-xl font-semibold">
                  {t.name}
                </h3>
                {t.featured ? <Badge variant="accent">Recommended</Badge> : null}
              </div>

              <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-2 min-h-[2.5rem] text-sm leading-relaxed">
                {t.description}
              </p>

              <div className="mt-5 flex items-baseline gap-2">
                <span
                  style={{ fontFamily: 'var(--bc-font-display)' }}
                  className="text-4xl font-semibold tracking-tight tabular-nums"
                >
                  {getPrice(t)}
                </span>
                <span
                  style={{ color: 'var(--bc-fg-muted)', fontFamily: 'var(--bc-font-mono)' }}
                  className="text-xs"
                >
                  {getPeriod(t)}
                </span>
              </div>

              <ul
                style={{ borderColor: 'var(--bc-border)' }}
                className="mt-6 space-y-2.5 border-t pt-5 text-sm"
              >
                {(t.features || []).map((f, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <span
                      style={{
                        backgroundColor: 'var(--bc-surface-muted)',
                        color: 'var(--bc-accent)',
                        border: 'var(--bc-border-w, 1px) solid var(--bc-border)'
                      }}
                      className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full"
                    >
                      <CheckIcon className="h-2.5 w-2.5" />
                    </span>
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8">
              <ActionButton
                href={t.ctaHref || '/contact'}
                variant={t.featured ? 'primary' : 'outline'}
                className="w-full"
              >
                <span>{t.ctaLabel || 'Choose Package'}</span>
                <ArrowRightIcon className="h-3.5 w-3.5" />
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
