'use client';

import React, { useState } from 'react';
import { ActionButton } from './ui.jsx';

export function SiteHeaderBlock({ layout = 'header-classic', site = {}, pages = [], onNavigate = null }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const brandName = site.businessName || site.name || 'Brand';
  const navPages = (pages || []).filter((p) => p.visible !== false);

  const handleLink = (e, slug) => {
    if (onNavigate) {
      e.preventDefault();
      onNavigate(slug);
      setMobileOpen(false);
    }
  };

  const renderLinks = () =>
    navPages.map((p) => {
      const href = p.slug === '/' ? '/' : `/${p.slug.replace(/^\/+/, '')}`;
      return (
        <a
          key={p.slug}
          href={href}
          onClick={(e) => handleLink(e, p.slug)}
          style={{ color: 'var(--bc-fg-muted)' }}
          className="text-sm font-medium transition-opacity hover:opacity-100"
        >
          {p.title}
        </a>
      );
    });

  return (
    <header
      style={{
        backgroundColor: 'var(--bc-bg)',
        color: 'var(--bc-fg)',
        borderBottom: 'var(--bc-border-w, 1px) solid var(--bc-border)'
      }}
      className="sticky top-0 z-20 w-full"
    >
      {layout === 'header-split' && (site.contactEmail || site.contactPhone) ? (
        <div
          style={{
            backgroundColor: 'var(--bc-surface-muted)',
            borderBottom: '1px solid var(--bc-border)',
            color: 'var(--bc-fg-muted)'
          }}
          className="px-5 py-1.5 text-xs"
        >
          <div className="mx-auto flex max-w-6xl justify-between gap-4">
            <span>{site.contactEmail || ''}</span>
            <span>{site.contactPhone || site.openingHours || ''}</span>
          </div>
        </div>
      ) : null}

      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        {layout === 'header-centered' ? (
          <div className="py-4 text-center">
            <a
              href="/"
              onClick={(e) => handleLink(e, '/')}
              style={{ fontFamily: 'var(--bc-font-display)' }}
              className="text-2xl font-semibold tracking-tight"
            >
              {brandName}
            </a>
            <nav className="mt-3 hidden flex-wrap justify-center gap-6 border-t border-[var(--bc-border)] pt-3 md:flex">
              {renderLinks()}
            </nav>
          </div>
        ) : (
          <div className="flex h-16 items-center justify-between gap-6">
            <a
              href="/"
              onClick={(e) => handleLink(e, '/')}
              style={{ fontFamily: 'var(--bc-font-display)' }}
              className="flex items-center gap-2 text-lg font-semibold tracking-tight"
            >
              <span
                style={{ backgroundColor: 'var(--bc-accent)', borderRadius: 'var(--bc-radius-sm, 3px)' }}
                className="inline-block h-2.5 w-2.5"
              />
              <span>{brandName}</span>
            </a>

            <nav className="hidden items-center gap-6 md:flex">{renderLinks()}</nav>

            <div className="flex items-center gap-2">
              {layout !== 'header-minimal' ? (
                <ActionButton
                  href="/contact"
                  onClick={onNavigate ? (e) => handleLink(e, 'contact') : undefined}
                  variant="primary"
                  className="hidden !px-3.5 !py-2 !text-xs sm:inline-flex"
                >
                  Enquire
                </ActionButton>
              ) : null}
              <button
                type="button"
                onClick={() => setMobileOpen((o) => !o)}
                style={{ border: 'var(--bc-border-w, 1px) solid var(--bc-border)', borderRadius: 'var(--bc-radius-sm, 6px)' }}
                className="px-2.5 py-1.5 text-xs md:hidden"
                aria-label="Toggle menu"
              >
                {mobileOpen ? 'Close' : 'Menu'}
              </button>
            </div>
          </div>
        )}

        {mobileOpen ? (
          <nav className="flex flex-col gap-3 border-t border-[var(--bc-border)] py-4 md:hidden">
            {renderLinks()}
          </nav>
        ) : null}
      </div>
    </header>
  );
}

