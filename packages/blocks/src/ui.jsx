'use client';

import React, { useState } from 'react';

export function Section({ id, muted = false, inverted = false, className = '', children }) {
  const style = {
    paddingTop: 'var(--bc-section-y, 5rem)',
    paddingBottom: 'var(--bc-section-y, 5rem)',
    backgroundColor: inverted
      ? 'var(--bc-primary)'
      : muted
        ? 'var(--bc-surface-muted)'
        : 'var(--bc-bg)',
    color: inverted ? 'var(--bc-primary-fg)' : 'var(--bc-fg)',
    borderBottom: 'var(--bc-border-w, 1px) solid var(--bc-border)'
  };

  return (
    <section id={id} style={style} className={`w-full ${className}`}>
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">{children}</div>
    </section>
  );
}

export function Eyebrow({ children, inverted = false }) {
  if (!children) return null;
  return (
    <p
      style={{
        fontFamily: 'var(--bc-font-mono)',
        color: inverted ? 'var(--bc-primary-fg)' : 'var(--bc-accent)',
        opacity: inverted ? 0.78 : 1
      }}
      className="text-[11px] font-medium uppercase tracking-[0.16em]"
    >
      {children}
    </p>
  );
}

export function DisplayTitle({ children, className = '' }) {
  return (
    <h1
      style={{
        fontFamily: 'var(--bc-font-display)',
        letterSpacing: 'var(--bc-display-tracking, -0.025em)'
      }}
      className={`text-4xl font-semibold leading-[1.04] sm:text-6xl ${className}`}
    >
      {children}
    </h1>
  );
}

export function SectionTitle({ children, className = '' }) {
  return (
    <h2
      style={{
        fontFamily: 'var(--bc-font-display)',
        letterSpacing: 'var(--bc-display-tracking, -0.02em)'
      }}
      className={`text-3xl font-semibold leading-[1.1] sm:text-4xl ${className}`}
    >
      {children}
    </h2>
  );
}

export function Card({ children, elevated = false, className = '', style = {} }) {
  return (
    <div
      style={{
        backgroundColor: 'var(--bc-surface)',
        color: 'var(--bc-fg)',
        border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
        borderRadius: 'var(--bc-radius-md, 8px)',
        boxShadow: elevated ? 'var(--bc-shadow-md, none)' : 'var(--bc-shadow-sm, none)',
        transition: 'transform var(--bc-motion-duration, 180ms) ease, border-color var(--bc-motion-duration, 180ms) ease',
        ...style
      }}
      className={`p-6 ${className}`}
    >
      {children}
    </div>
  );
}

export function ActionButton({ href, onClick, variant = 'primary', type = 'button', disabled = false, children, className = '' }) {
  const baseStyle =
    variant === 'primary'
      ? {
          backgroundColor: 'var(--bc-primary)',
          color: 'var(--bc-primary-fg)',
          border: 'var(--bc-border-w, 1px) solid var(--bc-primary)'
        }
      : variant === 'accent'
        ? {
            backgroundColor: 'var(--bc-accent)',
            color: 'var(--bc-accent-fg)',
            border: 'var(--bc-border-w, 1px) solid var(--bc-accent)'
          }
        : {
            backgroundColor: 'transparent',
            color: 'var(--bc-fg)',
            border: 'var(--bc-border-w, 1px) solid var(--bc-border)'
          };

  const mergedStyle = {
    ...baseStyle,
    borderRadius: 'var(--bc-radius-sm, 6px)',
    transition: 'transform var(--bc-motion-duration, 180ms) ease, opacity var(--bc-motion-duration, 180ms) ease'
  };

  const classes = `inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold cursor-pointer hover:opacity-90 disabled:opacity-50 ${className}`;

  if (href) {
    return (
      <a href={href} style={mergedStyle} className={classes}>
        {children}
      </a>
    );
  }
  return (
    <button type={type} onClick={onClick} disabled={disabled} style={mergedStyle} className={classes}>
      {children}
    </button>
  );
}

export function MediaFrame({ url, alt = '', aspect = '16 / 10', label = 'Featured visual' }) {
  return (
    <div
      style={{
        aspectRatio: aspect,
        backgroundColor: 'var(--bc-surface-muted)',
        border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
        borderRadius: 'var(--bc-radius-md, 8px)',
        overflow: 'hidden'
      }}
      className="relative flex w-full items-center justify-center"
    >
      {url ? (
        <img src={url} alt={alt || label} className="h-full w-full object-cover" />
      ) : (
        <div className="flex flex-col items-center gap-2 px-6 text-center">
          <div
            style={{ border: '1px solid var(--bc-border)', borderRadius: 'var(--bc-radius-sm, 6px)' }}
            className="h-10 w-10 opacity-40"
          />
          <span
            style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-fg-muted)' }}
            className="text-[11px] uppercase tracking-[0.12em]"
          >
            {label}
          </span>
        </div>
      )}
    </div>
  );
}

export function InputField({ label, type = 'text', name, value, onChange, required = false, placeholder = '', rows = 0 }) {
  const inputStyle = {
    backgroundColor: 'var(--bc-bg)',
    color: 'var(--bc-fg)',
    border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
    borderRadius: 'var(--bc-radius-sm, 6px)'
  };
  return (
    <label className="block space-y-1.5 text-sm">
      <span style={{ color: 'var(--bc-fg-muted)' }} className="text-xs font-medium">
        {label}
        {required ? ' *' : ''}
      </span>
      {rows > 0 ? (
        <textarea
          name={name}
          rows={rows}
          value={value}
          onChange={onChange}
          required={required}
          placeholder={placeholder}
          style={inputStyle}
          className="w-full px-3.5 py-2.5 text-sm outline-none"
        />
      ) : (
        <input
          type={type}
          name={name}
          value={value}
          onChange={onChange}
          required={required}
          placeholder={placeholder}
          style={inputStyle}
          className="w-full px-3.5 py-2.5 text-sm outline-none"
        />
      )}
    </label>
  );
}

export function CookieConsentBanner({ siteName = 'this website', enabled = true }) {
  const [dismissed, setDismissed] = useState(false);
  if (!enabled || dismissed) return null;
  return (
    <div
      style={{
        backgroundColor: 'var(--bc-surface)',
        color: 'var(--bc-fg)',
        borderTop: 'var(--bc-border-w, 1px) solid var(--bc-border)',
        boxShadow: 'var(--bc-shadow-md, none)'
      }}
      className="sticky bottom-0 z-30 w-full px-5 py-3.5"
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 text-xs">
        <p style={{ color: 'var(--bc-fg-muted)' }} className="max-w-2xl leading-relaxed">
          We use essential cookies to keep {siteName} running smoothly and optional privacy-first analytics. See our{' '}
          <a href="/legal" style={{ color: 'var(--bc-fg)' }} className="underline">
            Privacy &amp; Cookie Policy
          </a>
          .
        </p>
        <div className="flex items-center gap-2">
          <ActionButton variant="outline" onClick={() => setDismissed(true)} className="!px-3 !py-1.5 !text-xs">
            Essential Only
          </ActionButton>
          <ActionButton variant="primary" onClick={() => setDismissed(true)} className="!px-3 !py-1.5 !text-xs">
            Accept All
          </ActionButton>
        </div>
      </div>
    </div>
  );
}
