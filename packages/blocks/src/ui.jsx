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

export function MediaFrame({
  url,
  alt = '',
  aspect = '16 / 10',
  label = 'Featured visual',
  className = '',
  imgClassName = '',
  borderless = false
}) {
  return (
    <div
      style={{
        aspectRatio: aspect,
        backgroundColor: 'var(--bc-surface-muted)',
        border: borderless ? 'none' : 'var(--bc-border-w, 1px) solid var(--bc-border)',
        borderRadius: borderless ? '0px' : 'var(--bc-radius-md, 8px)',
        overflow: 'hidden'
      }}
      className={`relative flex w-full items-center justify-center ${className}`}
    >
      {url ? (
        <img
          src={url}
          alt={alt || label}
          className={`h-full w-full object-cover transition-transform duration-500 ${imgClassName}`}
        />
      ) : (
        <div
          style={{
            background:
              'radial-gradient(circle at 25% 20%, color-mix(in srgb, var(--bc-accent) 12%, transparent), transparent 65%)'
          }}
          className="flex h-full w-full flex-col items-center justify-center gap-2 px-6 text-center"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.25"
            style={{ color: 'var(--bc-fg-muted)' }}
            className="h-7 w-7 opacity-45"
          >
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <circle cx="8.5" cy="9.5" r="1.5" />
            <path d="M21 16l-5-5-6 6-3-3-4 4" />
          </svg>
          <span
            style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-fg-muted)' }}
            className="text-[11px] font-medium tracking-wide"
          >
            {label}
          </span>
        </div>
      )}
    </div>
  );
}

export function Badge({ children, variant = 'muted', className = '' }) {
  const styles =
    variant === 'accent'
      ? {
          backgroundColor: 'var(--bc-accent)',
          color: 'var(--bc-accent-fg)',
          border: '1px solid var(--bc-accent)'
        }
      : variant === 'primary'
        ? {
            backgroundColor: 'var(--bc-primary)',
            color: 'var(--bc-primary-fg)',
            border: '1px solid var(--bc-primary)'
          }
        : variant === 'outline'
          ? {
              backgroundColor: 'transparent',
              color: 'var(--bc-fg-muted)',
              border: 'var(--bc-border-w, 1px) solid var(--bc-border)'
            }
          : {
              backgroundColor: 'var(--bc-surface-muted)',
              color: 'var(--bc-fg)',
              border: 'var(--bc-border-w, 1px) solid var(--bc-border)'
            };

  return (
    <span
      style={{
        ...styles,
        borderRadius: 'var(--bc-radius-pill, 9999px)',
        fontFamily: 'var(--bc-font-mono)'
      }}
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-medium leading-tight ${className}`}
    >
      {children}
    </span>
  );
}

export function FilterAccordion({ title, defaultOpen = true, badge = null, children }) {
  return (
    <details
      open={defaultOpen}
      style={{
        backgroundColor: 'var(--bc-surface)',
        border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
        borderRadius: 'var(--bc-radius-md, 8px)'
      }}
      className="group overflow-hidden [&_summary::-webkit-details-marker]:hidden"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-medium transition-opacity hover:opacity-85">
        <span className="flex items-center gap-2">
          <span>{title}</span>
          {badge ? (
            <span
              style={{ color: 'var(--bc-accent)', fontFamily: 'var(--bc-font-mono)' }}
              className="text-[11px]"
            >
              {badge}
            </span>
          ) : null}
        </span>
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          style={{ color: 'var(--bc-fg-muted)' }}
          className="h-4 w-4 shrink-0 transition-transform duration-200 group-open:-rotate-180"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M5.25 7.5L10 12.25L14.75 7.5" />
        </svg>
      </summary>
      <div
        style={{ borderTop: 'var(--bc-border-w, 1px) solid var(--bc-border)' }}
        className="px-4 py-3.5"
      >
        {children}
      </div>
    </details>
  );
}

export function SlideSheet({ open, onClose, title, subtitle = '', children, footer = null }) {
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        style={{
          backgroundColor: 'var(--bc-bg)',
          color: 'var(--bc-fg)',
          borderLeft: 'var(--bc-border-w, 1px) solid var(--bc-border)',
          boxShadow: 'var(--bc-shadow-md, 0 20px 50px rgba(0,0,0,0.25))'
        }}
        className="flex h-full w-full max-w-md flex-col"
      >
        <div
          style={{ borderBottom: 'var(--bc-border-w, 1px) solid var(--bc-border)' }}
          className="flex items-start justify-between gap-4 px-5 py-4"
        >
          <div>
            <h3 style={{ fontFamily: 'var(--bc-font-display)' }} className="text-lg font-semibold">
              {title}
            </h3>
            {subtitle ? (
              <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-0.5 text-xs">
                {subtitle}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            style={{
              border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
              borderRadius: 'var(--bc-radius-sm, 6px)',
              color: 'var(--bc-fg-muted)'
            }}
            className="cursor-pointer p-1.5 transition-opacity hover:opacity-75"
          >
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-4 w-4">
              <path strokeLinecap="round" d="M5 5l10 10M15 5L5 15" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

        {footer ? (
          <div
            style={{
              backgroundColor: 'var(--bc-surface)',
              borderTop: 'var(--bc-border-w, 1px) solid var(--bc-border)'
            }}
            className="px-5 py-4"
          >
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function DialogModal({ open, onClose, title, maxWidth = 'max-w-3xl', children }) {
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        style={{
          backgroundColor: 'var(--bc-bg)',
          color: 'var(--bc-fg)',
          border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
          borderRadius: 'var(--bc-radius-lg, 14px)',
          boxShadow: 'var(--bc-shadow-md, 0 24px 60px rgba(0,0,0,0.3))'
        }}
        className={`relative max-h-[90vh] w-full ${maxWidth} overflow-y-auto`}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          style={{
            backgroundColor: 'var(--bc-surface)',
            border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
            borderRadius: 'var(--bc-radius-pill, 9999px)',
            color: 'var(--bc-fg)'
          }}
          className="absolute top-3.5 right-3.5 z-10 cursor-pointer p-2 transition-opacity hover:opacity-80"
        >
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-4 w-4">
            <path strokeLinecap="round" d="M5 5l10 10M15 5L5 15" />
          </svg>
        </button>
        {children}
      </div>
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
