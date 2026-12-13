import {
  deleteDiscount,
  deleteProduct,
  deleteReview,
  getStoreCurrencySymbol,
  getStoreData,
  markOrderRefundedFromStripe,
  sendOrderConfirmationEmail,
  updateOrderStatus,
  updateReviewApproval,
  updateStoreSettings,
  upsertDiscount,
  upsertProduct
} from '../shared/service.js';

export function renderOwnerPage({ ctx }) {
  const { products = [], orders = [], discounts = [], reviews = [], settings = {} } = getStoreData(ctx);
  const curSymbol = getStoreCurrencySymbol(ctx);
  const stripeEnabled = Boolean(ctx?.stripe?.isConfigured?.());

  return `
    <!-- ORDERS TAB -->
    <div data-op-tab-panel="orders">
      <div class="op-kpi-grid" id="op-store-kpis"></div>
      <div class="op-toolbar">
        <div class="op-toolbar-left">
          <div class="op-filter-pills" id="bc-order-pills">
            <button type="button" class="op-filter-pill active" data-ofilter="">All</button>
            <button type="button" class="op-filter-pill" data-ofilter="paid">Paid</button>
            <button type="button" class="op-filter-pill" data-ofilter="pending">Pending</button>
            <button type="button" class="op-filter-pill" data-ofilter="shipped">Shipped</button>
            <button type="button" class="op-filter-pill" data-ofilter="completed">Completed</button>
            <button type="button" class="op-filter-pill" data-ofilter="refunded">Refunded</button>
          </div>
        </div>
        <div class="op-toolbar-right">
          <div class="op-search-box">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            <input id="bc-order-search" class="bc-input" placeholder="Search orders..." />
          </div>
          <button type="button" id="bc-export-orders" class="bc-btn bc-btn-outline bc-btn-sm">Export CSV</button>
        </div>
      </div>
      <div id="bc-orders-list"></div>
    </div>

    <!-- PRODUCTS TAB -->
    <div data-op-tab-panel="products" style="display:none;">
      <div class="op-toolbar">
        <div class="op-toolbar-left">
          <div class="op-search-box">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            <input id="bc-prod-search" class="bc-input" placeholder="Search products, SKU, category..." />
          </div>
        </div>
        <div class="op-toolbar-right">
          <button type="button" id="bc-new-prod-inline" class="bc-btn bc-btn-primary bc-btn-sm">+ New Product</button>
        </div>
      </div>
      <div id="bc-products-list"></div>
    </div>

    <!-- DISCOUNTS TAB -->
    <div data-op-tab-panel="discounts" style="display:none;">
      <div class="op-toolbar">
        <div class="op-toolbar-left">
          <span class="bc-muted" style="font-size:12.5px;">Promo codes customers can apply at checkout.</span>
        </div>
        <div class="op-toolbar-right">
          <button type="button" id="bc-new-discount-btn" class="bc-btn bc-btn-primary bc-btn-sm">+ New Discount</button>
        </div>
      </div>
      <div id="bc-discounts-list"></div>
    </div>

    <!-- REVIEWS TAB -->
    <div data-op-tab-panel="reviews" style="display:none;">
      <div class="op-toolbar">
        <div class="op-toolbar-left">
          <div class="op-filter-pills" id="bc-review-pills">
            <button type="button" class="op-filter-pill active" data-rfilter="pending">Pending Approval</button>
            <button type="button" class="op-filter-pill" data-rfilter="approved">Approved</button>
            <button type="button" class="op-filter-pill" data-rfilter="">All Reviews</button>
          </div>
        </div>
      </div>
      <div id="bc-reviews-list"></div>
    </div>

    <script>
      document.addEventListener('DOMContentLoaded', function() {
        const esc = window.bcEscapeHtml;
        let products = ${JSON.stringify(products)};
        let orders = ${JSON.stringify(orders)};
        let discounts = ${JSON.stringify(discounts)};
        let reviews = ${JSON.stringify(reviews)};
        let settings = ${JSON.stringify(settings)};
        const curSymbol = ${JSON.stringify(curSymbol)};
        const stripeEnabled = ${JSON.stringify(stripeEnabled)};

        let orderStatusFilter = '';
        let reviewFilter = 'pending';

        function money(v) { return curSymbol + Number(v || 0).toFixed(2); }
        function lowStockLimit() { return Number(settings.lowStockThreshold || 5); }

        const defaultTab = orders.length > 0 ? 'orders' : 'products';
        const topbar = window.bcMountTopbar({
          activeTab: new URLSearchParams(window.location.search).get('tab') || defaultTab,
          tabs: [
            { id: 'orders', label: 'Orders', count: orders.length },
            { id: 'products', label: 'Products', count: products.length },
            { id: 'discounts', label: 'Discounts', count: discounts.length || '' },
            { id: 'reviews', label: 'Reviews', count: reviews.filter(function(r) { return !r.approved; }).length || '' }
          ],
          actionsHtml:
            (stripeEnabled ? '<span class="op-pill op-pill-success">Stripe Active</span>' : '') +
            '<button type="button" id="op-store-settings-btn" class="bc-btn bc-btn-outline bc-btn-sm">' + window.bcIcon('settings') + '<span>Settings</span></button>' +
            '<button type="button" id="op-store-add-btn" class="bc-btn bc-btn-primary bc-btn-sm">' + window.bcIcon('plus') + '<span>New Product</span></button>',
          mobileActionsHtml:
            '<button type="button" id="op-store-settings-mob" class="op-icon-btn" title="Store Settings">' + window.bcIcon('settings') + '</button>' +
            '<button type="button" id="op-store-add-mob" class="bc-btn bc-btn-primary bc-btn-sm">' + window.bcIcon('plus') + '<span>Product</span></button>'
        });

        function renderKpis() {
          const paidTotal = orders
            .filter(function(o) { return o.status !== 'cancelled' && o.status !== 'refunded'; })
            .reduce(function(sum, o) { return sum + Number(o.total || 0); }, 0);
          const openCount = orders.filter(function(o) { return o.status === 'pending' || o.status === 'paid' || o.status === 'awaiting_payment'; }).length;
          const lowCount = products.filter(function(p) { return !p.digital && Number(p.stock || 0) <= lowStockLimit(); }).length;
          document.getElementById('op-store-kpis').innerHTML =
            '<div class="op-kpi-card"><div class="op-kpi-top"><span>Gross Sales</span>' + window.bcIcon('store') + '</div><div class="op-kpi-val op-mono">' + esc(money(paidTotal)) + '</div><div class="op-kpi-sub">' + orders.length + ' total order' + (orders.length === 1 ? '' : 's') + '</div></div>' +
            '<div class="op-kpi-card"><div class="op-kpi-top"><span>To Fulfill</span>' + window.bcIcon('inbox') + '</div><div class="op-kpi-val">' + openCount + '</div><div class="op-kpi-sub">' + (openCount ? 'Awaiting shipment' : 'All fulfilled') + '</div></div>' +
            '<div class="op-kpi-card"><div class="op-kpi-top"><span>Catalog</span>' + window.bcIcon('tag') + '</div><div class="op-kpi-val">' + products.length + '</div><div class="op-kpi-sub">' + (lowCount ? (lowCount + ' low/out of stock') : 'Healthy stock') + '</div></div>' +
            '<div class="op-kpi-card"><div class="op-kpi-top"><span>Payments</span>' + window.bcIcon('shield') + '</div><div class="op-kpi-val" style="font-size:16px; padding-top:4px;">' + (stripeEnabled ? 'Card Ready' : 'Manual') + '</div><div class="op-kpi-sub">' + (stripeEnabled ? 'Stripe Checkout live' : 'Offline orders') + '</div></div>';
        }

        function orderTone(status) {
          if (status === 'paid' || status === 'completed') return 'op-pill-success';
          if (status === 'shipped') return 'op-pill-info';
          if (status === 'cancelled' || status === 'refunded') return 'op-pill-danger';
          return 'op-pill-warning';
        }
        function orderLabel(o) {
          if (o.status === 'awaiting_payment') return 'Awaiting Payment';
          if (o.status === 'paid' && o.paymentProvider === 'stripe') return 'Paid (Card)';
          return o.status ? (o.status.charAt(0).toUpperCase() + o.status.slice(1)) : 'Pending';
        }

        function renderOrders() {
          topbar.updateCount('orders', orders.length);
          renderKpis();
          const el = document.getElementById('bc-orders-list');
          const q = String(document.getElementById('bc-order-search').value || '').trim().toLowerCase();
          const filtered = orders.filter(function(o) {
            if (orderStatusFilter && o.status !== orderStatusFilter) return false;
            if (!q) return true;
            return [o.id, o.customerName, o.customerEmail, o.customerPhone].join(' ').toLowerCase().includes(q);
          });
          if (!filtered.length) {
            el.innerHTML = '<div class="op-surface op-empty"><span class="op-empty-icon">' + window.bcIcon('inbox') + '</span><h3>No orders match</h3><p>Customer orders placed through your storefront will appear here.</p></div>';
            return;
          }
          el.innerHTML = '<div class="op-list">' + filtered.map(function(o) {
            const initials = String(o.customerName || 'C').trim().slice(0, 2).toUpperCase();
            const summary = (o.items || []).map(function(i) { return i.name + ' ×' + i.qty; }).join(', ') || 'Order';
            return '<div class="op-list-row" data-oid="' + esc(o.id) + '">' +
              '<span class="op-avatar op-avatar-round">' + esc(initials) + '</span>' +
              '<div class="op-row-main">' +
                '<div class="op-row-title"><span class="op-row-title-text">' + esc(o.customerName || 'Customer') + '</span><span class="bc-muted op-mono" style="font-size:11.5px; font-weight:400;">' + esc(o.id) + '</span></div>' +
                '<div class="op-row-sub">' + esc(summary) + '</div>' +
              '</div>' +
              '<div class="op-row-end">' +
                '<strong class="op-mono" style="font-size:13.5px;">' + esc(money(o.total)) + '</strong>' +
                '<span class="op-pill ' + orderTone(o.status) + '">' + esc(orderLabel(o)) + '</span>' +
                window.bcIcon('chevronRight', 'op-row-chevron') +
              '</div>' +
            '</div>';
          }).join('') + '</div>';
        }

        function openOrderInspector(order) {
          if (!order) return;
          const statuses = ['pending', 'awaiting_payment', 'paid', 'shipped', 'completed', 'cancelled', 'refunded'];
          const addr = order.shippingAddress && order.shippingAddress.line1
            ? [order.shippingAddress.line1, order.shippingAddress.city, order.shippingAddress.postalCode, order.shippingAddress.country].filter(Boolean).join(', ')
            : '';
          const itemsHtml = (order.items || []).map(function(i) {
            return '<div style="display:flex; justify-content:space-between; padding:8px 0; border-bottom:1px solid var(--op-border); font-size:13px;">' +
              '<span><strong>' + esc(i.name) + '</strong>' + (i.variantLabel ? ' <span class="bc-muted">(' + esc(i.variantLabel) + ')</span>' : '') + ' × ' + Number(i.qty || 1) + '</span>' +
              '<span class="op-mono">' + esc(money(Number(i.price || 0) * Number(i.qty || 1))) + '</span>' +
            '</div>';
          }).join('');

          const canRefund = order.paymentProvider === 'stripe' && order.stripePaymentIntentId && order.status !== 'refunded';

          window.bcDrawer.open({
            title: 'Order ' + order.id,
            subtitle: (order.createdAt ? new Date(order.createdAt).toLocaleString() : 'Customer Order'),
            html:
              '<div class="op-surface" style="margin:0; padding:13px;">' +
                '<div style="font-weight:600; font-size:13.5px;">' + esc(order.customerName || 'Customer') + '</div>' +
                '<div class="bc-muted" style="font-size:12.5px;">' + esc(order.customerEmail || '') + (order.customerPhone ? ' · ' + esc(order.customerPhone) : '') + '</div>' +
                (addr ? '<div style="margin-top:8px; padding-top:8px; border-top:1px solid var(--op-border); font-size:12.5px; display:flex; justify-content:space-between; align-items:center; gap:8px;"><span><strong>Ship to:</strong> ' + esc(addr) + '</span><button type="button" class="bc-btn bc-btn-ghost bc-btn-sm" id="op-copy-addr">' + window.bcIcon('copy') + '</button></div>' : '') +
              '</div>' +
              '<label class="bc-label"><span>Fulfillment Status</span><select id="op-ord-status" class="bc-select">' +
                statuses.map(function(s) {
                  return '<option value="' + s + '"' + (order.status === s ? ' selected' : '') + '>' + s.replace('_', ' ').toUpperCase() + '</option>';
                }).join('') +
              '</select></label>' +
              '<div class="op-surface" style="margin:0; padding:13px;">' +
                '<div style="font-size:11.5px; font-weight:600; text-transform:uppercase; color:var(--op-fg-muted); margin-bottom:4px;">Line Items</div>' +
                itemsHtml +
                (order.discountAmount ? '<div style="display:flex; justify-content:space-between; padding-top:8px; font-size:12.5px; color:var(--op-fg-muted);"><span>Discount (' + esc(order.discountCode || '') + ')</span><span class="op-mono">-' + esc(money(order.discountAmount)) + '</span></div>' : '') +
                (order.shipping ? '<div style="display:flex; justify-content:space-between; padding-top:4px; font-size:12.5px; color:var(--op-fg-muted);"><span>Shipping</span><span class="op-mono">' + esc(money(order.shipping)) + '</span></div>' : '') +
                (order.tax ? '<div style="display:flex; justify-content:space-between; padding-top:4px; font-size:12.5px; color:var(--op-fg-muted);"><span>Tax</span><span class="op-mono">' + esc(money(order.tax)) + '</span></div>' : '') +
                '<div style="display:flex; justify-content:space-between; padding-top:10px; margin-top:6px; border-top:1px solid var(--op-border); font-weight:700; font-size:14.5px;"><span>Total</span><span class="op-mono">' + esc(money(order.total)) + '</span></div>' +
              '</div>',
            footerHtml:
              (canRefund ? '<button type="button" class="bc-btn bc-btn-danger" id="op-ord-refund" style="margin-right:auto;">Refund Card</button>' : '') +
              '<button type="button" class="bc-btn bc-btn-outline" id="op-ord-resend">Resend Receipt</button>' +
              '<button type="button" class="bc-btn bc-btn-primary" id="op-ord-save">Update Order</button>',
            onMount: function(body, foot) {
              body.querySelector('#op-copy-addr')?.addEventListener('click', async function() {
                try { await navigator.clipboard.writeText(addr); window.bcToast('Shipping address copied'); } catch (_) {}
              });
              foot.querySelector('#op-ord-save').addEventListener('click', async function() {
                const nextStatus = body.querySelector('#op-ord-status').value;
                try {
                  const res = await window.bcOwnerFetch('/api/owner/store/order-status', 'POST', { orderId: order.id, status: nextStatus });
                  const idx = orders.findIndex(function(o) { return o.id === order.id; });
                  if (idx >= 0) orders[idx] = res.data || res;
                  renderOrders();
                  window.bcDrawer.close();
                  window.bcToast('Order updated to ' + nextStatus);
                } catch (err) { window.bcToast.error(err.message); }
              });
              foot.querySelector('#op-ord-resend').addEventListener('click', async function() {
                try {
                  const res = await window.bcOwnerFetch('/api/owner/store/resend-confirmation', 'POST', { orderId: order.id });
                  if (res.sent) window.bcToast('Confirmation email sent');
                  else window.bcToast.error('Email not sent — check Resend configuration');
                } catch (err) { window.bcToast.error(err.message); }
              });
              foot.querySelector('#op-ord-refund')?.addEventListener('click', async function() {
                const ok = await window.bcConfirm({ title: 'Issue Full Refund?', message: 'Refund ' + money(order.total) + ' to ' + (order.customerName || 'customer') + ' via Stripe?', confirmText: 'Issue Refund', danger: true });
                if (!ok) return;
                try {
                  const res = await window.bcOwnerFetch('/api/owner/store/refund', 'POST', { orderId: order.id });
                  const idx = orders.findIndex(function(o) { return o.id === order.id; });
                  if (idx >= 0) orders[idx] = res.data || res;
                  renderOrders();
                  window.bcDrawer.close();
                  window.bcToast('Card payment refunded');
                } catch (err) { window.bcToast.error(err.message); }
              });
            }
          });
        }

        function renderProducts() {
          topbar.updateCount('products', products.length);
          renderKpis();
          const el = document.getElementById('bc-products-list');
          const q = String(document.getElementById('bc-prod-search').value || '').trim().toLowerCase();
          const filtered = products.filter(function(p) {
            if (!q) return true;
            return [p.name, p.sku, p.category, p.description].join(' ').toLowerCase().includes(q);
          });
          if (!filtered.length) {
            el.innerHTML = '<div class="op-surface op-empty"><span class="op-empty-icon">' + window.bcIcon('store') + '</span><h3>No products yet</h3><p>Add physical or digital products to start selling on your website.</p></div>';
            return;
          }
          el.innerHTML = '<div class="op-list">' + filtered.map(function(p) {
            const vStock = (p.variants || []).reduce(function(s, v) { return s + Number(v.stock || 0); }, 0);
            const stock = (p.variants || []).length ? vStock : Number(p.stock || 0);
            const stockPill = p.digital
              ? '<span class="op-pill op-pill-info">Digital</span>'
              : stock <= 0
                ? '<span class="op-pill op-pill-danger">Out of stock</span>'
                : stock <= lowStockLimit()
                  ? '<span class="op-pill op-pill-warning">' + stock + ' low</span>'
                  : '<span class="op-pill op-pill-success">' + stock + ' in stock</span>';
            const img = p.productImage && p.productImage.url;
            const sub = [p.category, p.sku ? ('SKU ' + p.sku) : '', (p.variants || []).length ? (p.variants.length + ' variants') : ''].filter(Boolean).join(' · ') || 'Standard product';
            return '<div class="op-list-row" data-pid="' + esc(p.id) + '">' +
              '<span class="op-avatar">' + (img ? '<img src="' + esc(window.bcAssetUrl(img)) + '" alt="" />' : window.bcIcon('store')) + '</span>' +
              '<div class="op-row-main">' +
                '<div class="op-row-title"><span class="op-row-title-text">' + esc(p.name) + '</span></div>' +
                '<div class="op-row-sub">' + esc(sub) + '</div>' +
              '</div>' +
              '<div class="op-row-end">' +
                '<strong class="op-mono" style="font-size:13.5px;">' + esc(money(p.price)) + '</strong>' +
                stockPill +
                window.bcIcon('chevronRight', 'op-row-chevron') +
              '</div>' +
            '</div>';
          }).join('') + '</div>';
        }

        function openProductDrawer(product) {
          let variants = product && Array.isArray(product.variants) ? product.variants.map(function(v) { return Object.assign({}, v); }) : [];

          window.bcDrawer.open({
            size: 'lg',
            title: product ? 'Edit Product' : 'New Product',
            subtitle: product ? (product.slug ? '/shop/' + product.slug : product.id) : 'Create a catalog item',
            html:
              window.bcRenderImageSlot({ id: 'op-p-img', label: 'Product Photo', url: product?.productImage?.url || '', ratio: '4 / 3' }) +
              '<div class="op-grid-2">' +
                '<label class="bc-label"><span>Product Name</span><input class="bc-input" id="op-p-name" value="' + esc(product?.name || '') + '" required /></label>' +
                '<label class="bc-label"><span>Category</span><input class="bc-input" id="op-p-cat" value="' + esc(product?.category || '') + '" placeholder="e.g. Apparel, Prints" /></label>' +
              '</div>' +
              '<div class="op-grid-3">' +
                '<label class="bc-label"><span>Price (' + esc(curSymbol) + ')</span><input type="number" step="0.01" class="bc-input" id="op-p-price" value="' + (product ? Number(product.price || 0) : '') + '" required /></label>' +
                '<label class="bc-label"><span>Stock Qty</span><input type="number" class="bc-input" id="op-p-stock" value="' + (product ? Number(product.stock || 0) : 10) + '" /></label>' +
                '<label class="bc-label"><span>SKU</span><input class="bc-input" id="op-p-sku" value="' + esc(product?.sku || '') + '" placeholder="Optional" /></label>' +
              '</div>' +
              '<label class="bc-label"><span>Description</span><textarea class="bc-textarea" rows="3" id="op-p-desc">' + esc(product?.description || '') + '</textarea></label>' +
              '<div class="op-switch-row">' +
                '<div class="op-switch-copy"><span class="op-switch-title">Digital Download Product</span><span class="op-switch-desc">Skips shipping and delivers a download URL after purchase.</span></div>' +
                '<label class="op-switch"><input type="checkbox" id="op-p-digital" ' + (product?.digital ? 'checked' : '') + ' /><span class="op-switch-track"></span></label>' +
              '</div>' +
              '<label class="bc-label" id="op-p-dl-wrap" style="' + (product?.digital ? '' : 'display:none;') + '"><span>Digital File / Download URL</span><input class="bc-input" id="op-p-dl" value="' + esc(product?.downloadUrl || '') + '" placeholder="https://... or /uploads/..." /></label>' +
              '<details class="bc-accordion" ' + (variants.length ? 'open' : '') + '>' +
                '<summary><span>Variants (<span id="op-v-count">' + variants.length + '</span>)</span><button type="button" class="bc-btn bc-btn-outline bc-btn-sm" id="op-v-add">+ Add Variant</button></summary>' +
                '<div class="bc-accordion-body" id="op-v-list"></div>' +
              '</details>',
            footerHtml:
              (product ? '<button type="button" class="bc-btn bc-btn-danger" id="op-p-del" style="margin-right:auto;">Delete</button><a href="' + esc((window.bcSitePrefix || '') + '/shop/' + encodeURIComponent(product.slug || product.id)) + '" target="_blank" class="bc-btn bc-btn-ghost">View ↗</a>' : '') +
              '<button type="button" class="bc-btn bc-btn-outline" id="op-p-cancel">Cancel</button>' +
              '<button type="button" class="bc-btn bc-btn-primary" id="op-p-save">' + (product ? 'Save Changes' : 'Create Product') + '</button>',
            onMount: function(body, foot) {
              const vList = body.querySelector('#op-v-list');
              const vCount = body.querySelector('#op-v-count');
              const digChk = body.querySelector('#op-p-digital');
              const dlWrap = body.querySelector('#op-p-dl-wrap');

              digChk.addEventListener('change', function() { dlWrap.style.display = digChk.checked ? '' : 'none'; });

              function drawVariants() {
                vCount.textContent = String(variants.length);
                if (!variants.length) {
                  vList.innerHTML = '<p class="bc-muted" style="margin:0; font-size:12px;">No variants — base price and stock apply.</p>';
                  return;
                }
                vList.innerHTML = variants.map(function(v, idx) {
                  return '<div style="display:grid; grid-template-columns:1.4fr 1fr 86px 76px auto; gap:6px; align-items:center;">' +
                    '<input class="bc-input" placeholder="Size / Option" data-vidx="' + idx + '" data-vf="label" value="' + esc(v.label || '') + '" />' +
                    '<input class="bc-input" placeholder="SKU" data-vidx="' + idx + '" data-vf="sku" value="' + esc(v.sku || '') + '" />' +
                    '<input type="number" step="0.01" class="bc-input" placeholder="Price" data-vidx="' + idx + '" data-vf="price" value="' + Number(v.price || 0) + '" />' +
                    '<input type="number" class="bc-input" placeholder="Qty" data-vidx="' + idx + '" data-vf="stock" value="' + Number(v.stock || 0) + '" />' +
                    '<button type="button" class="op-icon-btn" data-vdel="' + idx + '">' + window.bcIcon('trash') + '</button>' +
                  '</div>';
                }).join('');
              }
              drawVariants();

              body.querySelector('#op-v-add').addEventListener('click', function(e) {
                e.preventDefault();
                variants.push({ id: 'var-' + Date.now(), label: 'Option ' + (variants.length + 1), sku: '', price: Number(body.querySelector('#op-p-price').value || 0), stock: 5 });
                body.querySelector('details.bc-accordion').open = true;
                drawVariants();
              });
              vList.addEventListener('input', function(e) {
                const idx = Number(e.target.getAttribute('data-vidx'));
                const f = e.target.getAttribute('data-vf');
                if (!Number.isNaN(idx) && f && variants[idx]) {
                  variants[idx][f] = (f === 'price' || f === 'stock') ? Number(e.target.value) : e.target.value;
                }
              });
              vList.addEventListener('click', function(e) {
                const btn = e.target.closest('[data-vdel]');
                if (!btn) return;
                variants.splice(Number(btn.getAttribute('data-vdel')), 1);
                drawVariants();
              });

              foot.querySelector('#op-p-cancel').addEventListener('click', function() { window.bcDrawer.close(); });
              foot.querySelector('#op-p-del')?.addEventListener('click', async function() {
                const ok = await window.bcConfirm({ title: 'Delete Product?', message: 'Remove "' + product.name + '" from your store catalog?', confirmText: 'Delete Product', danger: true });
                if (!ok) return;
                try {
                  await window.bcOwnerFetch('/api/owner/store/' + encodeURIComponent(product.id), 'DELETE');
                  products = products.filter(function(p) { return p.id !== product.id; });
                  renderProducts();
                  window.bcDrawer.close();
                  window.bcToast('Product deleted');
                } catch (err) { window.bcToast.error(err.message); }
              });

              foot.querySelector('#op-p-save').addEventListener('click', async function() {
                const name = body.querySelector('#op-p-name').value.trim();
                if (!name) { body.querySelector('#op-p-name').focus(); return; }
                try {
                  const res = await window.bcOwnerFetch('/api/owner/store', 'POST', {
                    id: product ? product.id : undefined,
                    name: name,
                    sku: body.querySelector('#op-p-sku').value.trim(),
                    price: Number(body.querySelector('#op-p-price').value || 0),
                    stock: Number(body.querySelector('#op-p-stock').value || 0),
                    category: body.querySelector('#op-p-cat').value.trim(),
                    description: body.querySelector('#op-p-desc').value.trim(),
                    digital: digChk.checked,
                    downloadUrl: body.querySelector('#op-p-dl').value.trim(),
                    variants: variants,
                    productImage: { url: body.querySelector('#op-p-img').value }
                  });
                  const saved = res.data || res;
                  const idx = products.findIndex(function(p) { return p.id === saved.id; });
                  if (idx >= 0) products[idx] = saved;
                  else products.unshift(saved);
                  renderProducts();
                  topbar.setTab('products');
                  window.bcDrawer.close();
                  window.bcToast(product ? 'Product updated' : 'Product created');
                } catch (err) { window.bcToast.error(err.message || 'Save failed'); }
              });
            }
          });
        }

        function renderDiscounts() {
          topbar.updateCount('discounts', discounts.length || '');
          const el = document.getElementById('bc-discounts-list');
          if (!discounts.length) {
            el.innerHTML = '<div class="op-surface op-empty"><span class="op-empty-icon">' + window.bcIcon('tag') + '</span><h3>No promo codes</h3><p>Create percentage or fixed-amount discount codes for campaigns.</p></div>';
            return;
          }
          el.innerHTML = '<div class="op-list">' + discounts.map(function(d) {
            const val = d.type === 'percentage' ? (d.value + '% off') : (money(d.value) + ' off');
            const sub = [val, d.minSubtotal ? ('Min ' + money(d.minSubtotal)) : '', Number(d.usedCount || 0) + (d.usageLimit ? ('/' + d.usageLimit) : '') + ' used'].filter(Boolean).join(' · ');
            return '<div class="op-list-row" data-did="' + esc(d.id) + '">' +
              '<span class="op-avatar">' + window.bcIcon('tag') + '</span>' +
              '<div class="op-row-main">' +
                '<div class="op-row-title"><span class="op-mono" style="letter-spacing:0.04em;">' + esc(d.code) + '</span></div>' +
                '<div class="op-row-sub">' + esc(sub) + '</div>' +
              '</div>' +
              '<div class="op-row-end">' +
                '<span class="op-pill ' + (d.active !== false ? 'op-pill-success' : '') + '">' + (d.active !== false ? 'Active' : 'Paused') + '</span>' +
                window.bcIcon('chevronRight', 'op-row-chevron') +
              '</div>' +
            '</div>';
          }).join('') + '</div>';
        }

        function openDiscountDrawer(d) {
          window.bcDrawer.open({
            title: d ? ('Edit ' + d.code) : 'New Discount Code',
            html:
              '<div class="op-grid-2">' +
                '<label class="bc-label"><span>Promo Code</span><input class="bc-input op-mono" id="op-d-code" value="' + esc(d?.code || '') + '" placeholder="WELCOME10" style="text-transform:uppercase;" /></label>' +
                '<label class="bc-label"><span>Discount Type</span><select class="bc-select" id="op-d-type"><option value="percentage"' + (d?.type !== 'fixed' ? ' selected' : '') + '>Percentage (%)</option><option value="fixed"' + (d?.type === 'fixed' ? ' selected' : '') + '>Fixed (' + esc(curSymbol) + ')</option></select></label>' +
              '</div>' +
              '<div class="op-grid-2">' +
                '<label class="bc-label"><span>Discount Value</span><input type="number" step="0.01" class="bc-input" id="op-d-val" value="' + (d ? Number(d.value || 0) : 10) + '" /></label>' +
                '<label class="bc-label"><span>Min. Order Subtotal</span><input type="number" step="0.01" class="bc-input" id="op-d-min" value="' + (d?.minSubtotal || '') + '" placeholder="0.00" /></label>' +
              '</div>' +
              '<div class="op-grid-2">' +
                '<label class="bc-label"><span>Expiry Date</span><input type="date" class="bc-input" id="op-d-exp" value="' + esc(d?.expiresAt ? String(d.expiresAt).slice(0, 10) : '') + '" /></label>' +
                '<label class="bc-label"><span>Usage Limit (0 = unlimited)</span><input type="number" min="0" class="bc-input" id="op-d-lim" value="' + Number(d?.usageLimit || 0) + '" /></label>' +
              '</div>' +
              '<div class="op-switch-row"><div class="op-switch-copy"><span class="op-switch-title">Code Active</span><span class="op-switch-desc">Allow customers to redeem at checkout.</span></div><label class="op-switch"><input type="checkbox" id="op-d-active" ' + (d ? (d.active !== false ? 'checked' : '') : 'checked') + ' /><span class="op-switch-track"></span></label></div>',
            footerHtml:
              (d ? '<button type="button" class="bc-btn bc-btn-danger" id="op-d-del" style="margin-right:auto;">Delete</button>' : '') +
              '<button type="button" class="bc-btn bc-btn-outline" id="op-d-cancel">Cancel</button>' +
              '<button type="button" class="bc-btn bc-btn-primary" id="op-d-save">Save Discount</button>',
            onMount: function(body, foot) {
              foot.querySelector('#op-d-cancel').addEventListener('click', function() { window.bcDrawer.close(); });
              foot.querySelector('#op-d-del')?.addEventListener('click', async function() {
                const ok = await window.bcConfirm({ title: 'Delete Discount?', message: 'Delete promo code "' + d.code + '"?', confirmText: 'Delete', danger: true });
                if (!ok) return;
                await window.bcOwnerFetch('/api/owner/store/discount/' + encodeURIComponent(d.id), 'DELETE');
                discounts = discounts.filter(function(x) { return x.id !== d.id; });
                renderDiscounts();
                window.bcDrawer.close();
                window.bcToast('Discount deleted');
              });
              foot.querySelector('#op-d-save').addEventListener('click', async function() {
                try {
                  const res = await window.bcOwnerFetch('/api/owner/store/discount', 'POST', {
                    id: d ? d.id : undefined,
                    code: body.querySelector('#op-d-code').value.trim().toUpperCase(),
                    type: body.querySelector('#op-d-type').value,
                    value: Number(body.querySelector('#op-d-val').value || 0),
                    minSubtotal: Number(body.querySelector('#op-d-min').value || 0),
                    expiresAt: body.querySelector('#op-d-exp').value,
                    usageLimit: Number(body.querySelector('#op-d-lim').value || 0),
                    active: body.querySelector('#op-d-active').checked
                  });
                  const saved = res.data || res;
                  const idx = discounts.findIndex(function(x) { return x.id === saved.id; });
                  if (idx >= 0) discounts[idx] = saved;
                  else discounts.push(saved);
                  renderDiscounts();
                  window.bcDrawer.close();
                  window.bcToast('Discount saved');
                } catch (err) { window.bcToast.error(err.message); }
              });
            }
          });
        }

        function renderReviews() {
          const pendingCount = reviews.filter(function(r) { return !r.approved; }).length;
          topbar.updateCount('reviews', pendingCount || '');
          const el = document.getElementById('bc-reviews-list');
          const filtered = reviews.filter(function(r) {
            if (reviewFilter === 'pending') return !r.approved;
            if (reviewFilter === 'approved') return r.approved;
            return true;
          });
          if (!filtered.length) {
            el.innerHTML = '<div class="op-surface op-empty"><span class="op-empty-icon">' + window.bcIcon('star') + '</span><h3>No reviews in this view</h3><p>Customer product ratings and reviews appear here for moderation.</p></div>';
            return;
          }
          el.innerHTML = '<div class="op-list">' + filtered.map(function(r) {
            const prod = products.find(function(p) { return p.id === r.productId; });
            const stars = '★'.repeat(Math.max(1, Number(r.rating || 5))) + '☆'.repeat(Math.max(0, 5 - Number(r.rating || 5)));
            return '<div class="op-list-row" style="cursor:default; align-items:flex-start;">' +
              '<div class="op-row-main" style="white-space:normal;">' +
                '<div class="op-row-title"><span>' + esc(r.name || 'Customer') + '</span><span style="color:var(--op-warning); letter-spacing:1px;">' + stars + '</span><span class="op-pill ' + (r.approved ? 'op-pill-success' : 'op-pill-warning') + '">' + (r.approved ? 'Approved' : 'Pending') + '</span></div>' +
                '<div class="bc-muted" style="font-size:12px;">' + esc(prod ? prod.name : 'Product') + ' · ' + (r.createdAt ? new Date(r.createdAt).toLocaleDateString() : '') + '</div>' +
                '<p style="margin:6px 0 0; font-size:13px; color:var(--op-fg-secondary);">' + esc(r.comment || '') + '</p>' +
              '</div>' +
              '<div class="op-row-end">' +
                '<button type="button" class="bc-btn ' + (r.approved ? 'bc-btn-outline' : 'bc-btn-primary') + ' bc-btn-sm" data-rapprove="' + esc(r.id) + '" data-rval="' + (r.approved ? '0' : '1') + '">' + (r.approved ? 'Hide' : 'Approve') + '</button>' +
                '<button type="button" class="op-icon-btn" data-rdel="' + esc(r.id) + '" title="Delete">' + window.bcIcon('trash') + '</button>' +
              '</div>' +
            '</div>';
          }).join('') + '</div>';
        }

        function openStoreSettingsDrawer() {
          window.bcDrawer.open({
            title: 'Store Settings',
            subtitle: 'Tax, shipping thresholds, and inventory alerts',
            html:
              '<label class="bc-label"><span>Order Notification Email</span><input type="email" class="bc-input" id="op-ss-email" value="' + esc(settings.orderEmail || '') + '" placeholder="orders@yourdomain.com" /></label>' +
              '<div class="op-grid-2">' +
                '<label class="bc-label"><span>Tax Rate (%)</span><input type="number" step="0.01" min="0" class="bc-input" id="op-ss-tax" value="' + Number(settings.taxRate || 0) + '" /></label>' +
                '<label class="bc-label"><span>Low-Stock Alert Threshold</span><input type="number" min="0" class="bc-input" id="op-ss-low" value="' + lowStockLimit() + '" /></label>' +
              '</div>' +
              '<div class="op-grid-2">' +
                '<label class="bc-label"><span>Flat Shipping (' + esc(curSymbol) + ')</span><input type="number" step="0.01" min="0" class="bc-input" id="op-ss-ship" value="' + Number(settings.shippingFlat || 0) + '" /></label>' +
                '<label class="bc-label"><span>Free Shipping Over (' + esc(curSymbol) + ')</span><input type="number" step="0.01" min="0" class="bc-input" id="op-ss-free" value="' + Number(settings.freeShippingThreshold || 0) + '" /></label>' +
              '</div>',
            footerHtml:
              '<button type="button" class="bc-btn bc-btn-outline" id="op-ss-cancel">Cancel</button>' +
              '<button type="button" class="bc-btn bc-btn-primary" id="op-ss-save">Save Settings</button>',
            onMount: function(body, foot) {
              foot.querySelector('#op-ss-cancel').addEventListener('click', function() { window.bcDrawer.close(); });
              foot.querySelector('#op-ss-save').addEventListener('click', async function() {
                const next = {
                  orderEmail: body.querySelector('#op-ss-email').value.trim(),
                  taxRate: Number(body.querySelector('#op-ss-tax').value || 0),
                  lowStockThreshold: Number(body.querySelector('#op-ss-low').value || 0),
                  shippingFlat: Number(body.querySelector('#op-ss-ship').value || 0),
                  freeShippingThreshold: Number(body.querySelector('#op-ss-free').value || 0)
                };
                try {
                  await window.bcOwnerFetch('/api/owner/store/settings', 'POST', next);
                  settings = Object.assign({}, settings, next);
                  renderProducts();
                  window.bcDrawer.close();
                  window.bcToast('Store settings saved');
                } catch (err) { window.bcToast.error(err.message); }
              });
            }
          });
        }

        // Event Bindings
        document.getElementById('op-store-settings-btn')?.addEventListener('click', openStoreSettingsDrawer);
        document.getElementById('op-store-settings-mob')?.addEventListener('click', openStoreSettingsDrawer);
        document.getElementById('op-store-add-btn')?.addEventListener('click', function() { openProductDrawer(null); });
        document.getElementById('op-store-add-mob')?.addEventListener('click', function() { openProductDrawer(null); });
        document.getElementById('bc-new-prod-inline')?.addEventListener('click', function() { openProductDrawer(null); });
        document.getElementById('bc-new-discount-btn')?.addEventListener('click', function() { openDiscountDrawer(null); });

        document.getElementById('bc-order-pills').addEventListener('click', function(e) {
          const btn = e.target.closest('[data-ofilter]');
          if (!btn) return;
          orderStatusFilter = btn.getAttribute('data-ofilter');
          document.querySelectorAll('[data-ofilter]').forEach(function(b) { b.classList.toggle('active', b === btn); });
          renderOrders();
        });
        document.getElementById('bc-order-search').addEventListener('input', renderOrders);
        document.getElementById('bc-prod-search').addEventListener('input', renderProducts);

        document.getElementById('bc-orders-list').addEventListener('click', function(e) {
          const row = e.target.closest('[data-oid]');
          if (!row) return;
          openOrderInspector(orders.find(function(o) { return o.id === row.getAttribute('data-oid'); }));
        });
        document.getElementById('bc-products-list').addEventListener('click', function(e) {
          const row = e.target.closest('[data-pid]');
          if (!row) return;
          openProductDrawer(products.find(function(p) { return p.id === row.getAttribute('data-pid'); }));
        });
        document.getElementById('bc-discounts-list').addEventListener('click', function(e) {
          const row = e.target.closest('[data-did]');
          if (!row) return;
          openDiscountDrawer(discounts.find(function(d) { return d.id === row.getAttribute('data-did'); }));
        });

        document.getElementById('bc-review-pills').addEventListener('click', function(e) {
          const btn = e.target.closest('[data-rfilter]');
          if (!btn) return;
          reviewFilter = btn.getAttribute('data-rfilter');
          document.querySelectorAll('[data-rfilter]').forEach(function(b) { b.classList.toggle('active', b === btn); });
          renderReviews();
        });
        document.getElementById('bc-reviews-list').addEventListener('click', async function(e) {
          const appBtn = e.target.closest('[data-rapprove]');
          if (appBtn) {
            const id = appBtn.getAttribute('data-rapprove');
            const res = await window.bcOwnerFetch('/api/owner/store/review', 'POST', { id: id, approved: appBtn.getAttribute('data-rval') === '1' });
            const idx = reviews.findIndex(function(r) { return r.id === id; });
            if (idx >= 0) reviews[idx] = res.data || res;
            renderReviews();
            window.bcToast('Review updated');
            return;
          }
          const delBtn = e.target.closest('[data-rdel]');
          if (delBtn) {
            const id = delBtn.getAttribute('data-rdel');
            const ok = await window.bcConfirm({ title: 'Delete Review?', message: 'Permanently delete this customer review?', confirmText: 'Delete', danger: true });
            if (!ok) return;
            await window.bcOwnerFetch('/api/owner/store/review/' + encodeURIComponent(id), 'DELETE');
            reviews = reviews.filter(function(r) { return r.id !== id; });
            renderReviews();
            window.bcToast('Review deleted');
          }
        });

        document.getElementById('bc-export-orders').addEventListener('click', function() {
          const rows = [['Order', 'Date', 'Customer', 'Email', 'Phone', 'Status', 'Total', 'Items']];
          orders.forEach(function(o) {
            rows.push([o.id, o.createdAt, o.customerName, o.customerEmail, o.customerPhone, o.status, o.total, (o.items || []).map(function(i) { return i.name + ' x' + i.qty; }).join('; ')]);
          });
          const csv = rows.map(function(r) { return r.map(function(v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }).join(','); }).join('\\n');
          const link = document.createElement('a');
          link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
          link.download = 'orders.csv';
          link.click();
        });

        renderOrders();
        renderProducts();
        renderDiscounts();
        renderReviews();

        if (new URLSearchParams(window.location.search).get('new') === '1') {
          openProductDrawer(null);
        }
      });
    </script>
  `;
}

