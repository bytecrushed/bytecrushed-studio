'use client';

import React, { useMemo, useState } from 'react';
import { ActionButton, Card, Eyebrow, InputField, MediaFrame, Section, SectionTitle } from './ui.jsx';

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

  if (layout === 'blog-list') {
    return (
      <Section>
        <Eyebrow>{eyebrow}</Eyebrow>
        <SectionTitle className="mt-2">{heading}</SectionTitle>
        <div className="mt-8 divide-y divide-[var(--bc-border)] border-y border-[var(--bc-border)]">
          {posts.map((p, idx) => (
            <article key={p.slug || idx} className="grid gap-3 py-5 md:grid-cols-12 md:items-baseline">
              <span style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-fg-muted)' }} className="text-xs md:col-span-3">
                {p.publishedAt || 'Latest'}
              </span>
              <h3 style={{ fontFamily: 'var(--bc-font-display)' }} className="text-lg font-semibold md:col-span-5">
                {p.title}
              </h3>
              <p style={{ color: 'var(--bc-fg-muted)' }} className="text-sm md:col-span-4">
                {p.excerpt}
              </p>
            </article>
          ))}
        </div>
      </Section>
    );
  }

  if (layout === 'blog-editorial' && posts.length > 0) {
    const [lead, ...rest] = posts;
    return (
      <Section>
        <Eyebrow>{eyebrow}</Eyebrow>
        <SectionTitle className="mt-2">{heading}</SectionTitle>
        <div className="mt-10 grid gap-6 lg:grid-cols-12">
          <Card elevated className="lg:col-span-7">
            <MediaFrame url={lead.coverImage} alt={lead.title} aspect="16 / 9" label={lead.category || 'Featured story'} />
            <div className="mt-5">
              <span style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-accent)' }} className="text-[11px] uppercase">
                {lead.category || 'Journal'} · {lead.publishedAt || 'Recent'}
              </span>
              <h3 style={{ fontFamily: 'var(--bc-font-display)' }} className="mt-2 text-2xl font-semibold">
                {lead.title}
              </h3>
              <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-2 text-sm leading-relaxed">
                {lead.excerpt}
              </p>
            </div>
          </Card>
          <div className="space-y-4 lg:col-span-5">
            {rest.map((p, idx) => (
              <Card key={p.slug || idx}>
                <span style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-accent)' }} className="text-[11px] uppercase">
                  {p.category || 'Journal'}
                </span>
                <h3 style={{ fontFamily: 'var(--bc-font-display)' }} className="mt-1 text-lg font-semibold">
                  {p.title}
                </h3>
                <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-2 text-sm">
                  {p.excerpt}
                </p>
              </Card>
            ))}
          </div>
        </div>
      </Section>
    );
  }

  return (
    <Section>
      <Eyebrow>{eyebrow}</Eyebrow>
      <SectionTitle className="mt-2">{heading}</SectionTitle>
      {description ? (
        <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-2 max-w-2xl text-sm">
          {description}
        </p>
      ) : null}
      <div className="mt-10 grid gap-6 md:grid-cols-3">
        {posts.map((p, idx) => (
          <Card key={p.slug || idx} className="!p-0 overflow-hidden">
            <MediaFrame url={p.coverImage} alt={p.title} aspect="16 / 10" label={p.category || 'Article'} />
            <div className="p-5">
              <span style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-accent)' }} className="text-[11px] uppercase">
                {p.category || 'Journal'} · {p.publishedAt || 'Recent'}
              </span>
              <h3 style={{ fontFamily: 'var(--bc-font-display)' }} className="mt-2 text-lg font-semibold">
                {p.title}
              </h3>
              <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-2 text-sm leading-relaxed">
                {p.excerpt}
              </p>
            </div>
          </Card>
        ))}
      </div>
    </Section>
  );
}

