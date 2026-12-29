'use client';

import React, { useMemo, useState } from 'react';
import {
  ActionButton,
  Badge,
  Card,
  DialogModal,
  Eyebrow,
  FilterAccordion,
  InputField,
  MediaFrame,
  Section,
  SectionTitle,
  SlideSheet
} from './ui.jsx';

function formatGbp(amount) {
  const num = Number(amount || 0);
  return `£${num.toFixed(2)}`;
}

export function ContactBlock({ layout = 'contact-split', data = {}, site = {}, previewMode = false }) {
  const { eyebrow, heading, description, submitLabel = 'Send Enquiry' } = data;
  const [form, setForm] = useState({ name: '', email: '', phone: '', message: '' });
  const [status, setStatus] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (previewMode) {
      setStatus({ ok: true, text: 'Preview mode: enquiry captured cleanly.' });
      setForm({ name: '', email: '', phone: '', message: '' });
      return;
    }
    setSubmitting(true);
    setStatus(null);
    try {
      const res = await fetch('/api/public/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Could not send enquiry.');
      setStatus({ ok: true, text: 'Thank you — your enquiry has been received. We will reply shortly.' });
      setForm({ name: '', email: '', phone: '', message: '' });
    } catch (err) {
      setStatus({ ok: false, text: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  const enquiryForm = (
    <Card elevated>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <InputField
            label="Your Name"
            name="name"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Alex Morgan"
          />
          <InputField
            label="Email Address"
            type="email"
            name="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="alex@example.co.uk"
          />
        </div>
        <InputField
          label="Telephone (optional)"
          name="phone"
          value={form.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
          placeholder="07700 900123"
        />
        <InputField
          label="How can we help?"
          name="message"
          rows={4}
          required
          value={form.message}
          onChange={(e) => setForm({ ...form, message: e.target.value })}
          placeholder="Share a quick summary of what you need and your ideal timeframe..."
        />
        <ActionButton type="submit" disabled={submitting} variant="primary">
          {submitting ? 'Sending...' : submitLabel}
        </ActionButton>
        {status ? (
          <p style={{ color: status.ok ? 'var(--bc-accent)' : '#dc2626' }} className="text-xs font-medium">
            {status.text}
          </p>
        ) : null}
      </form>
    </Card>
  );

  if (layout === 'contact-centered') {
    return (
      <Section>
        <div className="mx-auto max-w-2xl">
          <div className="mb-8 text-center">
            <Eyebrow>{eyebrow}</Eyebrow>
            <SectionTitle className="mt-2">{heading}</SectionTitle>
            {description ? (
              <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-3 text-sm">
                {description}
              </p>
            ) : null}
          </div>
          {enquiryForm}
        </div>
      </Section>
    );
  }

  if (layout === 'contact-cards') {
    return (
      <Section>
        <Eyebrow>{eyebrow}</Eyebrow>
        <SectionTitle className="mt-2">{heading}</SectionTitle>
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <Card>
            <div style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-accent)' }} className="text-[11px] uppercase">
              Email
            </div>
            <div className="mt-2 text-sm font-medium">{site.contactEmail || 'hello@example.co.uk'}</div>
          </Card>
          <Card>
            <div style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-accent)' }} className="text-[11px] uppercase">
              Telephone
            </div>
            <div className="mt-2 text-sm font-medium">{site.contactPhone || '0113 496 0000'}</div>
          </Card>
          <Card>
            <div style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-accent)' }} className="text-[11px] uppercase">
              Address
            </div>
            <div className="mt-2 text-sm font-medium">{site.address || 'United Kingdom'}</div>
          </Card>
        </div>
        <div className="mt-8">{enquiryForm}</div>
      </Section>
    );
  }

  return (
    <Section>
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <Eyebrow>{eyebrow}</Eyebrow>
          <SectionTitle className="mt-3">{heading}</SectionTitle>
          {description ? (
            <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-4 text-sm leading-relaxed">
              {description}
            </p>
          ) : null}
          <dl className="mt-8 space-y-4 border-t border-[var(--bc-border)] pt-6 text-sm">
            {site.contactEmail ? (
              <div>
                <dt style={{ color: 'var(--bc-fg-muted)' }} className="text-xs">
                  Email
                </dt>
                <dd className="mt-0.5 font-medium">{site.contactEmail}</dd>
              </div>
            ) : null}
            {site.contactPhone ? (
              <div>
                <dt style={{ color: 'var(--bc-fg-muted)' }} className="text-xs">
                  Telephone
                </dt>
                <dd className="mt-0.5 font-medium">{site.contactPhone}</dd>
              </div>
            ) : null}
            {site.address ? (
              <div>
                <dt style={{ color: 'var(--bc-fg-muted)' }} className="text-xs">
                  Location
                </dt>
                <dd className="mt-0.5 font-medium">{site.address}</dd>
              </div>
            ) : null}
            {site.openingHours ? (
              <div>
                <dt style={{ color: 'var(--bc-fg-muted)' }} className="text-xs">
                  Opening Hours
                </dt>
                <dd className="mt-0.5 font-medium">{site.openingHours}</dd>
              </div>
            ) : null}
          </dl>
        </div>
        <div className="lg:col-span-7">{enquiryForm}</div>
      </div>
    </Section>
  );
}

export function BlogBlock({ layout = 'blog-grid', data = {}, dbData = {} }) {
  const { eyebrow, heading, description } = data;
  const posts = dbData.blogPosts?.length ? dbData.blogPosts : data.posts || [];
  const categories = useMemo(
    () => ['All', ...Array.from(new Set(posts.map((p) => p.category).filter(Boolean)))],
    [posts]
  );
  const [activeCategory, setActiveCategory] = useState('All');
  const [activePost, setActivePost] = useState(null);

  const visiblePosts =
    activeCategory === 'All' ? posts : posts.filter((p) => p.category === activeCategory);

  const filterBar =
    categories.length > 2 ? (
      <div className="mt-6 flex flex-wrap gap-2">
        {categories.map((cat) => {
          const active = activeCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              style={{
                backgroundColor: active ? 'var(--bc-primary)' : 'var(--bc-surface)',
                color: active ? 'var(--bc-primary-fg)' : 'var(--bc-fg-muted)',
                border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
                borderRadius: 'var(--bc-radius-pill, 9999px)'
              }}
              className="cursor-pointer px-3.5 py-1.5 text-xs font-medium transition-opacity hover:opacity-85"
            >
              {cat}
            </button>
          );
        })}
      </div>
    ) : null;

  const readerModal = (
    <DialogModal
      open={Boolean(activePost)}
      onClose={() => setActivePost(null)}
      title={activePost?.title || 'Article'}
      maxWidth="max-w-2xl"
    >
      {activePost ? (
        <div>
          <MediaFrame
            url={activePost.coverImage}
            alt={activePost.title}
            aspect="16 / 9"
            label={activePost.category || 'Journal'}
            borderless
          />
          <div className="p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="accent">{activePost.category || 'Journal'}</Badge>
              <span
                style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-fg-muted)' }}
                className="text-xs"
              >
                {activePost.publishedAt || 'Latest'}
                {activePost.readTime ? ` · ${activePost.readTime}` : ''}
              </span>
            </div>
            <h3
              style={{ fontFamily: 'var(--bc-font-display)' }}
              className="mt-3 text-2xl font-semibold leading-tight sm:text-3xl"
            >
              {activePost.title}
            </h3>
            <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-4 text-base leading-relaxed">
              {activePost.excerpt}
            </p>
            {activePost.content ? (
              <div
                style={{
                  color: 'var(--bc-fg)',
                  borderTop: 'var(--bc-border-w, 1px) solid var(--bc-border)'
                }}
                className="mt-5 whitespace-pre-line pt-5 text-sm leading-relaxed"
              >
                {activePost.content}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </DialogModal>
  );

  if (layout === 'blog-list') {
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
          {filterBar}
        </div>
        <div className="mt-10 divide-y divide-[var(--bc-border)] border-y border-[var(--bc-border)]">
          {visiblePosts.map((p, idx) => (
            <article
              key={p.slug || idx}
              onClick={() => setActivePost(p)}
              className="group grid cursor-pointer gap-3 py-6 transition-opacity hover:opacity-90 md:grid-cols-12 md:items-center"
            >
              <div className="flex items-center gap-3 md:col-span-3">
                <span
                  style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-fg-muted)' }}
                  className="text-xs"
                >
                  {p.publishedAt || 'Latest'}
                </span>
                {p.category ? <Badge variant="outline">{p.category}</Badge> : null}
              </div>
              <h3
                style={{ fontFamily: 'var(--bc-font-display)' }}
                className="text-lg font-semibold leading-snug group-hover:underline md:col-span-5"
              >
                {p.title}
              </h3>
              <div className="flex items-center justify-between gap-4 md:col-span-4">
                <p style={{ color: 'var(--bc-fg-muted)' }} className="line-clamp-2 text-sm">
                  {p.excerpt}
                </p>
                <span
                  style={{ color: 'var(--bc-accent)', fontFamily: 'var(--bc-font-mono)' }}
                  className="shrink-0 text-xs font-medium transition-transform group-hover:translate-x-1"
                >
                  Read →
                </span>
              </div>
            </article>
          ))}
        </div>
        {readerModal}
      </Section>
    );
  }

  if (layout === 'blog-editorial' && visiblePosts.length > 0) {
    const [lead, ...rest] = visiblePosts;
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
          {filterBar}
        </div>
        <div className="mt-10 grid gap-10 lg:grid-cols-12">
          <article
            onClick={() => setActivePost(lead)}
            className="group cursor-pointer lg:col-span-7"
          >
            <MediaFrame
              url={lead.coverImage}
              alt={lead.title}
              aspect="16 / 10"
              label={lead.category || 'Featured story'}
              imgClassName="group-hover:scale-[1.03]"
            />
            <div className="mt-5">
              <div className="flex flex-wrap items-center gap-2.5">
                <Badge variant="accent">{lead.category || 'Featured'}</Badge>
                <span
                  style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-fg-muted)' }}
                  className="text-xs"
                >
                  {lead.publishedAt || 'Recent'}
                  {lead.readTime ? ` · ${lead.readTime}` : ''}
                </span>
              </div>
              <h3
                style={{ fontFamily: 'var(--bc-font-display)' }}
                className="mt-3 text-2xl font-semibold leading-tight group-hover:underline sm:text-3xl"
              >
                {lead.title}
              </h3>
              <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-3 text-sm leading-relaxed">
                {lead.excerpt}
              </p>
              <span
                style={{ color: 'var(--bc-accent)', fontFamily: 'var(--bc-font-mono)' }}
                className="mt-4 inline-flex items-center gap-1 text-xs font-medium"
              >
                Read story →
              </span>
            </div>
          </article>

          <div
            style={{ borderColor: 'var(--bc-border)' }}
            className="divide-y divide-[var(--bc-border)] border-t border-[var(--bc-border)] lg:col-span-5 lg:border-t-0 lg:border-l lg:pl-8"
          >
            {rest.map((p, idx) => (
              <article
                key={p.slug || idx}
                onClick={() => setActivePost(p)}
                className="group grid cursor-pointer grid-cols-12 items-start gap-4 py-5 first:pt-0"
              >
                <div className="col-span-4">
                  <MediaFrame
                    url={p.coverImage}
                    alt={p.title}
                    aspect="4 / 3"
                    label={p.category || 'Post'}
                    imgClassName="group-hover:scale-[1.04]"
                  />
                </div>
                <div className="col-span-8">
                  <span
                    style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-accent)' }}
                    className="text-[11px] font-medium"
                  >
                    {p.category || 'Journal'} · {p.publishedAt || 'Recent'}
                  </span>
                  <h4
                    style={{ fontFamily: 'var(--bc-font-display)' }}
                    className="mt-1 text-base font-semibold leading-snug group-hover:underline"
                  >
                    {p.title}
                  </h4>
                  <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-1.5 line-clamp-2 text-xs leading-relaxed">
                    {p.excerpt}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>
        {readerModal}
      </Section>
    );
  }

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
        {filterBar}
      </div>
      <div className="mt-10 grid gap-8 md:grid-cols-2 lg:grid-cols-3">
        {visiblePosts.map((p, idx) => (
          <article
            key={p.slug || idx}
            onClick={() => setActivePost(p)}
            className="group flex cursor-pointer flex-col"
          >
            <MediaFrame
              url={p.coverImage}
              alt={p.title}
              aspect="16 / 10"
              label={p.category || 'Article'}
              imgClassName="group-hover:scale-[1.03]"
            />
            <div className="mt-4 flex flex-1 flex-col">
              <div className="flex items-center gap-2">
                <Badge variant="muted">{p.category || 'Journal'}</Badge>
                <span
                  style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-fg-muted)' }}
                  className="text-[11px]"
                >
                  {p.publishedAt || 'Recent'}
                </span>
              </div>
              <h3
                style={{ fontFamily: 'var(--bc-font-display)' }}
                className="mt-2.5 text-lg font-semibold leading-snug group-hover:underline"
              >
                {p.title}
              </h3>
              <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-2 line-clamp-2 flex-1 text-sm leading-relaxed">
                {p.excerpt}
              </p>
              <span
                style={{ color: 'var(--bc-accent)', fontFamily: 'var(--bc-font-mono)' }}
                className="mt-3 text-xs font-medium"
              >
                Read article →
              </span>
            </div>
          </article>
        ))}
      </div>
      {readerModal}
    </Section>
  );
}

