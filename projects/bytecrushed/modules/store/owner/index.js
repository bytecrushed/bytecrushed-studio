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
  const lowStockThreshold = Number(settings.lowStockThreshold || 5);

  return `
    <div class="bc-owner-header" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:1rem;">
      <div>
        <h1>E-Commerce Store</h1>
        <p class="bc-muted">
          Manage products, inventory, discounts, and customer orders.
          ${stripeEnabled ? '<span class="bc-badge" style="margin-left:0.4rem;">Online Card Payments Active</span>' : ''}
        </p>
      </div>
      <button type="button" id="bc-new-prod-btn" class="bc-btn bc-btn-primary">+ New Product</button>
    </div>

    <div class="bc-panel">
      <h2 style="margin-top:0;">Store Settings</h2>
      <form id="bc-store-settings-form" class="bc-form">
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.75rem;">
          <label class="bc-label"><span>Low stock threshold</span><input type="number" min="0" id="bc-low-stock" class="bc-input" value="${lowStockThreshold}" /></label>
          <label class="bc-label"><span>Order notification email</span><input type="email" id="bc-order-email" class="bc-input" value="${ctx.escapeHtml(settings.orderEmail || '')}" placeholder="orders@example.com" /></label>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:0.75rem;">
          <label class="bc-label"><span>Tax rate (%)</span><input type="number" step="0.01" min="0" id="bc-tax-rate" class="bc-input" value="${Number(settings.taxRate || 0)}" /></label>
          <label class="bc-label"><span>Flat shipping</span><input type="number" step="0.01" min="0" id="bc-shipping-flat" class="bc-input" value="${Number(settings.shippingFlat || 0)}" /></label>
          <label class="bc-label"><span>Free shipping over</span><input type="number" step="0.01" min="0" id="bc-free-shipping" class="bc-input" value="${Number(settings.freeShippingThreshold || 0)}" /></label>
        </div>
        <div class="bc-form-actions">
          <button type="submit" class="bc-btn bc-btn-outline">Save Settings</button>
          <span id="bc-store-settings-status" class="bc-status-msg"></span>
        </div>
      </form>
    </div>

    <div class="bc-panel">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:0.75rem; flex-wrap:wrap; margin-bottom:0.75rem;">
        <h2 style="margin:0;">Products (${products.length})</h2>
        <input id="bc-prod-search" class="bc-input" placeholder="Search products..." style="max-width:260px;" />
      </div>
      <table class="bc-table">
        <thead><tr><th>Product</th><th>SKU</th><th>Price</th><th>Stock</th><th>Actions</th></tr></thead>
        <tbody id="bc-prod-tbody"></tbody>
      </table>
    </div>

    <div class="bc-panel" id="bc-prod-editor" style="display:none;">
      <h2 style="margin-top:0;">Product Editor</h2>
      <form id="bc-prod-form" class="bc-form">
        <input type="hidden" name="id" />
        <div style="display:grid; grid-template-columns:2fr 1fr 1fr 1fr; gap:0.75rem;">
          <label class="bc-label"><span>Name</span><input type="text" name="name" class="bc-input" required /></label>
          <label class="bc-label"><span>SKU</span><input type="text" name="sku" class="bc-input" placeholder="Optional" /></label>
          <label class="bc-label"><span>Price (${ctx.escapeHtml(curSymbol)})</span><input type="number" step="0.01" name="price" class="bc-input" required /></label>
          <label class="bc-label"><span>Stock</span><input type="number" name="stock" class="bc-input" required /></label>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.75rem;">
          <label class="bc-label"><span>Category</span><input type="text" name="category" class="bc-input" /></label>
          <label class="bc-label"><span>Description</span><input type="text" name="description" class="bc-input" /></label>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr auto; gap:0.75rem; align-items:end;">
          <label class="bc-label"><span>Download URL (digital products)</span><input type="text" id="bc-prod-download" class="bc-input" placeholder="https://... or /uploads/..." /></label>
          <label style="display:flex; align-items:center; gap:0.5rem; padding-bottom:0.55rem;"><input type="checkbox" id="bc-prod-digital" /> Digital product (no shipping / unlimited stock)</label>
        </div>
        <div style="border:1px solid hsl(var(--border)); border-radius:var(--radius); padding:0.85rem;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
            <strong style="font-size:0.875rem;">Variants</strong>
            <button type="button" id="bc-add-variant" class="bc-btn bc-btn-outline" style="padding:0.3rem 0.6rem; font-size:0.75rem;">+ Add Variant</button>
          </div>
          <div id="bc-variants-list" style="display:flex; flex-direction:column; gap:0.5rem;"></div>
        </div>
        <div style="border:1px solid hsl(var(--border)); border-radius:var(--radius); padding:0.85rem;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
            <strong style="font-size:0.875rem;">Product Image</strong>
            <div class="bc-row-actions">
              <label class="bc-btn bc-btn-outline" style="cursor:pointer; padding:0.3rem 0.6rem; font-size:0.75rem;">Upload to Media<input type="file" id="bc-pimg-upload" accept="image/*" style="display:none;" /></label>
              <button type="button" id="bc-pimg-clear" class="bc-btn bc-btn-ghost" style="padding:0.3rem 0.6rem; font-size:0.75rem;">Remove</button>
            </div>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.5rem;">
            <input type="text" id="bc-pimg-url" class="bc-input" placeholder="Media library URL or external image URL" />
            <input type="text" id="bc-pimg-alt" class="bc-input" placeholder="Alt text" />
          </div>
        </div>
        <div class="bc-form-actions">
          <button type="submit" class="bc-btn bc-btn-primary">Save Product</button>
          <button type="button" id="bc-cancel-prod" class="bc-btn bc-btn-outline">Cancel</button>
          <span id="bc-prod-status" class="bc-status-msg"></span>
        </div>
      </form>
    </div>

    <div class="bc-panel">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:0.75rem; flex-wrap:wrap; margin-bottom:0.75rem;">
        <h2 style="margin:0;">Discounts (${discounts.length})</h2>
        <button type="button" id="bc-new-discount-btn" class="bc-btn bc-btn-outline">+ New Discount</button>
      </div>
      <table class="bc-table">
        <thead><tr><th>Code</th><th>Type</th><th>Value</th><th>Min. Subtotal</th><th>Expires</th><th>Used</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody id="bc-discount-tbody"></tbody>
      </table>
    </div>

    <div class="bc-panel" id="bc-discount-editor" style="display:none;">
      <h2 style="margin-top:0;">Discount Editor</h2>
      <form id="bc-discount-form" class="bc-form">
        <input type="hidden" name="id" />
        <div style="display:grid; grid-template-columns:1fr 1fr 1fr 1fr; gap:0.75rem;">
          <label class="bc-label"><span>Code</span><input type="text" name="code" class="bc-input" required placeholder="SAVE10" /></label>
          <label class="bc-label"><span>Type</span>
            <select name="type" class="bc-select">
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Fixed amount</option>
            </select>
          </label>
          <label class="bc-label"><span>Value</span><input type="number" step="0.01" name="value" class="bc-input" required /></label>
          <label class="bc-label"><span>Minimum subtotal</span><input type="number" step="0.01" name="minSubtotal" class="bc-input" /></label>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:0.75rem;">
          <label class="bc-label"><span>Expires</span><input type="date" name="expiresAt" class="bc-input" /></label>
          <label class="bc-label"><span>Usage limit (0 = unlimited)</span><input type="number" min="0" name="usageLimit" class="bc-input" /></label>
          <label style="display:flex; align-items:center; gap:0.5rem; padding-top:2rem;"><input type="checkbox" name="active" checked /> Active</label>
        </div>
        <div class="bc-form-actions">
          <button type="submit" class="bc-btn bc-btn-primary">Save Discount</button>
          <button type="button" id="bc-cancel-discount" class="bc-btn bc-btn-outline">Cancel</button>
          <span id="bc-discount-status" class="bc-status-msg"></span>
        </div>
      </form>
    </div>

    <div class="bc-panel">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:0.75rem; flex-wrap:wrap; margin-bottom:0.75rem;">
        <h2 style="margin:0;">Customer Reviews (${reviews.length})</h2>
        <select id="bc-review-filter" class="bc-select" style="max-width:170px;">
          <option value="pending">Pending approval</option>
          <option value="approved">Approved</option>
          <option value="">All reviews</option>
        </select>
      </div>
      <div id="bc-reviews-list"></div>
    </div>

    <div class="bc-panel">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:0.75rem; flex-wrap:wrap; margin-bottom:0.75rem;">
        <h2 style="margin:0;">Orders (${orders.length})</h2>
        <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
          <input id="bc-order-search" class="bc-input" placeholder="Search orders..." style="max-width:220px;" />
          <select id="bc-order-filter" class="bc-select" style="max-width:170px;">
            <option value="">All statuses</option>
            <option value="pending">Pending</option>
            <option value="awaiting_payment">Awaiting Payment</option>
            <option value="paid">Paid</option>
            <option value="shipped">Shipped</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
            <option value="refunded">Refunded</option>
          </select>
          <button type="button" id="bc-export-orders" class="bc-btn bc-btn-outline">Export CSV</button>
        </div>
      </div>
      <div id="bc-orders-list"></div>
    </div>

    <script>
      (function() {
        function esc(value) {
          return String(value == null ? '' : value).replace(/[&<>"']/g, function(c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
          });
        }
        let products = ${JSON.stringify(products)};
        let orders = ${JSON.stringify(orders)};
        let discounts = ${JSON.stringify(discounts)};
        let reviews = ${JSON.stringify(reviews)};
        const settings = ${JSON.stringify(settings)};
        const curSymbol = ${JSON.stringify(curSymbol)};
        const lowStockThreshold = Number(settings.lowStockThreshold || 5);
        const tbody = document.getElementById('bc-prod-tbody');
        const editor = document.getElementById('bc-prod-editor');
        const form = document.getElementById('bc-prod-form');
        const imgUrl = document.getElementById('bc-pimg-url');
        const imgAlt = document.getElementById('bc-pimg-alt');
        const downloadInput = document.getElementById('bc-prod-download');
        const digitalCheckbox = document.getElementById('bc-prod-digital');
        const variantsList = document.getElementById('bc-variants-list');
        let variants = [];
        const prodSearch = document.getElementById('bc-prod-search');
        const discountTbody = document.getElementById('bc-discount-tbody');
        const discountEditor = document.getElementById('bc-discount-editor');
        const discountForm = document.getElementById('bc-discount-form');
        const orderSearch = document.getElementById('bc-order-search');
        const orderFilter = document.getElementById('bc-order-filter');

        function money(value) { return curSymbol + Number(value || 0).toFixed(2); }

        function renderProducts() {
          const q = String(prodSearch.value || '').trim().toLowerCase();
          const filtered = products.filter(function(p) {
            if (!q) return true;
            return [p.name, p.sku, p.category, p.description].join(' ').toLowerCase().includes(q);
          });
          if (!filtered.length) {
            tbody.innerHTML = '<tr><td colspan="5" class="bc-muted">No products match.</td></tr>';
            return;
          }
          tbody.innerHTML = filtered.map(function(p) {
            const variantStock = (p.variants || []).reduce(function(sum, variant) { return sum + Number(variant.stock || 0); }, 0);
            const stock = (p.variants || []).length ? variantStock : Number(p.stock || 0);
            const stockLabel = p.digital
              ? '<span class="bc-badge">Digital</span>'
              : stock <= 0
                ? '<span class="bc-badge" style="background:hsl(var(--destructive) / 0.15); color:hsl(var(--destructive));">Out of stock</span>'
                : stock <= lowStockThreshold
                  ? '<span class="bc-badge">' + stock + ' low</span>'
                  : String(stock);
            return '<tr>' +
              '<td><strong>' + esc(p.name) + '</strong></td>' +
              '<td>' + esc(p.sku || '—') + '</td>' +
              '<td>' + money(p.price) + '</td>' +
              '<td>' + stockLabel + '</td>' +
              '<td class="bc-row-actions">' +
                '<a href="/shop/' + encodeURIComponent(p.slug || p.id) + '" target="_blank" class="bc-btn bc-btn-ghost">View ↗</a>' +
                '<button type="button" class="bc-btn bc-btn-outline" data-edit="' + esc(p.id) + '">Edit</button>' +
                '<button type="button" class="bc-btn bc-btn-danger" data-del="' + esc(p.id) + '">Delete</button>' +
              '</td>' +
            '</tr>';
          }).join('');
        }

        function renderDiscounts() {
          if (!discounts.length) {
            discountTbody.innerHTML = '<tr><td colspan="8" class="bc-muted">No discount codes yet.</td></tr>';
            return;
          }
          discountTbody.innerHTML = discounts.map(function(d) {
            const valueLabel = d.type === 'percentage' ? d.value + '%' : money(d.value);
            return '<tr>' +
              '<td><strong>' + esc(d.code) + '</strong></td>' +
              '<td>' + (d.type === 'percentage' ? 'Percentage' : 'Fixed') + '</td>' +
              '<td>' + esc(valueLabel) + '</td>' +
              '<td>' + (d.minSubtotal ? money(d.minSubtotal) : '—') + '</td>' +
              '<td>' + (d.expiresAt ? esc(String(d.expiresAt).slice(0, 10)) : '—') + '</td>' +
              '<td>' + Number(d.usedCount || 0) + (d.usageLimit ? ' / ' + d.usageLimit : '') + '</td>' +
              '<td><span class="bc-badge">' + (d.active ? 'Active' : 'Inactive') + '</span></td>' +
              '<td class="bc-row-actions">' +
                '<button type="button" class="bc-btn bc-btn-outline" data-dedit="' + esc(d.id) + '">Edit</button>' +
                '<button type="button" class="bc-btn bc-btn-danger" data-ddel="' + esc(d.id) + '">Delete</button>' +
              '</td>' +
            '</tr>';
          }).join('');
        }

        function renderReviews() {
          const el = document.getElementById('bc-reviews-list');
          const filter = document.getElementById('bc-review-filter').value;
          const filtered = reviews.filter(function(review) {
            if (filter === 'pending') return !review.approved;
            if (filter === 'approved') return review.approved;
            return true;
          });
          if (!filtered.length) { el.innerHTML = '<p class="bc-muted">No reviews in this view.</p>'; return; }
          el.innerHTML = filtered.map(function(review) {
            const product = products.find(function(p) { return p.id === review.productId; });
            return '<div style="border:1px solid hsl(var(--border)); border-radius:var(--radius); padding:1rem; margin-bottom:0.75rem;">' +
              '<div style="display:flex; justify-content:space-between; align-items:flex-start; gap:0.75rem; flex-wrap:wrap;">' +
                '<div>' +
                  '<div><strong>' + esc(review.name) + '</strong> <span class="bc-badge">' + '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating) + '</span> <span class="bc-badge">' + (review.approved ? 'Approved' : 'Pending') + '</span></div>' +
                  '<div class="bc-muted" style="font-size:0.82rem;">' + esc(product ? product.name : 'Product') + ' • ' + new Date(review.createdAt).toLocaleDateString() + '</div>' +
                  '<p class="bc-muted" style="margin:0.5rem 0 0;">' + esc(review.comment) + '</p>' +
                '</div>' +
                '<div class="bc-row-actions">' +
                  '<button type="button" class="bc-btn ' + (review.approved ? 'bc-btn-outline' : 'bc-btn-primary') + '" data-approve="' + esc(review.id) + '" data-approved="' + (review.approved ? '0' : '1') + '">' + (review.approved ? 'Unapprove' : 'Approve') + '</button>' +
                  '<button type="button" class="bc-btn bc-btn-danger" data-rdel="' + esc(review.id) + '">Delete</button>' +
                '</div>' +
              '</div>' +
            '</div>';
          }).join('');
        }

        function statusLabel(order) {
          if (order.status === 'awaiting_payment') return 'Awaiting Payment';
          if (order.status === 'paid' && order.paymentProvider === 'stripe') return 'Paid (Card)';
          return order.status ? order.status.charAt(0).toUpperCase() + order.status.slice(1) : 'Pending';
        }

        function renderOrders() {
          const el = document.getElementById('bc-orders-list');
          const q = String(orderSearch.value || '').trim().toLowerCase();
          const status = orderFilter.value;
          const filtered = orders.filter(function(order) {
            if (status && order.status !== status) return false;
            if (!q) return true;
            return [order.id, order.customerName, order.customerEmail, order.customerPhone].join(' ').toLowerCase().includes(q);
          });
          if (!filtered.length) { el.innerHTML = '<p class="bc-muted">No orders match.</p>'; return; }
          const statuses = ['pending', 'awaiting_payment', 'paid', 'shipped', 'completed', 'cancelled', 'refunded'];
          el.innerHTML = filtered.map(function(o) {
            const options = statuses.map(function(s) {
              return '<option value="' + s + '"' + (o.status === s ? ' selected' : '') + '>' + s.replace('_', ' ') + '</option>';
            }).join('');
            return '<div style="border:1px solid hsl(var(--border)); border-radius:var(--radius); padding:1rem; margin-bottom:0.75rem;">' +
              '<div style="display:flex; justify-content:space-between; align-items:flex-start; gap:0.75rem; flex-wrap:wrap;">' +
                '<div>' +
                  '<div><strong>' + esc(o.customerName) + '</strong> &lt;' + esc(o.customerEmail) + '&gt;' + (o.customerPhone ? ' • ' + esc(o.customerPhone) : '') + ' <span class="bc-badge">' + esc(statusLabel(o)) + '</span></div>' +
                  '<div class="bc-muted" style="font-size:0.85rem;">' + esc(o.id) + ' • ' + money(o.total) + ' • ' + (o.items || []).map(function(i) { return esc(i.name) + ' ×' + i.qty; }).join(', ') + '</div>' +
                  (o.shippingAddress && o.shippingAddress.line1 ? '<div class="bc-muted" style="font-size:0.8rem; margin-top:0.2rem;">Ship to: ' + esc([o.shippingAddress.line1, o.shippingAddress.city, o.shippingAddress.postalCode, o.shippingAddress.country].filter(Boolean).join(', ')) + '</div>' : '') +
                  (o.discountAmount ? '<div class="bc-muted" style="font-size:0.8rem;">Discount ' + esc(o.discountCode || '') + ': −' + money(o.discountAmount) + '</div>' : '') +
                  (o.shipping ? '<div class="bc-muted" style="font-size:0.8rem;">Shipping: ' + money(o.shipping) + '</div>' : '') +
                  (o.tax ? '<div class="bc-muted" style="font-size:0.8rem;">Tax: ' + money(o.tax) + '</div>' : '') +
                '</div>' +
                '<div class="bc-row-actions">' +
                  '<select class="bc-select" style="max-width:160px;" data-ostatus="' + esc(o.id) + '">' + options + '</select>' +
                  (o.paymentProvider === 'stripe' && o.stripePaymentIntentId && o.status !== 'refunded' ? '<button type="button" class="bc-btn bc-btn-danger" data-refund="' + esc(o.id) + '">Refund</button>' : '') +
                  '<button type="button" class="bc-btn bc-btn-outline" data-resend="' + esc(o.id) + '">Resend Email</button>' +
                '</div>' +
              '</div>' +
            '</div>';
          }).join('');
        }

        function renderVariants() {
          if (!variants.length) {
            variantsList.innerHTML = '<p class="bc-muted" style="font-size:0.8rem; margin:0;">No variants. The base price and stock are used.</p>';
            return;
          }
          variantsList.innerHTML = variants.map(function(variant, idx) {
            return '<div style="display:grid; grid-template-columns:1.5fr 1fr 100px 100px auto; gap:0.4rem; align-items:end;">' +
              '<label class="bc-label"><span>Label</span><input class="bc-input" data-vfield="label" data-vidx="' + idx + '" value="' + esc(variant.label || '') + '" /></label>' +
              '<label class="bc-label"><span>SKU</span><input class="bc-input" data-vfield="sku" data-vidx="' + idx + '" value="' + esc(variant.sku || '') + '" /></label>' +
              '<label class="bc-label"><span>Price</span><input type="number" step="0.01" class="bc-input" data-vfield="price" data-vidx="' + idx + '" value="' + Number(variant.price || 0) + '" /></label>' +
              '<label class="bc-label"><span>Stock</span><input type="number" class="bc-input" data-vfield="stock" data-vidx="' + idx + '" value="' + Number(variant.stock || 0) + '" /></label>' +
              '<button type="button" class="bc-btn bc-btn-danger" data-vdel="' + idx + '">×</button>' +
            '</div>';
          }).join('');
        }

        function openProductEditor(product) {
          editor.style.display = 'block';
          form.id.value = product ? product.id : '';
          form.name.value = product ? product.name : '';
          form.sku.value = product && product.sku ? product.sku : '';
          form.price.value = product ? product.price : '';
          form.stock.value = product ? product.stock : 0;
          form.category.value = product ? (product.category || '') : '';
          form.description.value = product ? (product.description || '') : '';
          downloadInput.value = product ? (product.downloadUrl || '') : '';
          digitalCheckbox.checked = product ? Boolean(product.digital) : false;
          variants = product && Array.isArray(product.variants) ? product.variants.map(function(variant) { return { ...variant }; }) : [];
          renderVariants();
          imgUrl.value = product && product.productImage ? (product.productImage.url || '') : '';
          imgAlt.value = product && product.productImage ? (product.productImage.alt || '') : '';
          editor.scrollIntoView({ behavior: 'smooth' });
        }

        function openDiscountEditor(discount) {
          discountEditor.style.display = 'block';
          discountForm.id.value = discount ? discount.id : '';
          discountForm.code.value = discount ? discount.code : '';
          discountForm.type.value = discount ? discount.type : 'percentage';
          discountForm.value.value = discount ? discount.value : '';
          discountForm.minSubtotal.value = discount ? (discount.minSubtotal || '') : '';
          discountForm.expiresAt.value = discount && discount.expiresAt ? String(discount.expiresAt).slice(0, 10) : '';
          discountForm.usageLimit.value = discount ? (discount.usageLimit || 0) : 0;
          discountForm.active.checked = discount ? discount.active !== false : true;
          discountEditor.scrollIntoView({ behavior: 'smooth' });
        }

        document.getElementById('bc-pimg-upload').addEventListener('change', async function(e) {
          const file = e.target.files && e.target.files[0];
          if (!file) return;
          try {
            const item = await window.bcMediaUpload(file, form.name.value || 'product-image');
            imgUrl.value = item.url;
            if (!imgAlt.value) imgAlt.value = item.alt || '';
          } catch (err) {
            window.alert(err.message || 'Upload failed');
          }
          e.target.value = '';
        });
        document.getElementById('bc-pimg-clear').addEventListener('click', function() { imgUrl.value = ''; imgAlt.value = ''; });

        document.getElementById('bc-new-prod-btn').addEventListener('click', function() { openProductEditor(null); });
        document.getElementById('bc-add-variant').addEventListener('click', function() {
          variants.push({ id: 'var-' + Date.now(), label: 'New variant', sku: '', price: Number(form.price.value || 0), stock: Number(form.stock.value || 0) });
          renderVariants();
        });
        variantsList.addEventListener('input', function(e) {
          const idx = Number(e.target.getAttribute('data-vidx'));
          const field = e.target.getAttribute('data-vfield');
          if (Number.isNaN(idx) || !field || !variants[idx]) return;
          variants[idx][field] = field === 'price' || field === 'stock' ? Number(e.target.value) : e.target.value;
        });
        variantsList.addEventListener('click', function(e) {
          const idx = Number(e.target.getAttribute('data-vdel'));
          if (!Number.isNaN(idx)) {
            variants.splice(idx, 1);
            renderVariants();
          }
        });
        document.getElementById('bc-cancel-prod').addEventListener('click', function() { editor.style.display = 'none'; });
        document.getElementById('bc-new-discount-btn').addEventListener('click', function() { openDiscountEditor(null); });
        document.getElementById('bc-cancel-discount').addEventListener('click', function() { discountEditor.style.display = 'none'; });
        prodSearch.addEventListener('input', renderProducts);
        orderSearch.addEventListener('input', renderOrders);
        orderFilter.addEventListener('change', renderOrders);

        tbody.addEventListener('click', async function(e) {
          const editId = e.target.getAttribute('data-edit');
          if (editId) {
            openProductEditor(products.find(function(p) { return p.id === editId; }));
            return;
          }
          const delId = e.target.getAttribute('data-del');
          if (delId) {
            if (!window.confirm('Delete this product?')) return;
            await window.bcOwnerFetch('/api/owner/store/' + encodeURIComponent(delId), 'DELETE');
            products = products.filter(function(p) { return p.id !== delId; });
            renderProducts();
          }
        });

        discountTbody.addEventListener('click', async function(e) {
          const editId = e.target.getAttribute('data-dedit');
          if (editId) { openDiscountEditor(discounts.find(function(d) { return d.id === editId; })); return; }
          const delId = e.target.getAttribute('data-ddel');
          if (delId) {
            if (!window.confirm('Delete this discount?')) return;
            await window.bcOwnerFetch('/api/owner/store/discount/' + encodeURIComponent(delId), 'DELETE');
            discounts = discounts.filter(function(d) { return d.id !== delId; });
            renderDiscounts();
          }
        });

        document.getElementById('bc-orders-list').addEventListener('change', async function(e) {
          const orderId = e.target.getAttribute('data-ostatus');
          if (!orderId) return;
          try {
            const res = await window.bcOwnerFetch('/api/owner/store/order-status', 'POST', { orderId, status: e.target.value });
            const saved = res.data || res;
            const idx = orders.findIndex(function(o) { return o.id === orderId; });
            if (idx >= 0) orders[idx] = saved;
            renderOrders();
          } catch (err) { window.alert(err.message); }
        });

        document.getElementById('bc-orders-list').addEventListener('click', async function(e) {
          const refundId = e.target.getAttribute('data-refund');
          if (refundId) {
            if (!window.confirm('Issue a full refund for this card payment?')) return;
            try {
              const res = await window.bcOwnerFetch('/api/owner/store/refund', 'POST', { orderId: refundId });
              const saved = res.data || res;
              const idx = orders.findIndex(function(o) { return o.id === refundId; });
              if (idx >= 0) orders[idx] = saved;
              renderOrders();
            } catch (err) { window.alert(err.message); }
            return;
          }
          const resendId = e.target.getAttribute('data-resend');
          if (resendId) {
            try {
              const res = await window.bcOwnerFetch('/api/owner/store/resend-confirmation', 'POST', { orderId: resendId });
              window.alert(res.sent ? 'Confirmation email sent.' : 'Email could not be sent. Check Resend settings.');
            } catch (err) { window.alert(err.message); }
          }
        });

        document.getElementById('bc-store-settings-form').addEventListener('submit', async function(e) {
          e.preventDefault();
          try {
            await window.bcOwnerFetch('/api/owner/store/settings', 'POST', {
              lowStockThreshold: Number(document.getElementById('bc-low-stock').value) || 0,
              orderEmail: document.getElementById('bc-order-email').value,
              taxRate: Number(document.getElementById('bc-tax-rate').value) || 0,
              shippingFlat: Number(document.getElementById('bc-shipping-flat').value) || 0,
              freeShippingThreshold: Number(document.getElementById('bc-free-shipping').value) || 0
            });
            document.getElementById('bc-store-settings-status').textContent = 'Saved!';
          } catch (err) {
            document.getElementById('bc-store-settings-status').textContent = err.message || 'Save failed';
          }
        });

        form.addEventListener('submit', async function(e) {
          e.preventDefault();
          try {
            const res = await window.bcOwnerFetch('/api/owner/store', 'POST', {
              id: form.id.value || undefined,
              name: form.name.value,
              sku: form.sku.value,
              price: Number(form.price.value),
              stock: Number(form.stock.value),
              category: form.category.value,
              description: form.description.value,
              digital: digitalCheckbox.checked,
              downloadUrl: downloadInput.value,
              variants: variants,
              productImage: { url: imgUrl.value, alt: imgAlt.value }
            });
            const saved = res.data || res;
            const idx = products.findIndex(function(p) { return p.id === saved.id; });
            if (idx >= 0) products[idx] = saved;
            else products.push(saved);
            renderProducts();
            document.getElementById('bc-prod-status').textContent = 'Product saved!';
          } catch (err) {
            document.getElementById('bc-prod-status').textContent = err.message || 'Save failed';
          }
        });

        discountForm.addEventListener('submit', async function(e) {
          e.preventDefault();
          try {
            const res = await window.bcOwnerFetch('/api/owner/store/discount', 'POST', {
              id: discountForm.id.value || undefined,
              code: discountForm.code.value,
              type: discountForm.type.value,
              value: Number(discountForm.value.value),
              minSubtotal: Number(discountForm.minSubtotal.value || 0),
              expiresAt: discountForm.expiresAt.value,
              usageLimit: Number(discountForm.usageLimit.value || 0),
              active: discountForm.active.checked
            });
            const saved = res.data || res;
            const idx = discounts.findIndex(function(d) { return d.id === saved.id; });
            if (idx >= 0) discounts[idx] = saved;
            else discounts.push(saved);
            renderDiscounts();
            document.getElementById('bc-discount-status').textContent = 'Discount saved!';
          } catch (err) {
            document.getElementById('bc-discount-status').textContent = err.message || 'Save failed';
          }
        });

        document.getElementById('bc-export-orders').addEventListener('click', function() {
          const rows = [['Order', 'Date', 'Customer', 'Email', 'Phone', 'Status', 'Subtotal', 'Discount Code', 'Discount', 'Shipping', 'Tax', 'Total', 'Items']];
          orders.forEach(function(o) {
            rows.push([
              o.id, o.createdAt, o.customerName, o.customerEmail, o.customerPhone, o.status,
              o.subtotal != null ? o.subtotal : o.total, o.discountCode || '', o.discountAmount || 0,
              o.shipping || 0, o.tax || 0, o.total,
              (o.items || []).map(function(i) { return i.name + (i.variantLabel ? ' — ' + i.variantLabel : '') + ' x' + i.qty; }).join('; ')
            ]);
          });
          const csv = rows.map(function(row) {
            return row.map(function(value) {
              return '"' + String(value == null ? '' : value).replace(/"/g, '""') + '"';
            }).join(',');
          }).join('\n');
          const blob = new Blob([csv], { type: 'text/csv' });
          const link = document.createElement('a');
          link.href = URL.createObjectURL(blob);
          link.download = 'orders.csv';
          link.click();
        });

        document.getElementById('bc-review-filter').addEventListener('change', renderReviews);
        document.getElementById('bc-reviews-list').addEventListener('click', async function(e) {
          const approveId = e.target.getAttribute('data-approve');
          if (approveId) {
            try {
              const res = await window.bcOwnerFetch('/api/owner/store/review', 'POST', { id: approveId, approved: e.target.getAttribute('data-approved') === '1' });
              const saved = res.data || res;
              const idx = reviews.findIndex(function(review) { return review.id === approveId; });
              if (idx >= 0) reviews[idx] = saved;
              renderReviews();
            } catch (err) { window.alert(err.message); }
            return;
          }
          const deleteId = e.target.getAttribute('data-rdel');
          if (deleteId) {
            if (!window.confirm('Delete this review?')) return;
            await window.bcOwnerFetch('/api/owner/store/review/' + encodeURIComponent(deleteId), 'DELETE');
            reviews = reviews.filter(function(review) { return review.id !== deleteId; });
            renderReviews();
          }
        });

        renderProducts();
        renderDiscounts();
        renderOrders();
        renderReviews();
      })();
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