export function GalleryBlock({ layout = 'gallery-grid', data = {}, dbData = {} }) {
  const { eyebrow, heading } = data;
  const items = dbData.galleryItems?.length ? dbData.galleryItems : data.items || [];

  if (layout === 'gallery-editorial') {
    return (
      <Section>
        <Eyebrow>{eyebrow}</Eyebrow>
        <SectionTitle className="mt-2">{heading}</SectionTitle>
        <div className="mt-10 space-y-10">
          {items.map((item, idx) => (
            <div key={idx} className="grid items-center gap-6 md:grid-cols-12">
              <div className="md:col-span-8">
                <MediaFrame url={item.imageUrl} alt={item.title} aspect="16 / 9" label={item.title} />
              </div>
              <div className="md:col-span-4">
                <span style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-accent)' }} className="text-[11px] uppercase">
                  {item.category || 'Selected'}
                </span>
                <h3 style={{ fontFamily: 'var(--bc-font-display)' }} className="mt-2 text-2xl font-semibold">
                  {item.title}
                </h3>
                <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-2 text-sm">
                  {item.caption}
                </p>
              </div>
            </div>
          ))}
        </div>
      </Section>
    );
  }

  return (
    <Section>
      <Eyebrow>{eyebrow}</Eyebrow>
      <SectionTitle className="mt-2">{heading}</SectionTitle>
      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item, idx) => (
          <div
            key={idx}
            className={layout === 'gallery-masonry' && idx === 0 ? 'sm:col-span-2' : ''}
          >
            <MediaFrame
              url={item.imageUrl}
              alt={item.title}
              aspect={layout === 'gallery-masonry' && idx === 0 ? '16 / 9' : '4 / 3'}
              label={item.title}
            />
            <div className="mt-2.5 flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold">{item.title}</h3>
              <span style={{ color: 'var(--bc-fg-muted)' }} className="text-xs">
                {item.caption}
              </span>
            </div>
          </div>
        ))}
      </div>
    </Section>
  );
}

export function BookingBlock({ layout = 'booking-split', data = {}, dbData = {}, previewMode = false }) {
  const { eyebrow, heading, description } = data;
  const services = dbData.bookingServices?.length ? dbData.bookingServices : data.services || [];
  const [selectedService, setSelectedService] = useState(services[0]?.id || services[0]?.name || '');
  const [form, setForm] = useState({ name: '', email: '', phone: '', date: '', time: '10:00', notes: '' });
  const [status, setStatus] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    if (previewMode) {
      setStatus({ ok: true, text: 'Preview mode: booking request simulated.' });
      return;
    }
    try {
      const res = await fetch('/api/public/booking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, serviceId: selectedService })
      });
      if (!res.ok) throw new Error('Could not submit booking.');
      setStatus({ ok: true, text: 'Booking requested! We will confirm your slot by email shortly.' });
      setForm({ name: '', email: '', phone: '', date: '', time: '10:00', notes: '' });
    } catch (err) {
      setStatus({ ok: false, text: err.message });
    }
  }

  const bookingForm = (
    <Card elevated>
      <form onSubmit={handleSubmit} className="space-y-4">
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
            className="w-full px-3.5 py-2.5 text-sm"
          >
            {services.map((s) => (
              <option key={s.id || s.name} value={s.id || s.name}>
                {s.name} ({s.durationMins || 60} mins — {Number(s.price) > 0 ? formatGbp(s.price) : 'Free'})
              </option>
            ))}
          </select>
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <InputField label="Preferred Date" type="date" name="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          <InputField label="Preferred Time" type="time" name="time" required value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <InputField label="Full Name" name="name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <InputField label="Email" type="email" name="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </div>
        <InputField label="Notes" name="notes" rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Any preferences or questions..." />
        <ActionButton type="submit" variant="primary">
          Request Appointment
        </ActionButton>
        {status ? (
          <p style={{ color: status.ok ? 'var(--bc-accent)' : '#dc2626' }} className="text-xs font-medium">
            {status.text}
          </p>
        ) : null}
      </form>
    </Card>
  );

  if (layout === 'booking-card') {
    return (
      <Section>
        <div className="mx-auto max-w-2xl">
          <Eyebrow>{eyebrow}</Eyebrow>
          <SectionTitle className="mt-2">{heading}</SectionTitle>
          {description ? <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-2 mb-6 text-sm">{description}</p> : null}
          {bookingForm}
        </div>
      </Section>
    );
  }

  return (
    <Section>
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <Eyebrow>{eyebrow}</Eyebrow>
          <SectionTitle className="mt-2">{heading}</SectionTitle>
          {description ? <p style={{ color: 'var(--bc-fg-muted)' }} className="text-sm leading-relaxed">{description}</p> : null}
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
                    backgroundColor: 'var(--bc-surface)',
                    border: `var(--bc-border-w, 1px) solid ${active ? 'var(--bc-accent)' : 'var(--bc-border)'}`,
                    borderRadius: 'var(--bc-radius-md, 8px)'
                  }}
                  className="block w-full cursor-pointer p-4 text-left"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold">{s.name}</span>
                    <span style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-accent)' }} className="text-xs font-semibold">
                      {Number(s.price) > 0 ? formatGbp(s.price) : 'Free'}
                    </span>
                  </div>
                  <div style={{ color: 'var(--bc-fg-muted)' }} className="mt-1 text-xs">
                    {s.durationMins || 60} mins · {s.description}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
        <div className="lg:col-span-7">{bookingForm}</div>
      </div>
    </Section>
  );
}