export function GalleryBlock({ layout = 'gallery-grid', data = {}, dbData = {} }) {
  const { eyebrow, heading, description } = data;
  const items = dbData.galleryItems?.length ? dbData.galleryItems : data.items || [];
  const categories = useMemo(
    () => ['All', ...Array.from(new Set(items.map((i) => i.category).filter(Boolean)))],
    [items]
  );
  const [activeCategory, setActiveCategory] = useState('All');
  const [lightboxIdx, setLightboxIdx] = useState(null);

  const visibleItems =
    activeCategory === 'All' ? items : items.filter((i) => i.category === activeCategory);

  const currentLightboxItem =
    lightboxIdx !== null && visibleItems[lightboxIdx] ? visibleItems[lightboxIdx] : null;

  const filterBar =
    categories.length > 2 ? (
      <div className="flex flex-wrap gap-2">
        {categories.map((cat) => {
          const active = activeCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setActiveCategory(cat);
                setLightboxIdx(null);
              }}
              style={{
                backgroundColor: active ? 'var(--bc-primary)' : 'var(--bc-surface)',
                color: active ? 'var(--bc-primary-fg)' : 'var(--bc-fg-muted)',
                border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
                borderRadius: 'var(--bc-radius-pill, 9999px)'
              }}
              className="cursor-pointer px-3.5 py-1.5 text-xs font-medium transition-opacity hover:opacity-85"
            >
              {cat}
            </button>
          );
        })}
      </div>
    ) : null;

  const lightboxModal = (
    <DialogModal
      open={Boolean(currentLightboxItem)}
      onClose={() => setLightboxIdx(null)}
      title={currentLightboxItem?.title || 'Gallery preview'}
      maxWidth="max-w-4xl"
    >
      {currentLightboxItem ? (
        <div>
          <MediaFrame
            url={currentLightboxItem.imageUrl}
            alt={currentLightboxItem.title}
            aspect="16 / 10"
            label={currentLightboxItem.title}
            borderless
          />
          <div className="flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
            <div>
              <div className="flex items-center gap-2">
                {currentLightboxItem.category ? (
                  <Badge variant="accent">{currentLightboxItem.category}</Badge>
                ) : null}
                <span
                  style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-fg-muted)' }}
                  className="text-xs"
                >
                  {String(lightboxIdx + 1).padStart(2, '0')} / {String(visibleItems.length).padStart(2, '0')}
                </span>
              </div>
              <h3 style={{ fontFamily: 'var(--bc-font-display)' }} className="mt-2 text-xl font-semibold">
                {currentLightboxItem.title}
              </h3>
              {currentLightboxItem.caption ? (
                <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-1 text-sm">
                  {currentLightboxItem.caption}
                </p>
              ) : null}
            </div>
            {visibleItems.length > 1 ? (
              <div className="flex items-center gap-2">
                <ActionButton
                  variant="outline"
                  className="!px-3.5 !py-1.5 !text-xs"
                  onClick={() =>
                    setLightboxIdx((lightboxIdx - 1 + visibleItems.length) % visibleItems.length)
                  }
                >
                  ← Prev
                </ActionButton>
                <ActionButton
                  variant="outline"
                  className="!px-3.5 !py-1.5 !text-xs"
                  onClick={() => setLightboxIdx((lightboxIdx + 1) % visibleItems.length)}
                >
                  Next →
                </ActionButton>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </DialogModal>
  );

  if (layout === 'gallery-editorial') {
    return (
      <Section>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <Eyebrow>{eyebrow}</Eyebrow>
            <SectionTitle className="mt-2">{heading}</SectionTitle>
            {description ? (
              <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-2 text-sm">
                {description}
              </p>
            ) : null}
          </div>
          {filterBar}
        </div>
        <div className="mt-12 divide-y divide-[var(--bc-border)] border-t border-[var(--bc-border)]">
          {visibleItems.map((item, idx) => (
            <div
              key={idx}
              className="group grid items-center gap-8 py-10 md:grid-cols-12"
            >
              <div
                onClick={() => setLightboxIdx(idx)}
                className={`cursor-pointer md:col-span-7 ${idx % 2 === 1 ? 'md:order-2' : ''}`}
              >
                <MediaFrame
                  url={item.imageUrl}
                  alt={item.title}
                  aspect="16 / 10"
                  label={item.title}
                  imgClassName="group-hover:scale-[1.03]"
                />
              </div>
              <div className="md:col-span-5">
                <div className="flex items-center gap-2.5">
                  <span
                    style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-accent)' }}
                    className="text-xs font-semibold"
                  >
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  {item.category ? <Badge variant="muted">{item.category}</Badge> : null}
                </div>
                <h3
                  style={{ fontFamily: 'var(--bc-font-display)' }}
                  className="mt-3 text-2xl font-semibold sm:text-3xl"
                >
                  {item.title}
                </h3>
                <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-3 text-sm leading-relaxed">
                  {item.caption}
                </p>
                <button
                  type="button"
                  onClick={() => setLightboxIdx(idx)}
                  style={{ color: 'var(--bc-accent)', fontFamily: 'var(--bc-font-mono)' }}
                  className="mt-5 cursor-pointer text-xs font-medium hover:underline"
                >
                  View frame →
                </button>
              </div>
            </div>
          ))}
        </div>
        {lightboxModal}
      </Section>
    );
  }

  if (layout === 'gallery-masonry') {
    return (
      <Section>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <Eyebrow>{eyebrow}</Eyebrow>
            <SectionTitle className="mt-2">{heading}</SectionTitle>
          </div>
          {filterBar}
        </div>
        <div className="mt-10 grid gap-5 md:grid-cols-12">
          {visibleItems.map((item, idx) => {
            const pattern = idx % 4;
            const spanClass =
              pattern === 0
                ? 'md:col-span-7'
                : pattern === 1
                  ? 'md:col-span-5'
                  : pattern === 2
                    ? 'md:col-span-5'
                    : 'md:col-span-7';
            const aspect = pattern === 0 || pattern === 3 ? '16 / 10' : '4 / 3';
            return (
              <figure
                key={idx}
                onClick={() => setLightboxIdx(idx)}
                className={`group relative cursor-pointer overflow-hidden ${spanClass}`}
                style={{ borderRadius: 'var(--bc-radius-md, 8px)' }}
              >
                <MediaFrame
                  url={item.imageUrl}
                  alt={item.title}
                  aspect={aspect}
                  label={item.title}
                  imgClassName="group-hover:scale-[1.04]"
                />
                <figcaption className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-4 text-white">
                  <div className="flex items-end justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold">{item.title}</p>
                      {item.caption ? (
                        <p className="mt-0.5 line-clamp-1 text-xs text-white/80">{item.caption}</p>
                      ) : null}
                    </div>
                    {item.category ? (
                      <span className="shrink-0 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-medium backdrop-blur-xs">
                        {item.category}
                      </span>
                    ) : null}
                  </div>
                </figcaption>
              </figure>
            );
          })}
        </div>
        {lightboxModal}
      </Section>
    );
  }

  return (
    <Section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <Eyebrow>{eyebrow}</Eyebrow>
          <SectionTitle className="mt-2">{heading}</SectionTitle>
          {description ? (
            <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-2 text-sm">
              {description}
            </p>
          ) : null}
        </div>
        {filterBar}
      </div>
      <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {visibleItems.map((item, idx) => (
          <figure
            key={idx}
            onClick={() => setLightboxIdx(idx)}
            className="group cursor-pointer"
          >
            <MediaFrame
              url={item.imageUrl}
              alt={item.title}
              aspect="4 / 3"
              label={item.title}
              imgClassName="group-hover:scale-[1.04]"
            />
            <figcaption className="mt-3 flex items-start justify-between gap-3">
              <div>
                <h3 style={{ fontFamily: 'var(--bc-font-display)' }} className="text-sm font-semibold group-hover:underline">
                  {item.title}
                </h3>
                {item.caption ? (
                  <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-0.5 line-clamp-1 text-xs">
                    {item.caption}
                  </p>
                ) : null}
              </div>
              <span
                style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-fg-muted)' }}
                className="shrink-0 text-[11px]"
              >
                {String(idx + 1).padStart(2, '0')}
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
      {lightboxModal}
    </Section>
  );
}

const QUICK_TIME_SLOTS = ['09:30', '11:00', '13:30', '15:00', '16:30'];

function parseEventDate(dateStr) {
  if (!dateStr) return { day: 'TBA', month: '', year: '' };
  const parsed = new Date(`${dateStr}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) {
    return { day: String(dateStr).slice(0, 6), month: '', year: '' };
  }
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  return {
    day: String(parsed.getUTCDate()).padStart(2, '0'),
    month: months[parsed.getUTCMonth()] || '',
    year: String(parsed.getUTCFullYear())
  };
}

export function BookingBlock({ layout = 'booking-split', data = {}, dbData = {}, previewMode = false }) {
  const { eyebrow, heading, description } = data;
  const services = dbData.bookingServices?.length ? dbData.bookingServices : data.services || [];
  const [selectedService, setSelectedService] = useState(services[0]?.id || services[0]?.name || '');
  const [form, setForm] = useState({ name: '', email: '', phone: '', date: '', time: '11:00', notes: '' });
  const [status, setStatus] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  const activeServiceObj = useMemo(
    () => services.find((s) => (s.id || s.name) === selectedService) || services[0] || null,
    [services, selectedService]
  );

  async function handleSubmit(e) {
    e.preventDefault();
    setStatus(null);
    if (previewMode) {
      setStatus({ ok: true, text: 'Preview mode: booking request simulated.' });
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/public/booking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, serviceId: selectedService })
      });
      if (!res.ok) throw new Error('Could not submit booking.');
      setStatus({ ok: true, text: 'Booking requested! We will confirm your slot by email shortly.' });
      setForm({ name: '', email: '', phone: '', date: '', time: '11:00', notes: '' });
    } catch (err) {
      setStatus({ ok: false, text: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  function renderBookingForm({ showServiceSelect = true, compact = false } = {}) {
    return (
      <form onSubmit={handleSubmit} className="space-y-4">
        {activeServiceObj ? (
          <div
            style={{
              backgroundColor: 'var(--bc-surface-muted)',
              border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
              borderRadius: 'var(--bc-radius-md, 8px)'
            }}
            className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
          >
            <div>
              <span style={{ color: 'var(--bc-fg-muted)' }} className="block text-[11px]">
                Selected service
              </span>
              <span className="font-semibold">{activeServiceObj.name}</span>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline">{activeServiceObj.durationMins || 60} mins</Badge>
              <Badge variant="accent">
                {Number(activeServiceObj.price) > 0 ? formatGbp(activeServiceObj.price) : 'Free'}
              </Badge>
            </div>
          </div>
        ) : null}

        {showServiceSelect && services.length > 0 ? (
          <label className="block space-y-1.5 text-sm">
            <span style={{ color: 'var(--bc-fg-muted)' }} className="text-xs font-medium">
              Service *
            </span>
            <select
              value={selectedService}
              onChange={(e) => setSelectedService(e.target.value)}
              style={{
                backgroundColor: 'var(--bc-bg)',
                color: 'var(--bc-fg)',
                border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
                borderRadius: 'var(--bc-radius-sm, 6px)'
              }}
              className="w-full px-3.5 py-2.5 text-sm outline-none"
            >
              {services.map((s) => (
                <option key={s.id || s.name} value={s.id || s.name}>
                  {s.name} ({s.durationMins || 60} mins — {Number(s.price) > 0 ? formatGbp(s.price) : 'Free'})
                </option>
              ))}
            </select>
          </label>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <InputField
            label="Preferred Date"
            type="date"
            name="date"
            required
            value={form.date}
            onChange={(e) => setForm({ ...form, date: e.target.value })}
          />
          <InputField
            label="Preferred Time"
            type="time"
            name="time"
            required
            value={form.time}
            onChange={(e) => setForm({ ...form, time: e.target.value })}
          />
        </div>

        <div>
          <span style={{ color: 'var(--bc-fg-muted)' }} className="mb-2 block text-xs font-medium">
            Quick time slots
          </span>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_TIME_SLOTS.map((slot) => {
              const active = form.time === slot;
              return (
                <button
                  key={slot}
                  type="button"
                  onClick={() => setForm({ ...form, time: slot })}
                  style={{
                    backgroundColor: active ? 'var(--bc-primary)' : 'var(--bc-surface)',
                    color: active ? 'var(--bc-primary-fg)' : 'var(--bc-fg)',
                    border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
                    borderRadius: 'var(--bc-radius-sm, 6px)',
                    fontFamily: 'var(--bc-font-mono)'
                  }}
                  className="cursor-pointer px-2.5 py-1.5 text-xs font-medium transition-opacity hover:opacity-85"
                >
                  {slot}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <InputField
            label="Full Name"
            name="name"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <InputField
            label="Email"
            type="email"
            name="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </div>

        {!compact ? (
          <InputField
            label="Notes"
            name="notes"
            rows={3}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Any preferences or questions..."
          />
        ) : null}

        <ActionButton type="submit" variant="primary" disabled={submitting} className="w-full sm:w-auto">
          {submitting ? 'Submitting...' : 'Request Appointment'}
        </ActionButton>

        {status ? (
          <p
            style={{
              backgroundColor: 'var(--bc-surface-muted)',
              border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
              borderRadius: 'var(--bc-radius-sm, 6px)',
              color: status.ok ? 'var(--bc-accent)' : '#dc2626'
            }}
            className="px-3.5 py-2.5 text-xs font-medium"
          >
            {status.text}
          </p>
        ) : null}
      </form>
    );
  }

  if (layout === 'booking-card') {
    return (
      <Section muted>
        <div className="mx-auto max-w-2xl">
          <div className="text-center">
            <Eyebrow>{eyebrow}</Eyebrow>
            <SectionTitle className="mt-2">{heading}</SectionTitle>
            {description ? (
              <p style={{ color: 'var(--bc-fg-muted)' }} className="mx-auto mt-3 max-w-xl text-sm leading-relaxed">
                {description}
              </p>
            ) : null}
          </div>

          {services.length > 0 ? (
            <div className="mt-7 flex flex-wrap justify-center gap-2">
              {services.map((s) => {
                const id = s.id || s.name;
                const active = selectedService === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSelectedService(id)}
                    style={{
                      backgroundColor: active ? 'var(--bc-primary)' : 'var(--bc-surface)',
                      color: active ? 'var(--bc-primary-fg)' : 'var(--bc-fg)',
                      border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
                      borderRadius: 'var(--bc-radius-pill, 9999px)'
                    }}
                    className="cursor-pointer px-4 py-2 text-xs font-semibold transition-opacity hover:opacity-85"
                  >
                    {s.name} · {Number(s.price) > 0 ? formatGbp(s.price) : 'Free'}
                  </button>
                );
              })}
            </div>
          ) : null}

          <Card elevated className="mt-6">
            {renderBookingForm({ showServiceSelect: false })}
          </Card>
        </div>
      </Section>
    );
  }

  if (layout === 'booking-services') {
    return (
      <Section>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <Eyebrow>{eyebrow}</Eyebrow>
            <SectionTitle className="mt-2">{heading}</SectionTitle>
            {description ? (
              <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-3 text-sm leading-relaxed">
                {description}
              </p>
            ) : null}
          </div>
          <Badge variant="outline">{services.length} bookable sessions</Badge>
        </div>

        <div
          className={`mt-10 grid gap-5 ${
            services.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-2 lg:grid-cols-3'
          }`}
        >
          {services.map((s) => {
            const id = s.id || s.name;
            const active = selectedService === id;
            return (
              <Card
                key={id}
                elevated={active}
                style={active ? { borderColor: 'var(--bc-accent)' } : {}}
                className="flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="muted">{s.durationMins || 60} mins</Badge>
                    <span
                      style={{ fontFamily: 'var(--bc-font-display)', color: 'var(--bc-accent)' }}
                      className="text-xl font-semibold tabular-nums"
                    >
                      {Number(s.price) > 0 ? formatGbp(s.price) : 'Free'}
                    </span>
                  </div>
                  <h3 style={{ fontFamily: 'var(--bc-font-display)' }} className="mt-4 text-xl font-semibold">
                    {s.name}
                  </h3>
                  <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-2 text-sm leading-relaxed">
                    {s.description}
                  </p>
                </div>

                <div className="mt-6">
                  <ActionButton
                    variant={active ? 'primary' : 'outline'}
                    className="w-full"
                    onClick={() => {
                      setSelectedService(id);
                      setStatus(null);
                      setSheetOpen(true);
                    }}
                  >
                    Book This Session
                  </ActionButton>
                </div>
              </Card>
            );
          })}
        </div>

        <SlideSheet
          open={sheetOpen}
          onClose={() => setSheetOpen(false)}
          title={activeServiceObj?.name || 'Book an Appointment'}
          subtitle="Pick a preferred date and time — we confirm by email."
        >
          {renderBookingForm({ showServiceSelect: true })}
        </SlideSheet>
      </Section>
    );
  }

  return (
    <Section>
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <Eyebrow>{eyebrow}</Eyebrow>
          <SectionTitle className="mt-2">{heading}</SectionTitle>
          {description ? (
            <p style={{ color: 'var(--bc-fg-muted)' }} className="text-sm leading-relaxed">
              {description}
            </p>
          ) : null}

          <div className="space-y-3 pt-2">
            {services.map((s) => {
              const id = s.id || s.name;
              const active = selectedService === id;
              return (
                <button
                  type="button"
                  key={id}
                  onClick={() => setSelectedService(id)}
                  style={{
                    backgroundColor: active ? 'var(--bc-surface-muted)' : 'var(--bc-surface)',
                    border: `var(--bc-border-w, 1px) solid ${active ? 'var(--bc-accent)' : 'var(--bc-border)'}`,
                    borderRadius: 'var(--bc-radius-md, 8px)'
                  }}
                  className="block w-full cursor-pointer p-4 text-left transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 font-semibold">
                      <span
                        style={{
                          backgroundColor: active ? 'var(--bc-accent)' : 'transparent',
                          border: `1.5px solid ${active ? 'var(--bc-accent)' : 'var(--bc-border)'}`
                        }}
                        className="inline-block h-3 w-3 shrink-0 rounded-full"
                      />
                      <span>{s.name}</span>
                    </span>
                    <span
                      style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-accent)' }}
                      className="text-xs font-semibold tabular-nums"
                    >
                      {Number(s.price) > 0 ? formatGbp(s.price) : 'Free'}
                    </span>
                  </div>
                  <div style={{ color: 'var(--bc-fg-muted)' }} className="mt-1.5 pl-5 text-xs leading-relaxed">
                    <span style={{ fontFamily: 'var(--bc-font-mono)' }}>{s.durationMins || 60} mins</span>
                    {s.description ? ` · ${s.description}` : ''}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7">
          <Card elevated>{renderBookingForm({ showServiceSelect: true })}</Card>
        </div>
      </div>
    </Section>
  );
}

export function EventsBlock({ layout = 'events-list', data = {}, dbData = {}, previewMode = false }) {
  const { eyebrow, heading, description } = data;
  const events = dbData.events?.length ? dbData.events : data.events || [];
  const [rsvpEvent, setRsvpEvent] = useState(null);
  const [rsvp, setRsvp] = useState({ name: '', email: '', guests: 1 });
  const [feedback, setFeedback] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function submitRsvp(e) {
    e.preventDefault();
    if (!rsvpEvent) return;
    if (previewMode) {
      setFeedback(`Preview mode: ${rsvp.guests} seat(s) reserved for "${rsvpEvent.title}".`);
      setRsvpEvent(null);
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/public/events/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventId: rsvpEvent.id, ...rsvp })
      });
      setFeedback(res.ok ? 'Your seat is reserved! Check your email for details.' : 'Could not complete RSVP.');
      if (res.ok) {
        setRsvpEvent(null);
        setRsvp({ name: '', email: '', guests: 1 });
      }
    } finally {
      setSubmitting(false);
    }
  }

  function renderSeatMeter(ev, inverted = false) {
    const cap = Number(ev.capacity || 0);
    const left = typeof ev.seatsLeft === 'number' ? ev.seatsLeft : null;
    if (!cap || left === null) return null;
    const filledPct = Math.max(8, Math.min(100, Math.round(((cap - left) / cap) * 100)));
    const low = left <= Math.max(3, Math.floor(cap * 0.25));

    return (
      <div className="space-y-1.5">
        <div
          style={{
            fontFamily: 'var(--bc-font-mono)',
            color: inverted ? 'var(--bc-primary-fg)' : 'var(--bc-fg-muted)'
          }}
          className="flex items-center justify-between gap-2 text-[11px]"
        >
          <span>{left > 0 ? `${left} of ${cap} seats remaining` : 'Sold out'}</span>
          {low && left > 0 ? (
            <span style={{ color: inverted ? 'var(--bc-primary-fg)' : 'var(--bc-accent)' }} className="font-semibold">
              Filling fast
            </span>
          ) : null}
        </div>
        <div
          style={{
            backgroundColor: inverted ? 'rgba(255,255,255,0.2)' : 'var(--bc-surface-muted)',
            borderRadius: 'var(--bc-radius-pill, 9999px)'
          }}
          className="h-1.5 w-full overflow-hidden"
        >
          <div
            style={{
              width: `${filledPct}%`,
              backgroundColor: inverted ? 'var(--bc-primary-fg)' : 'var(--bc-accent)',
              borderRadius: 'var(--bc-radius-pill, 9999px)'
            }}
            className="h-full transition-all"
          />
        </div>
      </div>
    );
  }

  const rsvpModal = (
    <DialogModal
      open={Boolean(rsvpEvent)}
      onClose={() => setRsvpEvent(null)}
      title={rsvpEvent ? `Reserve seat — ${rsvpEvent.title}` : 'Reserve Seat'}
      maxWidth="max-w-lg"
    >
      {rsvpEvent ? (
        <form onSubmit={submitRsvp} className="space-y-4 p-6">
          <div
            style={{
              backgroundColor: 'var(--bc-surface-muted)',
              border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
              borderRadius: 'var(--bc-radius-md, 8px)'
            }}
            className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
          >
            <span style={{ fontFamily: 'var(--bc-font-mono)' }}>
              {rsvpEvent.date} · {rsvpEvent.time || '10:00'} · {rsvpEvent.location}
            </span>
            <Badge variant="accent">
              {Number(rsvpEvent.price) > 0 ? formatGbp(rsvpEvent.price) : 'Free Entry'}
            </Badge>
          </div>

          <InputField
            label="Your Name"
            required
            value={rsvp.name}
            onChange={(e) => setRsvp({ ...rsvp, name: e.target.value })}
          />
          <InputField
            label="Email"
            type="email"
            required
            value={rsvp.email}
            onChange={(e) => setRsvp({ ...rsvp, email: e.target.value })}
          />

          <div className="flex items-center justify-between gap-4 pt-1">
            <span style={{ color: 'var(--bc-fg-muted)' }} className="text-xs font-medium">
              Number of guests
            </span>
            <div
              style={{
                border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
                borderRadius: 'var(--bc-radius-sm, 6px)'
              }}
              className="inline-flex items-center"
            >
              <button
                type="button"
                onClick={() => setRsvp((r) => ({ ...r, guests: Math.max(1, r.guests - 1) }))}
                className="cursor-pointer px-3 py-1.5 text-sm font-semibold hover:opacity-75"
              >
                −
              </button>
              <span
                style={{ fontFamily: 'var(--bc-font-mono)' }}
                className="min-w-[2.25rem] text-center text-xs font-semibold tabular-nums"
              >
                {rsvp.guests}
              </span>
              <button
                type="button"
                onClick={() => setRsvp((r) => ({ ...r, guests: Math.min(6, r.guests + 1) }))}
                className="cursor-pointer px-3 py-1.5 text-sm font-semibold hover:opacity-75"
              >
                +
              </button>
            </div>
          </div>

          <div className="pt-2">
            <ActionButton type="submit" variant="primary" disabled={submitting} className="w-full">
              {submitting ? 'Reserving...' : 'Confirm Seat'}
            </ActionButton>
          </div>
        </form>
      ) : null}
    </DialogModal>
  );

  const feedbackBanner = feedback ? (
    <div
      style={{
        backgroundColor: 'var(--bc-surface-muted)',
        border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
        borderRadius: 'var(--bc-radius-md, 8px)',
        color: 'var(--bc-accent)'
      }}
      className="mt-6 px-4 py-3 text-sm font-medium"
    >
      {feedback}
    </div>
  ) : null;

  if (layout === 'events-featured' && events.length > 0) {
    const [lead, ...rest] = events;
    const leadDate = parseEventDate(lead.date);

    return (
      <Section>
        <div className="max-w-2xl">
          <Eyebrow>{eyebrow}</Eyebrow>
          <SectionTitle className="mt-2">{heading}</SectionTitle>
          {description ? (
            <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-2 text-sm leading-relaxed">
              {description}
            </p>
          ) : null}
        </div>
        {feedbackBanner}

        <div
          style={{
            backgroundColor: 'var(--bc-primary)',
            color: 'var(--bc-primary-fg)',
            border: 'var(--bc-border-w, 1px) solid var(--bc-primary)',
            borderRadius: 'var(--bc-radius-lg, 12px)',
            boxShadow: 'var(--bc-shadow-md, none)'
          }}
          className="mt-9 grid gap-8 p-7 sm:p-10 lg:grid-cols-12 lg:items-center"
        >
          <div className="lg:col-span-3">
            <div
              style={{
                border: '1px solid rgba(255,255,255,0.25)',
                borderRadius: 'var(--bc-radius-md, 8px)'
              }}
              className="inline-flex min-w-[7.5rem] flex-col items-center px-6 py-5 text-center"
            >
              <span style={{ fontFamily: 'var(--bc-font-mono)' }} className="text-xs tracking-[0.16em] opacity-80">
                {leadDate.month || 'DATE'}
              </span>
              <span style={{ fontFamily: 'var(--bc-font-display)' }} className="mt-1 text-5xl font-semibold leading-none tabular-nums">
                {leadDate.day}
              </span>
              {leadDate.year ? (
                <span style={{ fontFamily: 'var(--bc-font-mono)' }} className="mt-2 text-[11px] opacity-70">
                  {leadDate.year}
                </span>
              ) : null}
            </div>
          </div>

          <div className="lg:col-span-6">
            <span style={{ fontFamily: 'var(--bc-font-mono)' }} className="text-xs uppercase tracking-[0.14em] opacity-80">
              Featured Gathering · {lead.time || '10:00'} · {lead.location}
            </span>
            <h3 style={{ fontFamily: 'var(--bc-font-display)' }} className="mt-2 text-2xl font-semibold sm:text-3xl">
              {lead.title}
            </h3>
            <p className="mt-3 text-sm leading-relaxed opacity-85">{lead.description}</p>
            <div className="mt-5 max-w-sm">{renderSeatMeter(lead, true)}</div>
          </div>

          <div className="flex flex-col items-start gap-3 lg:col-span-3 lg:items-end">
            <div style={{ fontFamily: 'var(--bc-font-display)' }} className="text-2xl font-semibold tabular-nums">
              {Number(lead.price) > 0 ? formatGbp(lead.price) : 'Free Entry'}
            </div>
            <ActionButton
              variant="accent"
              className="w-full lg:w-auto"
              onClick={() => {
                setFeedback('');
                setRsvpEvent(lead);
              }}
            >
              Reserve Your Seat
            </ActionButton>
          </div>
        </div>

        {rest.length > 0 ? (
          <div className="mt-10">
            <p
              style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-fg-muted)' }}
              className="mb-3 text-[11px] font-medium uppercase tracking-[0.14em]"
            >
              More Upcoming Dates
            </p>
            <div
              style={{ borderColor: 'var(--bc-border)' }}
              className="divide-y divide-[var(--bc-border)] border-y"
            >
              {rest.map((ev) => {
                const d = parseEventDate(ev.date);
                return (
                  <div key={ev.id || ev.title} className="flex flex-wrap items-center justify-between gap-4 py-4">
                    <div className="flex items-center gap-4">
                      <span
                        style={{
                          fontFamily: 'var(--bc-font-mono)',
                          color: 'var(--bc-accent)',
                          backgroundColor: 'var(--bc-surface-muted)',
                          borderRadius: 'var(--bc-radius-sm, 6px)'
                        }}
                        className="px-2.5 py-1 text-xs font-semibold"
                      >
                        {d.day} {d.month}
                      </span>
                      <div>
                        <h4 style={{ fontFamily: 'var(--bc-font-display)' }} className="text-base font-semibold">
                          {ev.title}
                        </h4>
                        <p style={{ color: 'var(--bc-fg-muted)' }} className="text-xs">
                          {ev.time || '10:00'} · {ev.location}
                        </p>
                      </div>
                    </div>
                    <ActionButton
                      variant="outline"
                      className="!px-3.5 !py-1.5 !text-xs"
                      onClick={() => {
                        setFeedback('');
                        setRsvpEvent(ev);
                      }}
                    >
                      {Number(ev.price) > 0 ? `Reserve (${formatGbp(ev.price)})` : 'RSVP Free'}
                    </ActionButton>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {rsvpModal}
      </Section>
    );
  }

  if (layout === 'events-cards') {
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
          <Badge variant="outline">{events.length} upcoming</Badge>
        </div>
        {feedbackBanner}

        <div
          className={`mt-10 grid gap-5 ${
            events.length === 1 ? 'max-w-xl' : events.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-2 lg:grid-cols-3'
          }`}
        >
          {events.map((ev) => {
            const d = parseEventDate(ev.date);
            return (
              <Card key={ev.id || ev.title} className="flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div
                      style={{
                        backgroundColor: 'var(--bc-surface-muted)',
                        border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
                        borderRadius: 'var(--bc-radius-sm, 6px)'
                      }}
                      className="flex min-w-[3.5rem] flex-col items-center px-2.5 py-2 text-center"
                    >
                      <span
                        style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-accent)' }}
                        className="text-[10px] font-semibold tracking-wider"
                      >
                        {d.month || 'DATE'}
                      </span>
                      <span style={{ fontFamily: 'var(--bc-font-display)' }} className="text-xl font-semibold leading-tight tabular-nums">
                        {d.day}
                      </span>
                    </div>
                    <Badge variant={Number(ev.price) > 0 ? 'primary' : 'accent'}>
                      {Number(ev.price) > 0 ? formatGbp(ev.price) : 'Free'}
                    </Badge>
                  </div>

                  <h3 style={{ fontFamily: 'var(--bc-font-display)' }} className="mt-5 text-xl font-semibold leading-snug">
                    {ev.title}
                  </h3>
                  <p style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-fg-muted)' }} className="mt-1.5 text-xs">
                    {ev.time || '10:00'} · {ev.location}
                  </p>
                  <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-3 text-sm leading-relaxed">
                    {ev.description}
                  </p>
                </div>

                <div className="mt-6 space-y-4">
                  {renderSeatMeter(ev)}
                  <ActionButton
                    variant="primary"
                    className="w-full"
                    onClick={() => {
                      setFeedback('');
                      setRsvpEvent(ev);
                    }}
                  >
                    {Number(ev.price) > 0 ? `Reserve (${formatGbp(ev.price)})` : 'RSVP Free'}
                  </ActionButton>
                </div>
              </Card>
            );
          })}
        </div>

        {rsvpModal}
      </Section>
    );
  }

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
        <span style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-fg-muted)' }} className="text-xs">
          {events.length} scheduled
        </span>
      </div>
      {feedbackBanner}

      <div
        style={{ borderColor: 'var(--bc-border)' }}
        className="mt-10 divide-y divide-[var(--bc-border)] border-y"
      >
        {events.map((ev) => {
          const d = parseEventDate(ev.date);
          return (
            <div key={ev.id || ev.title} className="grid gap-6 py-7 md:grid-cols-12 md:items-center">
              <div className="flex items-baseline gap-2 md:col-span-2 md:flex-col md:gap-0">
                <span
                  style={{ fontFamily: 'var(--bc-font-display)' }}
                  className="text-3xl font-semibold leading-none tabular-nums sm:text-4xl"
                >
                  {d.day}
                </span>
                <span
                  style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-accent)' }}
                  className="text-xs font-semibold uppercase tracking-wider md:mt-1"
                >
                  {d.month} {d.year}
                </span>
              </div>

              <div className="md:col-span-7">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline">{ev.time || '10:00'}</Badge>
                  {ev.location ? <Badge variant="muted">{ev.location}</Badge> : null}
                </div>
                <h3 style={{ fontFamily: 'var(--bc-font-display)' }} className="mt-2.5 text-xl font-semibold">
                  {ev.title}
                </h3>
                <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-1.5 max-w-xl text-sm leading-relaxed">
                  {ev.description}
                </p>
                <div className="mt-4 max-w-xs">{renderSeatMeter(ev)}</div>
              </div>

              <div className="flex items-center justify-between gap-4 md:col-span-3 md:flex-col md:items-end">
                <span style={{ fontFamily: 'var(--bc-font-display)' }} className="text-xl font-semibold tabular-nums">
                  {Number(ev.price) > 0 ? formatGbp(ev.price) : 'Free'}
                </span>
                <ActionButton
                  variant="primary"
                  onClick={() => {
                    setFeedback('');
                    setRsvpEvent(ev);
                  }}
                >
                  {Number(ev.price) > 0 ? 'Reserve Seat' : 'RSVP Free'}
                </ActionButton>
              </div>
            </div>
          );
        })}
      </div>

      {rsvpModal}
    </Section>
  );
}

export function JobsBlock({ layout = 'jobs-list', data = {}, dbData = {}, previewMode = false }) {
  const { eyebrow, heading, description } = data;
  const roles = dbData.jobs?.length ? dbData.jobs : data.roles || [];
  const [applyingId, setApplyingId] = useState(null);
  const [app, setApp] = useState({ name: '', email: '', note: '' });
  const [feedback, setFeedback] = useState('');

  async function submitApp(e, jobId) {
    e.preventDefault();
    if (previewMode) {
      setFeedback('Preview mode: application simulated.');
      setApplyingId(null);
      return;
    }
    const res = await fetch('/api/public/jobs/apply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jobId, ...app })
    });
    setFeedback(res.ok ? 'Application received — thank you for applying.' : 'Could not send application.');
    if (res.ok) setApplyingId(null);
  }

  return (
    <Section>
      <Eyebrow>{eyebrow}</Eyebrow>
      <SectionTitle className="mt-2">{heading}</SectionTitle>
      {description ? <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-2 text-sm">{description}</p> : null}
      {feedback ? <p style={{ color: 'var(--bc-accent)' }} className="mt-4 text-sm font-medium">{feedback}</p> : null}
      <div className={layout === 'jobs-cards' ? 'mt-8 grid gap-5 md:grid-cols-2' : 'mt-8 space-y-4'}>
        {roles.map((role) => (
          <Card key={role.id || role.title}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h3 style={{ fontFamily: 'var(--bc-font-display)' }} className="text-xl font-semibold">
                  {role.title}
                </h3>
                <p style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-fg-muted)' }} className="mt-1 text-xs">
                  {role.location} · {role.type} {role.salary ? `· ${role.salary}` : ''}
                </p>
                <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-2 text-sm">
                  {role.description}
                </p>
              </div>
              <ActionButton variant="outline" onClick={() => setApplyingId(applyingId === role.id ? null : role.id)}>
                Apply Now
              </ActionButton>
            </div>
            {applyingId === role.id ? (
              <form onSubmit={(e) => submitApp(e, role.id)} className="mt-5 space-y-3 border-t border-[var(--bc-border)] pt-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <InputField label="Full Name" required value={app.name} onChange={(e) => setApp({ ...app, name: e.target.value })} />
                  <InputField label="Email" type="email" required value={app.email} onChange={(e) => setApp({ ...app, email: e.target.value })} />
                </div>
                <InputField label="Short Introduction / Portfolio Link" rows={3} required value={app.note} onChange={(e) => setApp({ ...app, note: e.target.value })} />
                <ActionButton type="submit" variant="primary">
                  Submit Application
                </ActionButton>
              </form>
            ) : null}
          </Card>
        ))}
      </div>
    </Section>
  );
}

export function StoreBlock({ layout = 'store-grid', data = {}, dbData = {}, previewMode = false }) {
  const { eyebrow, heading, description } = data;
  const products = dbData.products?.length ? dbData.products : data.products || [];
  const categories = useMemo(
    () => ['All', ...Array.from(new Set(products.map((p) => p.category).filter(Boolean)))],
    [products]
  );

  const [selectedCategory, setSelectedCategory] = useState('All');
  const [priceBand, setPriceBand] = useState('all');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('featured');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [basket, setBasket] = useState([]);
  const [bagOpen, setBagOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState(null);
  const [quickViewQty, setQuickViewQty] = useState(1);
  const [checkoutStatus, setCheckoutStatus] = useState('');

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      if (inStockOnly && !(Number(p.stock || 0) > 0)) return false;
      const price = Number(p.price || 0);
      if (priceBand === 'under-15' && price >= 15) return false;
      if (priceBand === '15-30' && (price < 15 || price > 30)) return false;
      if (priceBand === 'over-30' && price <= 30) return false;
      if (q) {
        const hay = `${p.name || ''} ${p.category || ''} ${p.description || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'price-asc') sorted.sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
    if (sortBy === 'price-desc') sorted.sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
    if (sortBy === 'name-asc') sorted.sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
    return sorted;
  }, [products, selectedCategory, inStockOnly, priceBand, searchQuery, sortBy]);

  const itemCount = basket.reduce((sum, item) => sum + item.qty, 0);
  const subtotal = basket.reduce((sum, item) => sum + Number(item.price || 0) * item.qty, 0);
  const freeShippingThreshold = 50;
  const remainingForFreeShipping = Math.max(0, freeShippingThreshold - subtotal);
  const shippingProgress = Math.min(100, (subtotal / freeShippingThreshold) * 100);

  const addToBasket = (product, qty = 1, openDrawer = true) => {
    setCheckoutStatus('');
    setBasket((prev) => {
      const existing = prev.find((i) => i.id === product.id);
      if (existing) {
        return prev.map((i) => (i.id === product.id ? { ...i, qty: i.qty + qty } : i));
      }
      return [...prev, { ...product, qty }];
    });
    if (openDrawer) setBagOpen(true);
  };

  const updateQty = (productId, delta) => {
    setBasket((prev) =>
      prev
        .map((i) => (i.id === productId ? { ...i, qty: i.qty + delta } : i))
        .filter((i) => i.qty > 0)
    );
  };

  const removeFromBasket = (productId) => {
    setBasket((prev) => prev.filter((i) => i.id !== productId));
  };

  const resetFilters = () => {
    setSelectedCategory('All');
    setPriceBand('all');
    setInStockOnly(false);
    setSearchQuery('');
    setSortBy('featured');
  };

  const activeFilterCount =
    (selectedCategory !== 'All' ? 1 : 0) +
    (priceBand !== 'all' ? 1 : 0) +
    (inStockOnly ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0);

  async function handleCheckout() {
    if (basket.length === 0) return;
    if (previewMode) {
      setCheckoutStatus('Preview mode: Stripe UK checkout session ready.');
      return;
    }
    try {
      const res = await fetch('/api/public/store/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: basket.map((i) => ({ productId: i.id, quantity: i.qty })) })
      });
      const json = await res.json().catch(() => ({}));
      if (json.url) {
        window.location.href = json.url;
        return;
      }
      setCheckoutStatus(json.message || 'Order draft created.');
    } catch {
      setCheckoutStatus('Checkout could not be started.');
    }
  }

  const inputChromeStyle = {
    backgroundColor: 'var(--bc-surface)',
    color: 'var(--bc-fg)',
    border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
    borderRadius: 'var(--bc-radius-sm, 6px)'
  };

  const openQuickView = (product) => {
    setQuickViewProduct(product);
    setQuickViewQty(1);
  };

  const renderProductCard = (p, idx) => {
    const stock = Number(p.stock || 0);
    const badgeLabel = p.badge || (stock > 0 && stock <= 5 ? `Only ${stock} left` : null);

    return (
      <article key={p.id || idx} className="group flex flex-col">
        <div
          style={{
            borderRadius: 'var(--bc-radius-md, 8px)',
            backgroundColor: 'var(--bc-surface-muted)'
          }}
          className="relative overflow-hidden"
        >
          <div onClick={() => openQuickView(p)} className="cursor-pointer">
            <MediaFrame
              url={p.imageUrl}
              alt={p.name}
              aspect="4 / 5"
              label={p.category || 'Product'}
              imgClassName="group-hover:scale-[1.04]"
            />
          </div>

          {badgeLabel ? (
            <div className="pointer-events-none absolute top-3 left-3">
              <Badge variant={stock > 0 && stock <= 5 ? 'accent' : 'primary'}>{badgeLabel}</Badge>
            </div>
          ) : null}

          {/* Hover Quick Actions Bar */}
          <div className="absolute inset-x-3 bottom-3 flex translate-y-2 items-center gap-2 opacity-0 transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100 focus-within:translate-y-0 focus-within:opacity-100">
            <button
              type="button"
              onClick={() => addToBasket(p, 1, true)}
              style={{
                backgroundColor: 'var(--bc-primary)',
                color: 'var(--bc-primary-fg)',
                borderRadius: 'var(--bc-radius-sm, 6px)'
              }}
              className="flex-1 cursor-pointer px-3 py-2 text-xs font-semibold shadow-sm transition-opacity hover:opacity-95"
            >
              + Quick Add
            </button>
            <button
              type="button"
              onClick={() => openQuickView(p)}
              style={{
                backgroundColor: 'var(--bc-surface)',
                color: 'var(--bc-fg)',
                border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
                borderRadius: 'var(--bc-radius-sm, 6px)'
              }}
              className="cursor-pointer px-3 py-2 text-xs font-medium shadow-sm transition-opacity hover:opacity-90"
            >
              View
            </button>
          </div>
        </div>

        <div className="mt-3.5 flex flex-1 flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-3">
              <button
                type="button"
                onClick={() => openQuickView(p)}
                style={{ fontFamily: 'var(--bc-font-display)' }}
                className="cursor-pointer text-left text-base font-semibold leading-snug hover:underline"
              >
                {p.name}
              </button>
              <span
                style={{ fontFamily: 'var(--bc-font-mono)' }}
                className="shrink-0 text-sm font-semibold tabular-nums"
              >
                {formatGbp(p.price)}
              </span>
            </div>
            <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-1 line-clamp-2 text-xs leading-relaxed">
              {p.description}
            </p>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 pt-1">
            <span style={{ color: 'var(--bc-fg-muted)', fontFamily: 'var(--bc-font-mono)' }} className="text-[11px]">
              {p.category ? `${p.category} · ` : ''}
              {stock > 0 ? `${stock} in stock` : 'Made to order'}
            </span>
            <button
              type="button"
              onClick={() => addToBasket(p, 1, true)}
              style={{ color: 'var(--bc-accent)', fontFamily: 'var(--bc-font-mono)' }}
              className="cursor-pointer text-[11px] font-semibold hover:underline sm:hidden"
            >
              + Add
            </button>
          </div>
        </div>
      </article>
    );
  };

  const bagButton = (
    <button
      type="button"
      onClick={() => setBagOpen(true)}
      style={{
        backgroundColor: itemCount > 0 ? 'var(--bc-primary)' : 'var(--bc-surface)',
        color: itemCount > 0 ? 'var(--bc-primary-fg)' : 'var(--bc-fg)',
        border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
        borderRadius: 'var(--bc-radius-pill, 9999px)'
      }}
      className="inline-flex cursor-pointer items-center gap-2 px-4 py-2 text-xs font-semibold transition-opacity hover:opacity-90"
    >
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-4 w-4">
        <path strokeLinecap="round" strokeLinejoin="round" d="M6 7V5a4 4 0 118 0v2m-9 0h10l1 10H4L5 7z" />
      </svg>
      <span>Bag ({itemCount})</span>
      {itemCount > 0 ? (
        <span style={{ fontFamily: 'var(--bc-font-mono)' }} className="opacity-85">
          · {formatGbp(subtotal)}
        </span>
      ) : null}
    </button>
  );

  const filterControls = (
    <div className="space-y-3">
      <div>
        <label style={{ color: 'var(--bc-fg-muted)' }} className="mb-1.5 block text-xs font-medium">
          Sort By
        </label>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          style={inputChromeStyle}
          className="w-full px-3 py-2 text-xs font-medium outline-none"
        >
          <option value="featured">Featured</option>
          <option value="price-asc">Price: Low to High</option>
          <option value="price-desc">Price: High to Low</option>
          <option value="name-asc">Name: A to Z</option>
        </select>
      </div>

      <FilterAccordion
        title="Category"
        defaultOpen
        badge={selectedCategory !== 'All' ? '1' : null}
      >
        <div className="space-y-2">
          {categories.map((cat) => {
            const count =
              cat === 'All' ? products.length : products.filter((p) => p.category === cat).length;
            return (
              <label key={cat} className="flex cursor-pointer items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="bc-store-cat"
                    checked={selectedCategory === cat}
                    onChange={() => setSelectedCategory(cat)}
                    style={{ accentColor: 'var(--bc-accent)' }}
                  />
                  <span>{cat}</span>
                </span>
                <span style={{ color: 'var(--bc-fg-muted)', fontFamily: 'var(--bc-font-mono)' }} className="text-[11px]">
                  {count}
                </span>
              </label>
            );
          })}
        </div>
      </FilterAccordion>

      <FilterAccordion
        title="Price Range"
        defaultOpen
        badge={priceBand !== 'all' ? '1' : null}
      >
        <div className="space-y-2 text-xs">
          {[
            { id: 'all', label: 'All prices' },
            { id: 'under-15', label: 'Under £15' },
            { id: '15-30', label: '£15 – £30' },
            { id: 'over-30', label: 'Over £30' }
          ].map((band) => (
            <label key={band.id} className="flex cursor-pointer items-center gap-2">
              <input
                type="radio"
                name="bc-store-price"
                checked={priceBand === band.id}
                onChange={() => setPriceBand(band.id)}
                style={{ accentColor: 'var(--bc-accent)' }}
              />
              <span>{band.label}</span>
            </label>
          ))}
        </div>
      </FilterAccordion>

      <FilterAccordion title="Availability" defaultOpen={false} badge={inStockOnly ? '1' : null}>
        <label className="flex cursor-pointer items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => setInStockOnly(e.target.checked)}
            style={{ accentColor: 'var(--bc-accent)' }}
          />
          <span>In stock only</span>
        </label>
      </FilterAccordion>

      {activeFilterCount > 0 ? (
        <button
          type="button"
          onClick={resetFilters}
          style={{ color: 'var(--bc-accent)', fontFamily: 'var(--bc-font-mono)' }}
          className="cursor-pointer text-xs font-medium hover:underline"
        >
          Reset filters ({activeFilterCount})
        </button>
      ) : null}
    </div>
  );

  const basketDrawer = (
    <SlideSheet
      open={bagOpen}
      onClose={() => setBagOpen(false)}
      title={`Your Bag (${itemCount})`}
      subtitle="Tracked UK delivery & local Click & Collect available at checkout"
      footer={
        basket.length > 0 ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span style={{ color: 'var(--bc-fg-muted)' }}>Subtotal</span>
              <strong style={{ fontFamily: 'var(--bc-font-mono)' }} className="text-base">
                {formatGbp(subtotal)}
              </strong>
            </div>
            <p style={{ color: 'var(--bc-fg-muted)' }} className="text-[11px]">
              Shipping &amp; UK VAT calculated cleanly at Stripe checkout.
            </p>
            {checkoutStatus ? (
              <p style={{ color: 'var(--bc-accent)' }} className="text-xs font-medium">
                {checkoutStatus}
              </p>
            ) : null}
            <ActionButton variant="primary" onClick={handleCheckout} className="w-full">
              Proceed to Checkout · {formatGbp(subtotal)}
            </ActionButton>
          </div>
        ) : null
      }
    >
      {basket.length === 0 ? (
        <div className="flex h-full flex-col items-center justify-center py-12 text-center">
          <p className="text-sm font-semibold">Your bag is currently empty</p>
          <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-1 max-w-xs text-xs">
            Add products from the collection to preview quantities, subtotal, and UK checkout.
          </p>
          <ActionButton variant="outline" onClick={() => setBagOpen(false)} className="mt-5 !text-xs">
            Continue Browsing
          </ActionButton>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Free UK Delivery Progress Bar */}
          <div
            style={{
              backgroundColor: 'var(--bc-surface-muted)',
              borderRadius: 'var(--bc-radius-sm, 6px)'
            }}
            className="p-3 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <span>
                {remainingForFreeShipping > 0 ? (
                  <>
                    Add <strong>{formatGbp(remainingForFreeShipping)}</strong> for free UK delivery
                  </>
                ) : (
                  <strong>Free UK tracked delivery unlocked</strong>
                )}
              </span>
              <span style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-fg-muted)' }}>
                {Math.round(shippingProgress)}%
              </span>
            </div>
            <div
              style={{ backgroundColor: 'var(--bc-border)' }}
              className="mt-2 h-1.5 w-full overflow-hidden rounded-full"
            >
              <div
                style={{
                  width: `${shippingProgress}%`,
                  backgroundColor: 'var(--bc-accent)'
                }}
                className="h-full rounded-full transition-all duration-300"
              />
            </div>
          </div>

          <div className="divide-y divide-[var(--bc-border)]">
            {basket.map((item) => (
              <div key={item.id} className="flex gap-3.5 py-4 first:pt-0">
                <div className="w-16 shrink-0">
                  <MediaFrame url={item.imageUrl} alt={item.name} aspect="1 / 1" label={item.category || 'Item'} />
                </div>
                <div className="flex flex-1 flex-col justify-between">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold leading-snug">{item.name}</p>
                      <p style={{ color: 'var(--bc-fg-muted)', fontFamily: 'var(--bc-font-mono)' }} className="text-xs">
                        {formatGbp(item.price)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFromBasket(item.id)}
                      style={{ color: 'var(--bc-fg-muted)' }}
                      className="cursor-pointer text-[11px] hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <div
                      style={{
                        border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
                        borderRadius: 'var(--bc-radius-sm, 6px)'
                      }}
                      className="inline-flex items-center"
                    >
                      <button
                        type="button"
                        onClick={() => updateQty(item.id, -1)}
                        className="cursor-pointer px-2.5 py-1 text-xs font-semibold"
                        aria-label="Decrease quantity"
                      >
                        −
                      </button>
                      <span style={{ fontFamily: 'var(--bc-font-mono)' }} className="px-2 text-xs">
                        {item.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQty(item.id, 1)}
                        className="cursor-pointer px-2.5 py-1 text-xs font-semibold"
                        aria-label="Increase quantity"
                      >
                        +
                      </button>
                    </div>
                    <span style={{ fontFamily: 'var(--bc-font-mono)' }} className="text-xs font-semibold">
                      {formatGbp(Number(item.price || 0) * item.qty)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </SlideSheet>
  );

  const quickViewModal = (
    <DialogModal
      open={Boolean(quickViewProduct)}
      onClose={() => setQuickViewProduct(null)}
      title={quickViewProduct?.name || 'Product details'}
      maxWidth="max-w-3xl"
    >
      {quickViewProduct ? (
        <div className="grid md:grid-cols-12">
          <div className="md:col-span-6">
            <MediaFrame
              url={quickViewProduct.imageUrl}
              alt={quickViewProduct.name}
              aspect="4 / 5"
              label={quickViewProduct.category || 'Product'}
              borderless
              className="h-full"
            />
          </div>
          <div className="flex flex-col justify-between p-6 sm:p-8 md:col-span-6">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                {quickViewProduct.category ? <Badge variant="muted">{quickViewProduct.category}</Badge> : null}
                {quickViewProduct.badge ? <Badge variant="accent">{quickViewProduct.badge}</Badge> : null}
              </div>
              <h3
                style={{ fontFamily: 'var(--bc-font-display)' }}
                className="mt-3 text-2xl font-semibold leading-tight"
              >
                {quickViewProduct.name}
              </h3>
              <p
                style={{ fontFamily: 'var(--bc-font-mono)' }}
                className="mt-2 text-xl font-semibold tabular-nums"
              >
                {formatGbp(quickViewProduct.price)}
              </p>
              <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-4 text-sm leading-relaxed">
                {quickViewProduct.description}
              </p>
              <div className="mt-5 flex items-center gap-2 text-xs">
                <span
                  style={{ backgroundColor: 'var(--bc-accent)' }}
                  className="inline-block h-2 w-2 rounded-full"
                />
                <span style={{ color: 'var(--bc-fg-muted)' }}>
                  {Number(quickViewProduct.stock || 0) > 0
                    ? `${quickViewProduct.stock} in stock · Dispatched from the UK`
                    : 'Made to order · Dispatched within 5 working days'}
                </span>
              </div>
            </div>

            <div className="mt-8 space-y-3">
              <div className="flex items-center gap-3">
                <div
                  style={{
                    border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
                    borderRadius: 'var(--bc-radius-sm, 6px)'
                  }}
                  className="inline-flex items-center"
                >
                  <button
                    type="button"
                    onClick={() => setQuickViewQty((q) => Math.max(1, q - 1))}
                    className="cursor-pointer px-3 py-2 text-sm font-semibold"
                    aria-label="Decrease quantity"
                  >
                    −
                  </button>
                  <span style={{ fontFamily: 'var(--bc-font-mono)' }} className="px-3 text-sm">
                    {quickViewQty}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuickViewQty((q) => q + 1)}
                    className="cursor-pointer px-3 py-2 text-sm font-semibold"
                    aria-label="Increase quantity"
                  >
                    +
                  </button>
                </div>
                <ActionButton
                  variant="primary"
                  className="flex-1"
                  onClick={() => {
                    addToBasket(quickViewProduct, quickViewQty, true);
                    setQuickViewProduct(null);
                  }}
                >
                  Add to Bag · {formatGbp(Number(quickViewProduct.price || 0) * quickViewQty)}
                </ActionButton>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </DialogModal>
  );

  // Layout 1: Featured Storefront Spotlight + Supporting Grid (HyperUI Storefront inspired)
  if (layout === 'store-featured' && products.length > 0) {
    const [lead, ...rest] = filteredProducts.length > 0 ? filteredProducts : products;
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
          {bagButton}
        </div>

        {/* Flagship Spotlight Banner */}
        <div
          style={{
            backgroundColor: 'var(--bc-surface)',
            border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
            borderRadius: 'var(--bc-radius-lg, 14px)',
            boxShadow: 'var(--bc-shadow-sm, none)'
          }}
          className="mt-10 grid overflow-hidden lg:grid-cols-12"
        >
          <div
            onClick={() => openQuickView(lead)}
            className="group cursor-pointer overflow-hidden lg:col-span-7"
          >
            <MediaFrame
              url={lead.imageUrl}
              alt={lead.name}
              aspect="16 / 11"
              label={lead.category || 'Featured'}
              borderless
              imgClassName="group-hover:scale-[1.03]"
              className="h-full"
            />
          </div>
          <div className="flex flex-col justify-between p-7 sm:p-10 lg:col-span-5">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="accent">{lead.badge || 'Featured Release'}</Badge>
                {lead.category ? <Badge variant="outline">{lead.category}</Badge> : null}
              </div>
              <h3
                style={{ fontFamily: 'var(--bc-font-display)' }}
                className="mt-4 text-2xl font-semibold leading-tight sm:text-3xl"
              >
                {lead.name}
              </h3>
              <p
                style={{ fontFamily: 'var(--bc-font-mono)' }}
                className="mt-2 text-xl font-semibold tabular-nums"
              >
                {formatGbp(lead.price)}
              </p>
              <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-4 text-sm leading-relaxed">
                {lead.description}
              </p>
            </div>
            <div className="mt-8 flex flex-wrap gap-2.5">
              <ActionButton variant="primary" onClick={() => addToBasket(lead, 1, true)} className="flex-1">
                Add to Bag
              </ActionButton>
              <ActionButton variant="outline" onClick={() => openQuickView(lead)}>
                Quick View
              </ActionButton>
            </div>
          </div>
        </div>

        {/* Supporting Collection Grid */}
        {rest.length > 0 ? (
          <div className="mt-12 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {rest.map((p, idx) => renderProductCard(p, idx))}
          </div>
        ) : null}

        {basketDrawer}
        {quickViewModal}
      </Section>
    );
  }

  // Layout 2: Filtered Collection with Collapsible Sidebar (HyperUI Product Collection 4 inspired)
  if (layout === 'store-filtered') {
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
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((v) => !v)}
              style={inputChromeStyle}
              className="inline-flex cursor-pointer items-center gap-1.5 px-3 py-2 text-xs font-medium lg:hidden"
            >
              Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
            </button>
            {bagButton}
          </div>
        </div>

        {mobileFiltersOpen ? <div className="mt-5 lg:hidden">{filterControls}</div> : null}

        <div className="mt-8 grid gap-8 lg:grid-cols-4 lg:items-start">
          <aside className="hidden lg:sticky lg:top-6 lg:block">{filterControls}</aside>

          <div className="lg:col-span-3">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <p style={{ color: 'var(--bc-fg-muted)', fontFamily: 'var(--bc-font-mono)' }} className="text-xs">
                Showing {filteredProducts.length} of {products.length} products
              </p>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search products..."
                style={inputChromeStyle}
                className="w-full px-3 py-1.5 text-xs outline-none sm:w-56"
              />
            </div>

            {filteredProducts.length === 0 ? (
              <Card className="py-12 text-center">
                <p className="text-sm font-semibold">No products match your current filters</p>
                <ActionButton variant="outline" onClick={resetFilters} className="mt-4 !text-xs">
                  Clear Filters
                </ActionButton>
              </Card>
            ) : (
              <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
                {filteredProducts.map((p, idx) => renderProductCard(p, idx))}
              </div>
            )}
          </div>
        </div>

        {basketDrawer}
        {quickViewModal}
      </Section>
    );
  }

  // Layout 3: Catalogue Index Rows (Editorial List)
  if (layout === 'store-list') {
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
          {bagButton}
        </div>

        <div className="mt-10 divide-y divide-[var(--bc-border)] border-y border-[var(--bc-border)]">
          {filteredProducts.map((p, idx) => {
            const stock = Number(p.stock || 0);
            return (
              <article
                key={p.id || idx}
                className="group grid items-center gap-5 py-6 md:grid-cols-12"
              >
                <div
                  onClick={() => openQuickView(p)}
                  className="w-28 cursor-pointer md:col-span-2 md:w-full"
                >
                  <MediaFrame
                    url={p.imageUrl}
                    alt={p.name}
                    aspect="1 / 1"
                    label={p.category || 'Product'}
                    imgClassName="group-hover:scale-[1.04]"
                  />
                </div>
                <div className="md:col-span-6">
                  <div className="flex flex-wrap items-center gap-2">
                    {p.category ? <Badge variant="muted">{p.category}</Badge> : null}
                    {p.badge ? <Badge variant="accent">{p.badge}</Badge> : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => openQuickView(p)}
                    style={{ fontFamily: 'var(--bc-font-display)' }}
                    className="mt-2 cursor-pointer text-left text-xl font-semibold hover:underline"
                  >
                    {p.name}
                  </button>
                  <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-1.5 text-sm leading-relaxed">
                    {p.description}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 md:col-span-4 md:flex-col md:items-end">
                  <div className="text-left md:text-right">
                    <span
                      style={{ fontFamily: 'var(--bc-font-mono)' }}
                      className="block text-lg font-semibold tabular-nums"
                    >
                      {formatGbp(p.price)}
                    </span>
                    <span style={{ color: 'var(--bc-fg-muted)' }} className="text-xs">
                      {stock > 0 ? `${stock} in stock` : 'Made to order'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <ActionButton variant="outline" onClick={() => openQuickView(p)} className="!px-3 !py-1.5 !text-xs">
                      Details
                    </ActionButton>
                    <ActionButton variant="primary" onClick={() => addToBasket(p, 1, true)} className="!px-3.5 !py-1.5 !text-xs">
                      Add to Bag
                    </ActionButton>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {basketDrawer}
        {quickViewModal}
      </Section>
    );
  }

  // Layout 4 (Default): Editorial Lookbook Grid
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
        {bagButton}
      </div>

      {/* Inline Collection Toolbar */}
      <div
        style={{ borderColor: 'var(--bc-border)' }}
        className="mt-8 flex flex-wrap items-center justify-between gap-3 border-y py-3.5"
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                style={{
                  backgroundColor: active ? 'var(--bc-primary)' : 'transparent',
                  color: active ? 'var(--bc-primary-fg)' : 'var(--bc-fg-muted)',
                  borderRadius: 'var(--bc-radius-pill, 9999px)'
                }}
                className="cursor-pointer px-3 py-1 text-xs font-medium transition-opacity hover:opacity-85"
              >
                {cat}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2.5">
          <span style={{ color: 'var(--bc-fg-muted)', fontFamily: 'var(--bc-font-mono)' }} className="hidden text-xs sm:inline">
            {filteredProducts.length} items
          </span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            style={inputChromeStyle}
            className="px-2.5 py-1.5 text-xs font-medium outline-none"
          >
            <option value="featured">Sort: Featured</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="name-asc">Name: A to Z</option>
          </select>
        </div>
      </div>

      <div className="mt-8 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {filteredProducts.map((p, idx) => renderProductCard(p, idx))}
      </div>

      {basketDrawer}
      {quickViewModal}
    </Section>
  );
}

export function LoginBlock({ layout = 'login-split', data = {} }) {
  const { eyebrow, heading, description } = data;
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');

  const handleAuth = (e) => {
    e.preventDefault();
    setMessage(
      mode === 'signin'
        ? 'Customer sign-in connects when Customer Accounts are enabled for this store.'
        : 'Account registration connects when Customer Accounts are enabled for this store.'
    );
  };

  const authCard = (
    <Card elevated>
      <div className="mb-5 flex gap-2 border-b border-[var(--bc-border)] pb-3 text-xs font-semibold">
        <button type="button" onClick={() => setMode('signin')} style={{ color: mode === 'signin' ? 'var(--bc-accent)' : 'var(--bc-fg-muted)' }} className="cursor-pointer">
          Sign In
        </button>
        <span>·</span>
        <button type="button" onClick={() => setMode('register')} style={{ color: mode === 'register' ? 'var(--bc-accent)' : 'var(--bc-fg-muted)' }} className="cursor-pointer">
          Create Account
        </button>
      </div>
      <form onSubmit={handleAuth} className="space-y-4">
        <InputField label="Email Address" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <InputField label="Password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        <ActionButton type="submit" variant="primary" className="w-full">
          {mode === 'signin' ? 'Sign In' : 'Create Account'}
        </ActionButton>
        {message ? <p style={{ color: 'var(--bc-fg-muted)' }} className="text-xs">{message}</p> : null}
      </form>
    </Card>
  );

  if (layout === 'login-centered') {
    return (
      <Section>
        <div className="mx-auto max-w-md">
          <Eyebrow>{eyebrow}</Eyebrow>
          <SectionTitle className="mt-2">{heading}</SectionTitle>
          <div className="mt-6">{authCard}</div>
        </div>
      </Section>
    );
  }

  return (
    <Section>
      <div className="grid items-center gap-10 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <Eyebrow>{eyebrow}</Eyebrow>
          <SectionTitle className="mt-3">{heading}</SectionTitle>
          <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-4 text-sm leading-relaxed">
            {description}
          </p>
        </div>
        <div className="lg:col-span-6">{authCard}</div>
      </div>
    </Section>
  );
}

export function LegalBlock({ layout = 'legal-hub', data = {}, site = {}, dbData = {} }) {
  const { eyebrow, heading, disclaimer } = data;
  const businessName = site.businessName || site.name || 'This Business';
  const contactEmail = site.contactEmail || 'hello@example.co.uk';
  const address = site.address || 'United Kingdom';

  const docs = dbData.legalDocs?.length
    ? dbData.legalDocs
    : [
        {
          docType: 'privacy',
          title: 'UK GDPR Privacy & Cookie Policy',
          content: `${businessName} respects your privacy under UK GDPR and the Data Protection Act 2018. We only collect personal details you submit through our forms, bookings, or orders so we can respond to enquiries and fulfil services. You may request access to, correction of, or deletion of your data at any time by emailing ${contactEmail}. Registered address: ${address}.`
        },
        {
          docType: 'terms',
          title: 'Terms & Conditions',
          content: `These terms govern your use of the ${businessName} website and services. Quotes are provided in GBP (£) and remain valid for 30 days unless stated otherwise. All agreements are governed by the laws of England and Wales.`
        },
        {
          docType: 'returns',
          title: 'UK Delivery & Returns Policy',
          content: `In line with the UK Consumer Contracts Regulations, online retail customers have 14 days from delivery to cancel or return eligible unused items. Please contact ${contactEmail} with your order number to arrange a return or exchange.`
        }
      ];

  const [activeType, setActiveType] = useState(docs[0]?.docType || 'privacy');
  const activeDoc = docs.find((d) => d.docType === activeType) || docs[0];

  return (
    <Section>
      <Eyebrow>{eyebrow}</Eyebrow>
      <SectionTitle className="mt-2">{heading}</SectionTitle>

      {layout === 'legal-document' ? (
        <div className="mt-8 space-y-8 max-w-3xl">
          {docs.map((doc) => (
            <article key={doc.docType} className="space-y-2 border-b border-[var(--bc-border)] pb-6">
              <h3 style={{ fontFamily: 'var(--bc-font-display)' }} className="text-xl font-semibold">
                {doc.title}
              </h3>
              <p style={{ color: 'var(--bc-fg-muted)' }} className="whitespace-pre-line text-sm leading-relaxed">
                {doc.content}
              </p>
            </article>
          ))}
        </div>
      ) : (
        <div className="mt-8">
          <div className="flex flex-wrap gap-2 border-b border-[var(--bc-border)] pb-4">
            {docs.map((doc) => (
              <button
                key={doc.docType}
                type="button"
                onClick={() => setActiveType(doc.docType)}
                style={{
                  backgroundColor: activeType === doc.docType ? 'var(--bc-primary)' : 'var(--bc-surface)',
                  color: activeType === doc.docType ? 'var(--bc-primary-fg)' : 'var(--bc-fg)',
                  border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
                  borderRadius: 'var(--bc-radius-sm, 6px)'
                }}
                className="cursor-pointer px-4 py-2 text-xs font-semibold"
              >
                {doc.title}
              </button>
            ))}
          </div>
          {activeDoc ? (
            <Card className="mt-6 max-w-3xl">
              <h3 style={{ fontFamily: 'var(--bc-font-display)' }} className="text-2xl font-semibold">
                {activeDoc.title}
              </h3>
              <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-4 whitespace-pre-line text-sm leading-relaxed">
                {activeDoc.content}
              </p>
            </Card>
          ) : null}
        </div>
      )}

      {disclaimer ? (
        <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-8 max-w-3xl text-xs italic">
          {disclaimer}
        </p>
      ) : null}
    </Section>
  );
}