export function SiteFooterBlock({ layout = 'footer-columns', site = {}, pages = [], onNavigate = null }) {
  const brandName = site.businessName || site.name || 'Brand';
  const navPages = (pages || []).filter((p) => p.visible !== false);
  const copyright = site.copyrightText || `© ${new Date().getFullYear()} ${brandName}. All rights reserved.`;

  const handleLink = (e, slug) => {
    if (onNavigate) {
      e.preventDefault();
      onNavigate(slug);
    }
  };

  return (
    <footer
      style={{
        backgroundColor: 'var(--bc-surface-muted)',
        color: 'var(--bc-fg)',
        borderTop: 'var(--bc-border-w, 1px) solid var(--bc-border)'
      }}
      className="w-full"
    >
      <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8">
        {layout === 'footer-minimal' ? (
          <div className="flex flex-wrap items-center justify-between gap-4 text-xs">
            <span style={{ fontFamily: 'var(--bc-font-display)' }} className="text-base font-semibold">
              {brandName}
            </span>
            <nav className="flex flex-wrap gap-5">
              {navPages.map((p) => (
                <a
                  key={p.slug}
                  href={p.slug === '/' ? '/' : `/${p.slug.replace(/^\/+/, '')}`}
                  onClick={(e) => handleLink(e, p.slug)}
                  style={{ color: 'var(--bc-fg-muted)' }}
                >
                  {p.title}
                </a>
              ))}
            </nav>
            <span style={{ color: 'var(--bc-fg-muted)' }}>{copyright}</span>
          </div>
        ) : layout === 'footer-editorial' ? (
          <div>
            <div style={{ fontFamily: 'var(--bc-font-display)' }} className="text-5xl font-semibold tracking-tight sm:text-6xl">
              {brandName}
            </div>
            {site.tagline ? (
              <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-3 max-w-xl text-sm leading-relaxed">
                {site.tagline}
              </p>
            ) : null}
            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--bc-border)] pt-6 text-xs">
              <nav className="flex flex-wrap gap-5">
                {navPages.map((p) => (
                  <a
                    key={p.slug}
                    href={p.slug === '/' ? '/' : `/${p.slug.replace(/^\/+/, '')}`}
                    onClick={(e) => handleLink(e, p.slug)}
                    style={{ color: 'var(--bc-fg-muted)' }}
                  >
                    {p.title}
                  </a>
                ))}
              </nav>
              <span style={{ color: 'var(--bc-fg-muted)' }}>{copyright}</span>
            </div>
          </div>
        ) : (
          <div>
            {layout === 'footer-cta' ? (
              <div className="mb-10 flex flex-wrap items-center justify-between gap-4 border-b border-[var(--bc-border)] pb-8">
                <div>
                  <h3 style={{ fontFamily: 'var(--bc-font-display)' }} className="text-2xl font-semibold">
                    Ready to work with {brandName}?
                  </h3>
                  <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-1 text-sm">
                    {site.tagline || 'Get in touch for a friendly chat and clear quote.'}
                  </p>
                </div>
                <ActionButton
                  href="/contact"
                  onClick={onNavigate ? (e) => handleLink(e, 'contact') : undefined}
                  variant="primary"
                >
                  Get in Touch
                </ActionButton>
              </div>
            ) : null}

            <div className="grid gap-8 sm:grid-cols-3">
              <div>
                <div style={{ fontFamily: 'var(--bc-font-display)' }} className="text-xl font-semibold">
                  {brandName}
                </div>
                {site.tagline ? (
                  <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-2 max-w-xs text-sm leading-relaxed">
                    {site.tagline}
                  </p>
                ) : null}
              </div>
              <div>
                <p style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-fg-muted)' }} className="text-[11px] uppercase tracking-[0.12em]">
                  Pages
                </p>
                <ul className="mt-3 space-y-2 text-sm">
                  {navPages.map((p) => (
                    <li key={p.slug}>
                      <a
                        href={p.slug === '/' ? '/' : `/${p.slug.replace(/^\/+/, '')}`}
                        onClick={(e) => handleLink(e, p.slug)}
                        style={{ color: 'var(--bc-fg-muted)' }}
                      >
                        {p.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-fg-muted)' }} className="text-[11px] uppercase tracking-[0.12em]">
                  Contact
                </p>
                <ul style={{ color: 'var(--bc-fg-muted)' }} className="mt-3 space-y-1.5 text-sm">
                  {site.contactEmail ? <li>{site.contactEmail}</li> : null}
                  {site.contactPhone ? <li>{site.contactPhone}</li> : null}
                  {site.address ? <li>{site.address}</li> : null}
                </ul>
              </div>
            </div>

            <div className="mt-10 border-t border-[var(--bc-border)] pt-6 text-xs" style={{ color: 'var(--bc-fg-muted)' }}>
              {copyright}
            </div>
          </div>
        )}
      </div>
    </footer>
  );
}