export async function handleApi({ req, parts, body, ctx }) {
  if (req.method === 'GET') return getStoreData(ctx);

  if (req.method === 'POST' && parts[3] === 'order-status') {
    try {
      return { ok: true, data: updateOrderStatus(ctx, body.orderId, body.status) };
    } catch (err) {
      return { status: 400, data: { error: err.message } };
    }
  }

  if (req.method === 'POST' && parts[3] === 'refund') {
    try {
      const { orders = [] } = getStoreData(ctx);
      const order = orders.find((o) => o.id === body.orderId);
      if (!order) return { status: 404, data: { error: 'Order not found' } };
      if (!order.stripePaymentIntentId) {
        return { status: 400, data: { error: 'This order does not have a Stripe payment intent to refund' } };
      }
      const refund = await ctx.stripe.refundPayment({ paymentIntentId: order.stripePaymentIntentId });
      const updated = markOrderRefundedFromStripe(ctx, { orderId: order.id, refundId: refund.id });
      return { status: 200, data: updated };
    } catch (err) {
      return { status: 400, data: { error: err.message } };
    }
  }

  if (req.method === 'POST' && parts[3] === 'discount') {
    try {
      return { ok: true, data: upsertDiscount(ctx, body) };
    } catch (err) {
      return { status: 400, data: { error: err.message } };
    }
  }

  if (req.method === 'POST' && parts[3] === 'review') {
    try {
      return { ok: true, data: updateReviewApproval(ctx, body.id, body.approved) };
    } catch (err) {
      return { status: 400, data: { error: err.message } };
    }
  }

  if (req.method === 'DELETE' && parts[3] === 'review' && parts[4]) {
    return { ok: true, data: deleteReview(ctx, decodeURIComponent(parts[4])) };
  }

  if (req.method === 'DELETE' && parts[3] === 'discount' && parts[4]) {
    return { ok: true, data: deleteDiscount(ctx, decodeURIComponent(parts[4])) };
  }

  if (req.method === 'POST' && parts[3] === 'settings') {
    return { ok: true, data: updateStoreSettings(ctx, body) };
  }

  if (req.method === 'POST' && parts[3] === 'resend-confirmation') {
    try {
      const result = await sendOrderConfirmationEmail(ctx, body.orderId, { force: true });
      return { ok: true, ...result };
    } catch (err) {
      return { status: 400, data: { error: err.message } };
    }
  }

  if (req.method === 'POST' || req.method === 'PUT') {
    try {
      return { ok: true, data: upsertProduct(ctx, body) };
    } catch (err) {
      return { status: 400, data: { error: err.message } };
    }
  }

  if (req.method === 'DELETE' && parts[3]) {
    return { ok: true, data: deleteProduct(ctx, decodeURIComponent(parts[3])) };
  }

  return { status: 405, data: { error: 'Method not allowed' } };
}
