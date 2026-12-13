import React, { useEffect, useMemo, useState } from 'react';
import { CreditCard, Package, Pencil, Plus, ShoppingBag, Star, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PageHeader, SectionCard, DataList, DataRow, EmptyState, Field, TextInput, TextArea, Modal } from '../components/ui.jsx';
import { useModuleData } from '../lib/useModuleData.js';
import { ownerApi } from '../lib/api.js';

const EMPTY_PRODUCT = { id: '', name: '', price: 0, stock: 0, category: '', description: '', productImage: { url: '', alt: '' } };
const ORDER_STATUSES = ['pending', 'paid', 'awaiting_payment', 'shipped', 'completed', 'cancelled', 'refunded'];

export function StorePage() {
  const { data, loading, error, reload } = useModuleData('store');
  const [tab, setTab] = useState('products');
  const [productOpen, setProductOpen] = useState(false);
  const [draft, setDraft] = useState(EMPTY_PRODUCT);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsDraft, setSettingsDraft] = useState({});
  const [busy, setBusy] = useState(false);
  const products = data?.products || [];
  const orders = data?.orders || [];
  const reviews = data?.reviews || [];
  const settings = data?.settings || {};

  useEffect(() => { setSettingsDraft(settings); }, [data]);

  const openNew = () => { setDraft({ ...EMPTY_PRODUCT }); setProductOpen(true); };
  const openEdit = (product) => { setDraft({ ...EMPTY_PRODUCT, ...product }); setProductOpen(true); };

  const saveProduct = async () => {
    setBusy(true);
    try {
      await ownerApi.module.post('store', draft);
      setProductOpen(false);
      await reload();
    } catch (err) { window.alert(err.message); }
    finally { setBusy(false); }
  };

  const removeProduct = async (product) => {
    if (!window.confirm(`Delete “${product.name}”?`)) return;
    try { await ownerApi.module.del('store', `/${encodeURIComponent(product.id)}`); await reload(); }
    catch (err) { window.alert(err.message); }
  };

  const setOrderStatus = async (order, status) => {
    try { await ownerApi.module.post('store', { orderId: order.id, status }, '/order-status'); await reload(); }
    catch (err) { window.alert(err.message); }
  };

  const refund = async (order) => {
    if (!window.confirm('Refund this order through Stripe?')) return;
    try { await ownerApi.module.post('store', { orderId: order.id }, '/refund'); await reload(); }
    catch (err) { window.alert(err.message); }
  };

  const updateReview = async (review, approved) => {
    try { await ownerApi.module.post('store', { id: review.id, approved }, '/review'); await reload(); }
    catch (err) { window.alert(err.message); }
  };

  const removeReview = async (review) => {
    if (!window.confirm('Delete this review?')) return;
    try { await ownerApi.module.del('store', `/review/${encodeURIComponent(review.id)}`); await reload(); }
    catch (err) { window.alert(err.message); }
  };

  const saveSettings = async () => {
    setBusy(true);
    try {
      await ownerApi.module.post('store', {
        orderEmail: settingsDraft.orderEmail || '',
        taxRate: Number(settingsDraft.taxRate || 0),
        lowStockThreshold: Number(settingsDraft.lowStockThreshold || 0),
        shippingFlat: Number(settingsDraft.shippingFlat || 0),
        freeShippingThreshold: Number(settingsDraft.freeShippingThreshold || 0)
      }, '/settings');
      setSettingsOpen(false);
      await reload();
    } catch (err) { window.alert(err.message); }
    finally { setBusy(false); }
  };

  const tabs = [
    { id: 'products', label: `Products (${products.length})`, icon: Package },
    { id: 'orders', label: `Orders (${orders.length})`, icon: ShoppingBag },
    { id: 'reviews', label: `Reviews (${reviews.length})`, icon: Star },
    { id: 'settings', label: 'Settings', icon: CreditCard }
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Shop" description="Products, orders, reviews, and store settings." actions={<Button onClick={openNew}><Plus className="h-4 w-4" /> New product</Button>} />
      {error ? <div className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">{error}</div> : null}

      <div className="flex flex-wrap gap-1 rounded-lg border bg-card p-1">
        {tabs.map((item) => {
          const Icon = item.icon;
          return (
            <button key={item.id} type="button" onClick={() => setTab(item.id)} className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${tab === item.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground'}`}>
              <Icon className="h-3.5 w-3.5" />{item.label}
            </button>
          );
        })}
      </div>

      {tab === 'products' ? (
        <SectionCard title="Products" description="Catalogue and stock levels.">
          {loading ? <p className="text-sm text-muted-foreground">Loading products...</p> : products.length === 0 ? <EmptyState title="No products" action={<Button onClick={openNew}>Add product</Button>} /> : (
            <DataList>
              {products.map((product) => (
                <DataRow
                  key={product.id}
                  title={product.name}
                  subtitle={`${product.category || 'Uncategorised'} · ${product.stock} in stock`}
                  meta={product.description}
                  badge={<Badge variant={Number(product.stock) <= Number(settings.lowStockThreshold || 0) ? 'destructive' : 'secondary'}>£{Number(product.price || 0).toFixed(2)}</Badge>}
                  actions={<><Button size="sm" variant="outline" onClick={() => openEdit(product)}><Pencil className="h-3.5 w-3.5" /> Edit</Button><Button size="sm" variant="ghost" className="text-destructive" onClick={() => removeProduct(product)}><Trash2 className="h-3.5 w-3.5" /></Button></>}
                />
              ))}
            </DataList>
          )}
        </SectionCard>
      ) : null}

      {tab === 'orders' ? (
        <SectionCard title="Orders" description="Recent orders and payment status.">
          {orders.length === 0 ? <EmptyState title="No orders yet" /> : (
            <DataList>
              {orders.map((order) => (
                <DataRow
                  key={order.id}
                  title={order.customerName || 'Customer'}
                  subtitle={`${order.id} · ${(order.items || []).length} item(s)`}
                  meta={`${order.total != null ? `£${Number(order.total).toFixed(2)}` : ''} ${order.createdAt ? `· ${new Date(order.createdAt).toLocaleString()}` : ''}`}
                  badge={<Badge variant={order.status === 'refunded' ? 'outline' : 'secondary'}>{order.status || 'pending'}</Badge>}
                  actions={
                    <>
                      <select className="h-7 rounded-md border border-input bg-background px-2 text-xs" value={order.status || 'pending'} onChange={(event) => setOrderStatus(order, event.target.value)}>
                        {ORDER_STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
                      </select>
                      {order.stripePaymentIntentId ? <Button size="sm" variant="outline" onClick={() => refund(order)}>Refund</Button> : null}
                    </>
                  }
                />
              ))}
            </DataList>
          )}
        </SectionCard>
      ) : null}

      {tab === 'reviews' ? (
        <SectionCard title="Reviews" description="Approve or hide customer reviews.">
          {reviews.length === 0 ? <EmptyState title="No reviews yet" /> : (
            <DataList>
              {reviews.map((review) => (
                <DataRow
                  key={review.id}
                  title={`${review.name || 'Customer'} · ${'★'.repeat(Number(review.rating || 5))}`}
                  subtitle={review.comment}
                  badge={<Badge variant={review.approved ? 'secondary' : 'outline'}>{review.approved ? 'Approved' : 'Pending'}</Badge>}
                  actions={<><Button size="sm" variant="outline" onClick={() => updateReview(review, !review.approved)}>{review.approved ? 'Hide' : 'Approve'}</Button><Button size="sm" variant="ghost" className="text-destructive" onClick={() => removeReview(review)}><Trash2 className="h-3.5 w-3.5" /></Button></>}
                />
              ))}
            </DataList>
          )}
        </SectionCard>
      ) : null}

      {tab === 'settings' ? (
        <SectionCard title="Store settings" description="Tax, shipping, stock alerts, and order notifications.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Order notification email"><TextInput value={settingsDraft.orderEmail || ''} onChange={(event) => setSettingsDraft({ ...settingsDraft, orderEmail: event.target.value })} /></Field>
            <Field label="Tax rate (%)"><TextInput type="number" value={settingsDraft.taxRate || 0} onChange={(event) => setSettingsDraft({ ...settingsDraft, taxRate: event.target.value })} /></Field>
            <Field label="Low-stock threshold"><TextInput type="number" value={settingsDraft.lowStockThreshold || 0} onChange={(event) => setSettingsDraft({ ...settingsDraft, lowStockThreshold: event.target.value })} /></Field>
            <Field label="Flat shipping"><TextInput type="number" value={settingsDraft.shippingFlat || 0} onChange={(event) => setSettingsDraft({ ...settingsDraft, shippingFlat: event.target.value })} /></Field>
            <Field label="Free shipping over"><TextInput type="number" value={settingsDraft.freeShippingThreshold || 0} onChange={(event) => setSettingsDraft({ ...settingsDraft, freeShippingThreshold: event.target.value })} /></Field>
          </div>
          <div className="mt-4"><Button disabled={busy} onClick={saveSettings}>Save settings</Button></div>
        </SectionCard>
      ) : null}

      <Modal
        open={productOpen}
        onOpenChange={setProductOpen}
        title={draft.id ? 'Edit product' : 'New product'}
        footer={<><Button variant="outline" onClick={() => setProductOpen(false)}>Cancel</Button><Button disabled={busy || !draft.name.trim()} onClick={saveProduct}>Save product</Button></>}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Product name"><TextInput value={draft.name || ''} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></Field>
          <Field label="Category"><TextInput value={draft.category || ''} onChange={(event) => setDraft({ ...draft, category: event.target.value })} /></Field>
          <Field label="Price"><TextInput type="number" value={draft.price || 0} onChange={(event) => setDraft({ ...draft, price: Number(event.target.value) })} /></Field>
          <Field label="Stock"><TextInput type="number" value={draft.stock || 0} onChange={(event) => setDraft({ ...draft, stock: Number(event.target.value) })} /></Field>
        </div>
        <Field label="Description"><TextArea rows={3} value={draft.description || ''} onChange={(event) => setDraft({ ...draft, description: event.target.value })} /></Field>
        <Field label="Image URL"><TextInput value={draft.productImage?.url || ''} onChange={(event) => setDraft({ ...draft, productImage: { ...(draft.productImage || {}), url: event.target.value } })} /></Field>
      </Modal>
    </div>
  );
}