export function EventsBlock({ layout = 'events-list', data = {}, dbData = {}, previewMode = false }) {
  const { eyebrow, heading } = data;
  const events = dbData.events?.length ? dbData.events : data.events || [];
  const [activeEventId, setActiveEventId] = useState(null);
  const [rsvp, setRsvp] = useState({ name: '', email: '', guests: 1 });
  const [feedback, setFeedback] = useState('');

  async function submitRsvp(e, eventId) {
    e.preventDefault();
    if (previewMode) {
      setFeedback('Preview mode: RSVP recorded.');
      setActiveEventId(null);
      return;
    }
    const res = await fetch('/api/public/events/rsvp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventId, ...rsvp })
    });
    setFeedback(res.ok ? 'Your seat is reserved! Check your email for details.' : 'Could not complete RSVP.');
    if (res.ok) setActiveEventId(null);
  }

  return (
    <Section>
      <Eyebrow>{eyebrow}</Eyebrow>
      <SectionTitle className="mt-2">{heading}</SectionTitle>
      {feedback ? (
        <p style={{ color: 'var(--bc-accent)' }} className="mt-4 text-sm font-medium">
          {feedback}
        </p>
      ) : null}
      <div className={layout === 'events-cards' ? 'mt-8 grid gap-5 md:grid-cols-2' : 'mt-8 space-y-4'}>
        {events.map((ev) => (
          <Card key={ev.id || ev.title} elevated={layout === 'events-featured'}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <span style={{ fontFamily: 'var(--bc-font-mono)', color: 'var(--bc-accent)' }} className="text-xs">
                  {ev.date} · {ev.time || '10:00'} · {ev.location}
                </span>
                <h3 style={{ fontFamily: 'var(--bc-font-display)' }} className="mt-1 text-xl font-semibold">
                  {ev.title}
                </h3>
                <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-2 max-w-xl text-sm">
                  {ev.description}
                </p>
              </div>
              <ActionButton variant="primary" onClick={() => setActiveEventId(activeEventId === ev.id ? null : ev.id)}>
                {Number(ev.price) > 0 ? `Reserve (${formatGbp(ev.price)})` : 'RSVP Free'}
              </ActionButton>
            </div>
            {activeEventId === ev.id ? (
              <form onSubmit={(e) => submitRsvp(e, ev.id)} className="mt-5 grid gap-3 border-t border-[var(--bc-border)] pt-4 sm:grid-cols-3">
                <InputField label="Your Name" required value={rsvp.name} onChange={(e) => setRsvp({ ...rsvp, name: e.target.value })} />
                <InputField label="Email" type="email" required value={rsvp.email} onChange={(e) => setRsvp({ ...rsvp, email: e.target.value })} />
                <div className="flex items-end">
                  <ActionButton type="submit" variant="accent" className="w-full">
                    Confirm Seat
                  </ActionButton>
                </div>
              </form>
            ) : null}
          </Card>
        ))}
      </div>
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
  const [basket, setBasket] = useState([]);
  const [checkoutStatus, setCheckoutStatus] = useState('');

  const visibleProducts = selectedCategory === 'All'
    ? products
    : products.filter((p) => p.category === selectedCategory);

  const addToBasket = (product) => {
    setBasket((prev) => {
      const existing = prev.find((i) => i.id === product.id);
      if (existing) {
        return prev.map((i) => (i.id === product.id ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...prev, { ...product, qty: 1 }];
    });
  };

  const subtotal = basket.reduce((sum, item) => sum + Number(item.price || 0) * item.qty, 0);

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

  return (
    <Section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Eyebrow>{eyebrow}</Eyebrow>
          <SectionTitle className="mt-2">{heading}</SectionTitle>
          {description ? <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-2 max-w-2xl text-sm">{description}</p> : null}
        </div>
        {basket.length > 0 ? (
          <div
            style={{
              backgroundColor: 'var(--bc-surface)',
              border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
              borderRadius: 'var(--bc-radius-md, 8px)'
            }}
            className="flex items-center gap-4 px-4 py-2.5 text-sm"
          >
            <span>
              Basket ({basket.reduce((s, i) => s + i.qty, 0)}) · <strong>{formatGbp(subtotal)}</strong>
            </span>
            <ActionButton variant="primary" onClick={handleCheckout} className="!px-3.5 !py-1.5 !text-xs">
              Checkout
            </ActionButton>
          </div>
        ) : null}
      </div>

      {checkoutStatus ? (
        <p style={{ color: 'var(--bc-accent)' }} className="mt-3 text-xs font-medium">
          {checkoutStatus}
        </p>
      ) : null}

      {(layout === 'store-filtered' || categories.length > 2) ? (
        <div className="mt-6 flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              style={{
                backgroundColor: selectedCategory === cat ? 'var(--bc-primary)' : 'var(--bc-surface)',
                color: selectedCategory === cat ? 'var(--bc-primary-fg)' : 'var(--bc-fg)',
                border: 'var(--bc-border-w, 1px) solid var(--bc-border)',
                borderRadius: 'var(--bc-radius-sm, 6px)'
              }}
              className="cursor-pointer px-3 py-1.5 text-xs font-medium"
            >
              {cat}
            </button>
          ))}
        </div>
      ) : null}

      <div className={layout === 'store-list' ? 'mt-8 space-y-4' : 'mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3'}>
        {visibleProducts.map((p, idx) => (
          <Card
            key={p.id || idx}
            className={layout === 'store-list' ? 'grid items-center gap-6 md:grid-cols-12' : 'flex flex-col justify-between !p-0 overflow-hidden'}
          >
            <div className={layout === 'store-list' ? 'md:col-span-4' : ''}>
              <MediaFrame url={p.imageUrl} alt={p.name} aspect="4 / 3" label={p.category || 'Product'} />
            </div>
            <div className={layout === 'store-list' ? 'md:col-span-8' : 'flex flex-1 flex-col justify-between p-5'}>
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <h3 style={{ fontFamily: 'var(--bc-font-display)' }} className="text-lg font-semibold">
                    {p.name}
                  </h3>
                  <span style={{ fontFamily: 'var(--bc-font-mono)' }} className="text-sm font-semibold">
                    {formatGbp(p.price)}
                  </span>
                </div>
                <p style={{ color: 'var(--bc-fg-muted)' }} className="mt-2 text-sm leading-relaxed">
                  {p.description}
                </p>
              </div>
              <div className="mt-5 flex items-center justify-between gap-3">
                <span style={{ color: 'var(--bc-fg-muted)' }} className="text-xs">
                  {p.stock > 0 ? `${p.stock} in stock` : 'Made to order'}
                </span>
                <ActionButton variant="primary" onClick={() => addToBasket(p)} className="!px-3.5 !py-2 !text-xs">
                  Add to Basket
                </ActionButton>
              </div>
            </div>
          </Card>
        ))}
      </div>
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
