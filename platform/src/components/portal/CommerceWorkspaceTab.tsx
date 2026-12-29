'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { ColumnDef } from '@tanstack/react-table';
import {
  CheckCircle2,
  Clock,
  CreditCard,
  ImagePlus,
  Package,
  Percent,
  Plus,
  RotateCcw,
  Trash2,
  Truck,
  X
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { toast } from 'sonner';
import { ConfirmDialog } from './ConfirmDialog';
import { DataTable } from './DataTable';
import { MediaPickerModal } from './MediaPickerModal';

const productSchema = z.object({
  name: z.string().min(2, 'Product name required'),
  category: z.string().min(1),
  price: z.coerce.number().min(0),
  stock: z.coerce.number().int().min(0),
  description: z.string().optional(),
  imageUrl: z.string().optional()
});

export function CommerceWorkspaceTab({ slug, isOwner }: { slug: string; isOwner: boolean }) {
  const qc = useQueryClient();
  const [subTab, setSubTab] = useState<'orders' | 'products' | 'discounts' | 'settings'>('orders');
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);
  const [carrierChoice, setCarrierChoice] = useState('Royal Mail');
  const [manualTracking, setManualTracking] = useState('');
  const [mediaOpen, setMediaOpen] = useState(false);
  const [deleteProd, setDeleteProd] = useState<{ id: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Discount + zone + settings inputs
  const [discCode, setDiscCode] = useState('');
  const [discType, setDiscType] = useState<'percent' | 'fixed'>('percent');
  const [discValue, setDiscValue] = useState(10);
  const [shippoKeyInput, setShippoKeyInput] = useState('');
  const [taxMode, setTaxMode] = useState<string>('');
  const [vatRate, setVatRate] = useState<number>(20);
  const [freeThreshold, setFreeThreshold] = useState<number>(35);
  const [clickCollect, setClickCollect] = useState<boolean>(true);

  const { data } = useQuery({
    queryKey: ['portal-commerce', slug],
    queryFn: async () => {
      const res = await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/commerce`);
      if (!res.ok) throw new Error('Could not load commerce workspace');
      const json = await res.json();
      if (!taxMode && json.storeSettings) {
        setTaxMode(json.storeSettings.tax_mode || 'no_vat');
        setVatRate(Number(json.storeSettings.vat_rate_percent ?? 20));
        setFreeThreshold(Number(json.storeSettings.free_shipping_threshold ?? 35));
        setClickCollect(json.storeSettings.click_and_collect_enabled !== 0);
      }
      return json;
    }
  });

  const form = useForm({
    resolver: zodResolver(productSchema),
    defaultValues: { name: '', category: 'General', price: 18, stock: 12, description: '', imageUrl: '' }
  });

  async function commercePost(payload: Record<string, any>, successMsg: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/commerce`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Action failed');
      toast.success(successMsg);
      await qc.invalidateQueries({ queryKey: ['portal-commerce', slug] });
      await qc.invalidateQueries({ queryKey: ['portal-overview', slug] });
      return out;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed');
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function handleConnectStripe() {
    setBusy(true);
    try {
      const res = await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/commerce/stripe-connect`, {
        method: 'POST'
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Could not start Stripe Connect');
      window.location.href = out.oauthUrl;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Connect failed');
      setBusy(false);
    }
  }

  async function onAddProduct(values: z.infer<typeof productSchema>) {
    const res = await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/modules/store`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values)
    });
    if (!res.ok) return toast.error('Could not add product');
    form.reset();
    toast.success(`Added "${values.name}"`);
    qc.invalidateQueries({ queryKey: ['portal-commerce', slug] });
  }

  async function handleDeleteProduct() {
    if (!deleteProd) return;
    await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/modules/store?id=${encodeURIComponent(deleteProd.id)}`, {
      method: 'DELETE'
    });
    toast.success(`Deleted "${deleteProd.name}"`);
    setDeleteProd(null);
    qc.invalidateQueries({ queryKey: ['portal-commerce', slug] });
  }

  const orders = data?.orders || [];
  const products = data?.products || [];
  const discounts = data?.discounts || [];
  const reviews = data?.reviews || [];
  const revenueChart = data?.revenueChart || [];
  const integrations = data?.integrations || {};

  const orderColumns: ColumnDef<any>[] = [
    { accessorKey: 'id', header: 'Order' },
    { accessorKey: 'customer_email', header: 'Customer' },
    { accessorKey: 'fulfilment_type', header: 'Fulfilment' },
    {
      accessorKey: 'total',
      header: 'Total',
      cell: ({ row }) => `£${Number(row.original.total || 0).toFixed(2)}`
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => (
        <span
          className={`font-mono-label rounded border px-2 py-0.5 text-[10px] ${
            row.original.status === 'return_requested'
              ? 'border-amber-400/50 text-amber-700 dark:text-amber-300'
              : row.original.status === 'paid' || row.original.status === 'shipped'
                ? 'border-emerald-400/40 text-emerald-700 dark:text-emerald-300'
                : 'border-[var(--border-strong)] text-[var(--ink-muted)]'
          }`}
        >
          {row.original.status}
        </span>
      )
    },
    {
      id: 'open',
      header: '',
      enableSorting: false,
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => {
            setSelectedOrder(row.original);
            setManualTracking(row.original.shipment?.tracking_number || '');
          }}
          className="bc-btn-outline !px-2.5 !py-1 !text-[11px]"
        >
          Manage
        </button>
      )
    }
  ];

  const productColumns: ColumnDef<any>[] = [
    { accessorKey: 'name', header: 'Product' },
    { accessorKey: 'category', header: 'Category' },
    { accessorKey: 'price', header: 'Price', cell: ({ row }) => `£${Number(row.original.price || 0).toFixed(2)}` },
    { accessorKey: 'stock', header: 'Stock' },
    {
      id: 'actions',
      header: '',
      enableSorting: false,
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => setDeleteProd({ id: row.original.id, name: row.original.name })}
          className="text-[var(--ink-subtle)] hover:text-[var(--danger)] cursor-pointer"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      )
    }
  ];

  return (
    <div className="space-y-6">
      {/* Top Bar: Stripe Connect Standard + Abandoned Cleanup */}
      <div className="bc-surface flex flex-wrap items-center justify-between gap-4 rounded-xl p-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
            <CreditCard className="h-4 w-4 text-[var(--accent-text)]" />
            Stripe Connect Standard (Direct Bank Payouts · Apple Pay · Klarna)
          </div>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            {integrations.stripeConnected
              ? `Connected (${integrations.stripeAccountMasked}) — 100% of store payouts settle directly into your Stripe account.`
              : 'Connect your Stripe account in one click so payments go straight to your UK bank account.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {integrations.stripeConnected ? (
            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-600/25 bg-emerald-50 dark:border-emerald-500/35 dark:bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Stripe Connected
            </span>
          ) : isOwner ? (
            <button type="button" onClick={handleConnectStripe} disabled={busy} className="bc-btn-accent !px-3.5 !py-1.5 !text-xs">
              Connect Stripe Account
            </button>
          ) : null}

          <button
            type="button"
            disabled={busy}
            onClick={() =>
              commercePost({ action: 'cleanup-abandoned' }, 'Cleaned up expired unpaid checkouts and restored stock')
            }
            className="bc-btn-outline !px-3 !py-1.5 !text-xs"
          >
            <Clock className="h-3.5 w-3.5" />
            Clean 30m Abandoned
          </button>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'orders', label: `Orders & Revenue (${orders.length})` },
          { id: 'products', label: `Products (${products.length})` },
          { id: 'discounts', label: `Discounts & Reviews (${discounts.length})` },
          { id: 'settings', label: 'UK VAT & Shippo Shipping' }
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id as any)}
            className={`rounded-lg px-3.5 py-2 text-xs font-medium cursor-pointer ${
              subTab === t.id
                ? 'border border-[var(--accent)]/60 bg-[var(--surface)] text-[var(--ink)]'
                : 'border border-[var(--border)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {subTab === 'orders' ? (
        <div className="space-y-6">
          <div className="bc-surface rounded-xl p-5">
            <p className="text-xs font-semibold text-[var(--ink)]">7-Day Paid Revenue (GBP £)</p>
            <div className="mt-3 h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={revenueChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(244,242,238,0.08)" />
                  <XAxis dataKey="day" stroke="#8e9099" fontSize={11} />
                  <YAxis stroke="#8e9099" fontSize={11} />
                  <Tooltip
                    contentStyle={{ background: '#121418', border: '1px solid rgba(244,242,238,0.14)', borderRadius: '8px', fontSize: '12px' }}
                  />
                  <Bar dataKey="revenue" name="Revenue (£)" fill="var(--accent-text)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bc-surface rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-semibold text-[var(--ink)]">Customer Orders</h3>
            <DataTable columns={orderColumns} data={orders} searchPlaceholder="Search by order ref or email..." emptyText="No orders yet." />
          </div>
        </div>
      ) : subTab === 'products' ? (
        <div className="space-y-6">
          <div className="bc-surface rounded-xl p-5">
            <h3 className="text-sm font-semibold text-[var(--ink)]">Add Product</h3>
            <form onSubmit={form.handleSubmit(onAddProduct)} className="mt-4 grid gap-3 sm:grid-cols-4">
              <input {...form.register('name')} placeholder="Product name" className="bc-input sm:col-span-2" />
              <input {...form.register('category')} placeholder="Category" className="bc-input" />
              <div className="grid grid-cols-2 gap-2">
                <input {...form.register('price')} type="number" step="0.01" placeholder="£ Price" className="bc-input" />
                <input {...form.register('stock')} type="number" placeholder="Stock" className="bc-input" />
              </div>
              <input {...form.register('description')} placeholder="Short description" className="bc-input sm:col-span-2" />
              <button type="button" onClick={() => setMediaOpen(true)} className="bc-btn-outline !text-xs">
                <ImagePlus className="h-3.5 w-3.5" />
                {form.watch('imageUrl') ? 'Image Ready' : 'Pick Image'}
              </button>
              <button type="submit" className="bc-btn-primary !text-xs">
                <Plus className="h-3.5 w-3.5" />
                Add Product
              </button>
            </form>
          </div>
          <div className="bc-surface rounded-xl p-5">
            <DataTable columns={productColumns} data={products} searchPlaceholder="Search products..." />
          </div>
        </div>
      ) : subTab === 'discounts' ? (
        <div className="space-y-6">
          <div className="bc-surface rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Percent className="h-4 w-4 text-[var(--accent-text)]" />
              Discount Codes ({discounts.length})
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await commercePost(
                  { action: 'create-discount', code: discCode, type: discType, value: discValue },
                  `Discount code ${discCode.toUpperCase()} saved`
                );
                setDiscCode('');
              }}
              className="grid gap-3 sm:grid-cols-4"
            >
              <input value={discCode} onChange={(e) => setDiscCode(e.target.value.toUpperCase())} placeholder="WELCOME10" className="bc-input font-mono" required />
              <select value={discType} onChange={(e) => setDiscType(e.target.value as any)} className="bc-input">
                <option value="percent">% Percentage Off</option>
                <option value="fixed">£ Fixed Amount Off</option>
              </select>
              <input type="number" value={discValue} onChange={(e) => setDiscValue(Number(e.target.value))} className="bc-input" required />
              <button type="submit" disabled={busy} className="bc-btn-primary !text-xs">Save Code</button>
            </form>
            <div className="divide-y divide-[var(--border)]">
              {discounts.map((d: any) => (
                <div key={d.id} className="flex items-center justify-between py-2.5 text-xs">
                  <span className="font-mono-label font-semibold text-[var(--accent-text)]">
                    {d.code} — {d.type === 'fixed' ? `£${d.value} off` : `${d.value}% off`}
                  </span>
                  <button
                    type="button"
                    onClick={() => commercePost({ action: 'delete-discount', id: d.id }, 'Discount removed')}
                    className="text-[var(--ink-subtle)] hover:text-[var(--danger)] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bc-surface rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold">Customer Reviews Moderation ({reviews.length})</h3>
            {reviews.length === 0 ? (
              <p className="text-xs text-[var(--ink-subtle)]">No customer reviews submitted yet.</p>
            ) : (
              reviews.map((r: any) => (
                <div key={r.id} className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3 text-xs">
                  <div>
                    <div className="font-semibold">{r.author_name} · {'★'.repeat(r.rating || 5)}</div>
                    <p className="mt-1 text-[var(--ink-muted)]">{r.body}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => commercePost({ action: 'moderate-review', id: r.id, approved: !r.approved }, 'Updated review')}
                    className="bc-btn-outline !px-2.5 !py-1 !text-[11px]"
                  >
                    {r.approved ? 'Unpublish' : 'Approve'}
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="bc-surface rounded-xl p-6 space-y-5">
          <h3 className="text-sm font-semibold text-[var(--ink)]">3-Mode UK Tax &amp; Dual Shipping (Simple + Shippo)</h3>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await commercePost(
                {
                  action: 'update-settings',
                  taxMode: taxMode || 'no_vat',
                  vatRatePercent: vatRate,
                  clickAndCollectEnabled: clickCollect,
                  freeShippingThreshold: freeThreshold,
                  shippoApiKey: shippoKeyInput || undefined
                },
                'Updated UK tax & shipping settings'
              );
              setShippoKeyInput('');
            }}
            className="space-y-4 max-w-xl"
          >
            <label className="block space-y-1 text-xs">
              <span className="text-[var(--ink-muted)]">UK Tax Mode</span>
              <select value={taxMode || 'no_vat'} onChange={(e) => setTaxMode(e.target.value)} className="bc-input">
                <option value="no_vat">Not VAT Registered (Sole trader / under £90k threshold)</option>
                <option value="uk_vat_inclusive">UK VAT Inclusive (20% VAT included in displayed GBP prices)</option>
                <option value="stripe_tax">Stripe Tax Automatic (Automatic UK &amp; International tax)</option>
              </select>
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1 text-xs">
                <span className="text-[var(--ink-muted)]">UK VAT Rate (%)</span>
                <input type="number" value={vatRate} onChange={(e) => setVatRate(Number(e.target.value))} className="bc-input" />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-[var(--ink-muted)]">Free UK Delivery Over (£)</span>
                <input type="number" value={freeThreshold} onChange={(e) => setFreeThreshold(Number(e.target.value))} className="bc-input" />
              </label>
            </div>

            <label className="flex items-center gap-2 text-xs text-[var(--ink)]">
              <input type="checkbox" checked={clickCollect} onChange={(e) => setClickCollect(e.target.checked)} />
              Enable Local Click &amp; Collect (£0.00)
            </label>

            <label className="block space-y-1 text-xs border-t border-[var(--border)] pt-4">
              <span className="text-[var(--ink-muted)]">
                Optional Shippo Live Carrier Token {integrations.shippoConnected ? '(Connected — encrypted in Vault)' : '(Royal Mail, DPD, Evri labels)'}
              </span>
              <input
                type="password"
                value={shippoKeyInput}
                onChange={(e) => setShippoKeyInput(e.target.value)}
                placeholder="shippo_live_... (encrypted with AES-256-GCM)"
                className="bc-input"
              />
            </label>

            <button type="submit" disabled={busy} className="bc-btn-accent !text-xs">
              Save UK Tax &amp; Shipping Settings
            </button>
          </form>
        </div>
      )}

      {/* Slide-Over Order, Shipping & Return Drawer */}
      {selectedOrder ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs" onClick={() => setSelectedOrder(null)}>
          <div
            className="flex h-full w-full max-w-md flex-col overflow-y-auto border-l border-[var(--border-strong)] bg-[var(--surface)] p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <div>
                <p className="font-mono-label text-[10px] text-[var(--accent-text)]">Order Drawer</p>
                <h3 className="text-base font-semibold">{selectedOrder.id}</h3>
              </div>
              <button type="button" onClick={() => setSelectedOrder(null)} className="text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-1 text-xs">
              <div><strong>Customer:</strong> {selectedOrder.customer_name || 'Guest'} ({selectedOrder.customer_email})</div>
              <div><strong>Fulfilment:</strong> {selectedOrder.fulfilment_type}</div>
              <div><strong>Tax Mode:</strong> {selectedOrder.tax_mode} (VAT: £{Number(selectedOrder.tax_total || 0).toFixed(2)})</div>
              <div><strong>Total:</strong> £{Number(selectedOrder.total || 0).toFixed(2)}</div>
              <div><strong>Status:</strong> <span className="font-mono-label text-[var(--accent-text)]">{selectedOrder.status}</span></div>
            </div>

            <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3.5 space-y-2 text-xs">
              <div className="flex items-center gap-1.5 font-semibold">
                <Package className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                Line Items
              </div>
              {(selectedOrder.items || []).map((item: any) => (
                <div key={item.id} className="flex justify-between">
                  <span>{item.quantity}× {item.product_name}</span>
                  <span>£{(Number(item.unit_price) * item.quantity).toFixed(2)}</span>
                </div>
              ))}
            </div>

            {/* Shipping & Shippo 1-Click Label Printing */}
            <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-4 space-y-3 text-xs">
              <div className="flex items-center gap-1.5 font-semibold">
                <Truck className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                Dispatch &amp; Shippo Label Printing
              </div>
              {selectedOrder.shipment?.tracking_number ? (
                <div className="rounded border border-emerald-600/25 bg-emerald-50 dark:border-emerald-500/35 dark:bg-emerald-500/10 p-2.5 text-emerald-700 dark:text-emerald-300">
                  Dispatched via {selectedOrder.shipment.carrier} · Tracking: <code>{selectedOrder.shipment.tracking_number}</code>
                </div>
              ) : null}
              <select value={carrierChoice} onChange={(e) => setCarrierChoice(e.target.value)} className="bc-input !py-1.5 !text-xs">
                <option value="Royal Mail">Royal Mail Tracked 48</option>
                <option value="DPD UK">DPD UK Next Day</option>
                <option value="Evri">Evri Standard Courier</option>
              </select>
              <input
                type="text"
                value={manualTracking}
                onChange={(e) => setManualTracking(e.target.value)}
                placeholder="Optional manual tracking # (leave blank for Shippo label)"
                className="bc-input !py-1.5 !text-xs"
              />
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  const res = await commercePost(
                    {
                      action: 'ship-order',
                      orderId: selectedOrder.id,
                      carrier: carrierChoice,
                      trackingNumber: manualTracking || undefined
                    },
                    'Shipping label created & "Order Shipped" email sent!'
                  );
                  if (res) setSelectedOrder(null);
                }}
                className="bc-btn-primary w-full !text-xs"
              >
                Create Label &amp; Mark Shipped
              </button>
            </div>

            {/* Return Request -> 1-Click Approve & Stripe Refund */}
            {(selectedOrder.status === 'return_requested' || selectedOrder.status === 'paid' || selectedOrder.status === 'shipped') ? (
              <div className="rounded-lg border border-amber-500/30 bg-amber-50 dark:border-amber-400/35 dark:bg-amber-500/10 p-4 space-y-3 text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-amber-700 dark:text-amber-300">
                  <RotateCcw className="h-3.5 w-3.5" />
                  {selectedOrder.status === 'return_requested' ? 'Customer Requested Return' : 'Issue Refund'}
                </div>
                {selectedOrder.return_reason ? (
                  <p className="text-[var(--ink-muted)]">Reason: &ldquo;{selectedOrder.return_reason}&rdquo;</p>
                ) : null}
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    const res = await commercePost(
                      { action: 'approve-return-refund', orderId: selectedOrder.id },
                      'Return approved & full Stripe refund issued!'
                    );
                    if (res) setSelectedOrder(null);
                  }}
                  className="w-full rounded-md bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:opacity-90 cursor-pointer"
                >
                  Approve Return &amp; Refund £{Number(selectedOrder.total || 0).toFixed(2)} via Stripe
                </button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      <MediaPickerModal slug={slug} open={mediaOpen} onClose={() => setMediaOpen(false)} onSelect={(url) => form.setValue('imageUrl', url)} />
      <ConfirmDialog
        open={Boolean(deleteProd)}
        onOpenChange={(o) => !o && setDeleteProd(null)}
        title="Delete product?"
        description={`Remove "${deleteProd?.name}" from your live shop?`}
        confirmLabel="Delete Product"
        onConfirm={handleDeleteProduct}
      />
    </div>
  );
}
