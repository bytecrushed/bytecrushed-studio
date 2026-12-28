'use client';

import React, { useEffect, useState } from 'react';

export default function CustomerAccountPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [addressForm, setAddressForm] = useState({ line1: '', city: '', postcode: '' });
  const [returnOrderId, setReturnOrderId] = useState('');
  const [returnReason, setReturnReason] = useState('');
  const [message, setMessage] = useState('');

  async function loadAccount() {
    setLoading(true);
    try {
      const res = await fetch('/api/public/account');
      if (res.ok) setData(await res.json());
      else setData(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAccount();
  }, []);

  async function submitAuth(e) {
    e.preventDefault();
    setMessage('');
    const res = await fetch('/api/public/account', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: mode, ...form })
    });
    const out = await res.json();
    if (!res.ok) return setMessage(out.error || 'Authentication failed');
    setMessage(out.linkedOrders ? `Signed in — linked ${out.linkedOrders} past order(s)!` : '');
    await loadAccount();
  }

  async function submitReturn(e) {
    e.preventDefault();
    const res = await fetch('/api/public/account', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'request-return', orderId: returnOrderId, reason: returnReason })
    });
    const out = await res.json();
    if (!res.ok) return setMessage(out.error || 'Could not request return');
    setReturnOrderId('');
    setReturnReason('');
    setMessage('Return request submitted — the store owner will review and refund shortly.');
    await loadAccount();
  }

  async function addAddress(e) {
    e.preventDefault();
    const res = await fetch('/api/public/account', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'add-address', ...addressForm })
    });
    if (res.ok) {
      setAddressForm({ line1: '', city: '', postcode: '' });
      await loadAccount();
    }
  }

  async function logout() {
    await fetch('/api/public/account', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'logout' })
    });
    setData(null);
  }

  if (loading) {
    return <div className="mx-auto max-w-4xl px-6 py-20 text-sm text-neutral-500">Loading your account...</div>;
  }

  if (!data?.customer) {
    return (
      <div className="mx-auto max-w-md px-6 py-16">
        <a href="/" className="text-xs text-neutral-500 hover:underline">← Back to store</a>
        <h1 className="mt-4 text-3xl font-semibold">Customer Account</h1>
        <p className="mt-2 text-sm text-neutral-600">
          Track UK deliveries, download digital purchases, manage saved addresses, or request a return.
        </p>

        <div className="mt-6 flex gap-3 border-b pb-3 text-xs font-semibold">
          <button type="button" onClick={() => setMode('login')} className={mode === 'login' ? 'underline' : 'text-neutral-500'}>
            Sign In
          </button>
          <button type="button" onClick={() => setMode('register')} className={mode === 'register' ? 'underline' : 'text-neutral-500'}>
            Create Account
          </button>
        </div>

        <form onSubmit={submitAuth} className="mt-5 space-y-3">
          {mode === 'register' ? (
            <input
              type="text"
              required
              placeholder="Full Name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded border px-3 py-2 text-sm"
            />
          ) : null}
          <input
            type="email"
            required
            placeholder="Email address"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full rounded border px-3 py-2 text-sm"
          />
          <input
            type="password"
            required
            placeholder="Password (min 8 chars)"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="w-full rounded border px-3 py-2 text-sm"
          />
          <button type="submit" className="w-full rounded bg-neutral-900 px-4 py-2.5 text-sm font-semibold text-white">
            {mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
          {message ? <p className="text-xs text-red-600">{message}</p> : null}
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-6 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-5">
        <div>
          <a href="/" className="text-xs text-neutral-500 hover:underline">← Back to store</a>
          <h1 className="mt-1 text-3xl font-semibold">Welcome, {data.customer.name}</h1>
          <p className="text-sm text-neutral-600">{data.customer.email}</p>
        </div>
        <button type="button" onClick={logout} className="rounded border px-3 py-1.5 text-xs font-medium">
          Sign Out
        </button>
      </div>

      {message ? <div className="rounded border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-900">{message}</div> : null}

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Order History &amp; Live Tracking ({data.orders.length})</h2>
        {data.orders.length === 0 ? (
          <p className="text-sm text-neutral-500">You have not placed any orders yet.</p>
        ) : (
          <div className="space-y-4">
            {data.orders.map((order) => (
              <div key={order.id} className="rounded-lg border p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-semibold">{order.id}</span>
                    <span className="ml-2 rounded bg-neutral-100 px-2 py-0.5 text-xs uppercase">{order.status}</span>
                  </div>
                  <strong className="text-sm">£{Number(order.total || 0).toFixed(2)}</strong>
                </div>

                {order.shipment?.tracking_number ? (
                  <p className="text-xs text-neutral-700">
                    Tracking ({order.shipment.carrier}): <code>{order.shipment.tracking_number}</code>
                  </p>
                ) : null}

                {order.digitalDownloads?.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {order.digitalDownloads.map((dl, idx) => (
                      <a key={idx} href={dl.url} className="rounded bg-neutral-900 px-3 py-1 text-xs font-medium text-white">
                        Download: {dl.name}
                      </a>
                    ))}
                  </div>
                ) : null}

                {['paid', 'shipped', 'completed'].includes(order.status) ? (
                  <div>
                    {returnOrderId === order.id ? (
                      <form onSubmit={submitReturn} className="mt-2 flex flex-wrap gap-2">
                        <input
                          type="text"
                          required
                          placeholder="Reason for return (14-day UK policy)"
                          value={returnReason}
                          onChange={(e) => setReturnReason(e.target.value)}
                          className="flex-1 rounded border px-3 py-1.5 text-xs"
                        />
                        <button type="submit" className="rounded bg-neutral-900 px-3 py-1.5 text-xs font-semibold text-white">
                          Submit Return Request
                        </button>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setReturnOrderId(order.id)}
                        className="text-xs font-medium text-neutral-700 underline"
                      >
                        Request Return
                      </button>
                    )}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4 border-t pt-6">
        <h2 className="text-lg font-semibold">Saved UK Addresses ({data.addresses.length})</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {data.addresses.map((addr) => (
            <div key={addr.id} className="rounded border p-3 text-xs">
              <div>{addr.line1}</div>
              <div>{addr.city}, {addr.postcode}</div>
            </div>
          ))}
        </div>
        <form onSubmit={addAddress} className="grid gap-2 sm:grid-cols-4">
          <input placeholder="Address line 1" value={addressForm.line1} onChange={(e) => setAddressForm({ ...addressForm, line1: e.target.value })} className="rounded border px-3 py-2 text-xs sm:col-span-2" required />
          <input placeholder="City" value={addressForm.city} onChange={(e) => setAddressForm({ ...addressForm, city: e.target.value })} className="rounded border px-3 py-2 text-xs" required />
          <div className="flex gap-2">
            <input placeholder="Postcode" value={addressForm.postcode} onChange={(e) => setAddressForm({ ...addressForm, postcode: e.target.value })} className="w-28 rounded border px-3 py-2 text-xs" required />
            <button type="submit" className="flex-1 rounded bg-neutral-900 px-3 py-2 text-xs font-semibold text-white">Save</button>
          </div>
        </form>
      </section>
    </div>
  );
}
