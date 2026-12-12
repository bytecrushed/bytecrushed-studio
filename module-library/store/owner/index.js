import { deleteProduct, getStoreData, updateOrderStatus, upsertProduct } from '../shared/service.js';

export function renderOwnerPage({ ctx }) {
  const { products = [], orders = [] } = getStoreData(ctx);

  return `
    <div class="bc-owner-header" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:1rem;">
      <div>
        <h1>E-Commerce Store</h1>
        <p class="bc-muted">Manage product inventory, pricing, image slots, and customer orders.</p>
      </div>
      <button type="button" id="bc-new-prod-btn" class="bc-btn bc-btn-primary">+ New Product</button>
    </div>

    <div class="bc-panel">
      <h2 style="margin-top:0;">Products (${products.length})</h2>
      <table class="bc-table">
        <thead><tr><th>Product</th><th>Price</th><th>Stock</th><th>Actions</th></tr></thead>
        <tbody id="bc-prod-tbody"></tbody>
      </table>
    </div>

    <div class="bc-panel" id="bc-prod-editor" style="display:none;">
      <h2 style="margin-top:0;">Product Editor</h2>
      <form id="bc-prod-form" class="bc-form">
        <input type="hidden" name="id" />
        <div style="display:grid; grid-template-columns:2fr 1fr 1fr 1fr; gap:0.75rem;">
          <label class="bc-label"><span>Name</span><input type="text" name="name" class="bc-input" required /></label>
          <label class="bc-label"><span>Price ($)</span><input type="number" step="0.01" name="price" class="bc-input" required /></label>
          <label class="bc-label"><span>Stock</span><input type="number" name="stock" class="bc-input" required /></label>
          <label class="bc-label"><span>Category</span><input type="text" name="category" class="bc-input" /></label>
        </div>
        <label class="bc-label"><span>Description</span><textarea name="description" rows="2" class="bc-textarea"></textarea></label>
        <div style="border:1px solid hsl(var(--border)); border-radius:var(--radius); padding:0.85rem;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
            <strong style="font-size:0.875rem;">Product Image Slot</strong>
            <div class="bc-row-actions">
              <label class="bc-btn bc-btn-outline" style="cursor:pointer; padding:0.3rem 0.6rem; font-size:0.75rem;">Upload<input type="file" id="bc-pimg-upload" accept="image/*" style="display:none;" /></label>
              <button type="button" id="bc-pimg-clear" class="bc-btn bc-btn-ghost" style="padding:0.3rem 0.6rem; font-size:0.75rem;">Remove</button>
            </div>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.5rem;">
            <input type="text" id="bc-pimg-url" class="bc-input" placeholder="Image URL or upload" />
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
      <h2 style="margin-top:0;">Orders (${orders.length})</h2>
      <div id="bc-orders-list"></div>
    </div>

    <script>
      (function() {
        let products = ${JSON.stringify(products)};
        let orders = ${JSON.stringify(orders)};
        const tbody = document.getElementById('bc-prod-tbody');
        const editor = document.getElementById('bc-prod-editor');
        const form = document.getElementById('bc-prod-form');
        const imgUrl = document.getElementById('bc-pimg-url');
        const imgAlt = document.getElementById('bc-pimg-alt');

        document.getElementById('bc-pimg-upload').addEventListener('change', (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          const r = new FileReader();
          r.onload = () => { imgUrl.value = r.result; };
          r.readAsDataURL(f);
        });
        document.getElementById('bc-pimg-clear').addEventListener('click', () => { imgUrl.value = ''; imgAlt.value = ''; });

        function renderProducts() {
          tbody.innerHTML = products.map((p) => \`
            <tr>
              <td><strong>\${p.name}</strong></td>
              <td>$\${Number(p.price).toFixed(2)}</td>
              <td>\${p.stock}</td>
              <td class="bc-row-actions">
                <button type="button" class="bc-btn bc-btn-outline" data-edit="\${p.id}">Edit</button>
                <button type="button" class="bc-btn bc-btn-danger" data-del="\${p.id}">Delete</button>
              </td>
            </tr>
          \`).join('');
        }

        function renderOrders() {
          const el = document.getElementById('bc-orders-list');
          if (!orders.length) { el.innerHTML = '<p class="bc-muted">No orders yet.</p>'; return; }
          el.innerHTML = orders.map((o) => \`
            <div style="border:1px solid hsl(var(--border)); border-radius:var(--radius); padding:1rem; margin-bottom:0.75rem; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem;">
              <div>
                <div><strong>\${o.customerName}</strong> &lt;\${o.customerEmail}&gt; <span class="bc-badge">\${o.status}</span></div>
                <div class="bc-muted" style="font-size:0.85rem;">Total: $\${Number(o.total).toFixed(2)} • \${o.items.map((i) => i.name + ' ×' + i.qty).join(', ')}</div>
              </div>
              <div class="bc-row-actions">
                <button type="button" class="bc-btn bc-btn-outline" data-ostatus="paid" data-oid="\${o.id}">Mark Paid</button>
                <button type="button" class="bc-btn bc-btn-primary" data-ostatus="shipped" data-oid="\${o.id}">Mark Shipped</button>
              </div>
            </div>
          \`).join('');
        }

        document.getElementById('bc-new-prod-btn').addEventListener('click', () => {
          editor.style.display = 'block';
          form.reset();
          form.id.value = '';
          imgUrl.value = '';
          imgAlt.value = '';
        });
        document.getElementById('bc-cancel-prod').addEventListener('click', () => { editor.style.display = 'none'; });

        tbody.addEventListener('click', async (e) => {
          if (e.target.dataset.edit) {
            const p = products.find((x) => x.id === e.target.dataset.edit);
            if (p) {
              editor.style.display = 'block';
              form.id.value = p.id;
              form.name.value = p.name;
              form.price.value = p.price;
              form.stock.value = p.stock;
              form.category.value = p.category || '';
              form.description.value = p.description || '';
              imgUrl.value = p.productImage?.url || '';
              imgAlt.value = p.productImage?.alt || '';
            }
          }
          if (e.target.dataset.del) {
            await window.bcOwnerFetch('/api/owner/store/' + encodeURIComponent(e.target.dataset.del), 'DELETE');
            products = products.filter((x) => x.id !== e.target.dataset.del);
            renderProducts();
          }
        });

        document.getElementById('bc-orders-list').addEventListener('click', async (e) => {
          const oid = e.target.dataset.oid;
          const ostatus = e.target.dataset.ostatus;
          if (oid && ostatus) {
            const res = await window.bcOwnerFetch('/api/owner/store/order-status', 'POST', { orderId: oid, status: ostatus });
            const idx = orders.findIndex((o) => o.id === oid);
            if (idx >= 0) orders[idx] = res.data;
            renderOrders();
          }
        });

        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const res = await window.bcOwnerFetch('/api/owner/store', 'POST', {
            id: form.id.value || undefined,
            name: form.name.value,
            price: Number(form.price.value),
            stock: Number(form.stock.value),
            category: form.category.value,
            description: form.description.value,
            productImage: { url: imgUrl.value, alt: imgAlt.value }
          });
          const idx = products.findIndex((x) => x.id === res.data.id);
          if (idx >= 0) products[idx] = res.data;
          else products.push(res.data);
          renderProducts();
          document.getElementById('bc-prod-status').textContent = 'Product saved!';
        });

        renderProducts();
        renderOrders();
      })();
    </script>
  `;
}

export function handleApi({ req, parts, body, ctx }) {
  if (req.method === 'GET') return getStoreData(ctx);
  if (req.method === 'POST' && parts[3] === 'order-status') {
    return { ok: true, data: updateOrderStatus(ctx, body.orderId, body.status) };
  }
  if (req.method === 'POST' || req.method === 'PUT') {
    return { ok: true, data: upsertProduct(ctx, body) };
  }
  if (req.method === 'DELETE' && parts[3]) {
    return { ok: true, data: deleteProduct(ctx, parts[3]) };
  }
  return { status: 405, data: { error: 'Method not allowed' } };
}
