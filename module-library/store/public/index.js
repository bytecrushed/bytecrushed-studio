import { createOrder, getStoreData } from '../shared/service.js';

export function matchRoute(pathname) {
  return pathname === '/shop' || pathname.startsWith('/shop/');
}

export function render({ ctx }) {
  const data = getStoreData(ctx);
  const esc = ctx.escapeHtml;
  const layout = ctx.getModuleLayout('store');
  const products = data.products || [];
  const imgDef = ctx.getModule('store')?.manifest?.imageSlots?.productImage || { aspectRatio: '4 / 3', label: 'Product Image' };

  const renderCard = (p) => `
    <article class="bc-card bc-card-interactive" style="padding:0; overflow:hidden; display:flex; flex-direction:column;">
      ${ctx.renderImageSlot(p.productImage, imgDef)}
      <div style="padding:1.5rem; display:flex; flex-direction:column; gap:0.5rem; flex:1;">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <span class="bc-badge">${esc(p.category)}</span>
          <span class="bc-muted" style="font-size:0.8rem;">${p.stock > 0 ? `${p.stock} in stock` : 'Out of stock'}</span>
        </div>
        <h2 style="margin:0.15rem 0; font-size:1.15rem;">${esc(p.name)}</h2>
        <p class="bc-muted" style="margin:0; font-size:0.9rem; flex:1;">${esc(p.description)}</p>
        <div style="display:flex; justify-content:space-between; align-items:center; margin-top:0.75rem;">
          <strong style="font-size:1.15rem;">$${Number(p.price).toFixed(2)}</strong>
          <button type="button" class="bc-btn bc-btn-primary" data-add-cart="${esc(p.id)}" ${p.stock <= 0 ? 'disabled' : ''}>
            ${p.stock > 0 ? 'Add to Basket' : 'Sold Out'}
          </button>
        </div>
      </div>
    </article>`;

  let catalogHtml = '';
  if (layout === 'catalogue-list') {
    catalogHtml = `
      <div style="display:flex; flex-direction:column; gap:1rem;">
        ${products
          .map(
            (p) => `
          <div class="bc-card" style="display:grid; grid-template-columns:160px 1fr auto; gap:1.5rem; align-items:center;">
            ${ctx.renderImageSlot(p.productImage, imgDef)}
            <div>
              <span class="bc-badge">${esc(p.category)}</span>
              <h2 style="margin:0.35rem 0; font-size:1.2rem;">${esc(p.name)}</h2>
              <p class="bc-muted" style="margin:0; font-size:0.92rem;">${esc(p.description)}</p>
            </div>
            <div style="text-align:right;">
              <div style="font-size:1.25rem; font-weight:700; margin-bottom:0.5rem;">$${Number(p.price).toFixed(2)}</div>
              <button type="button" class="bc-btn bc-btn-primary" data-add-cart="${esc(p.id)}" ${p.stock <= 0 ? 'disabled' : ''}>Add to Basket</button>
            </div>
          </div>`
          )
          .join('')}
      </div>`;
  } else if (layout === 'editorial-lookbook' && products.length > 0) {
    const [lead, ...rest] = products;
    catalogHtml = `
      <div class="bc-card bc-split" style="margin-bottom:2.5rem; gap:2.25rem;">
        ${ctx.renderImageSlot(lead.productImage, imgDef)}
        <div>
          <span class="bc-badge">Featured • ${esc(lead.category)}</span>
          <h2 class="bc-h2" style="margin-top:0.5rem;">${esc(lead.name)}</h2>
          <p class="bc-muted">${esc(lead.description)}</p>
          <div style="font-size:1.35rem; font-weight:700; margin:1rem 0;">$${Number(lead.price).toFixed(2)}</div>
          <button type="button" class="bc-btn bc-btn-primary" data-add-cart="${esc(lead.id)}" ${lead.stock <= 0 ? 'disabled' : ''}>Add to Basket</button>
        </div>
      </div>
      ${rest.length ? `<div class="bc-grid">${rest.map(renderCard).join('')}</div>` : ''}`;
  } else {
    catalogHtml = `<div class="bc-grid">${products.map(renderCard).join('')}</div>`;
  }

  return {
    title: data.storeTitle || 'Shop',
    html: `
      <section class="bc-section">
        <div class="bc-container">
          <div style="display:flex; justify-content:space-between; align-items:flex-end; flex-wrap:wrap; gap:1rem; margin-bottom:2.5rem;">
            <div style="max-width:640px;">
              ${data.storeEyebrow ? `<span class="bc-eyebrow">${esc(data.storeEyebrow)}</span>` : ''}
              <h1 class="bc-display">${esc(data.storeTitle || 'Shop')}</h1>
              ${data.storeDescription ? `<p class="bc-lead" style="margin-bottom:0;">${esc(data.storeDescription)}</p>` : ''}
            </div>
            <button type="button" id="bc-toggle-cart" class="bc-btn bc-btn-outline">Basket (<span id="bc-cart-count">0</span>)</button>
          </div>

          <div id="bc-cart-drawer" class="bc-card" style="display:none; margin-bottom:2.5rem;">
            <h2 class="bc-h2">Your Basket</h2>
            <div id="bc-cart-items" style="margin:1rem 0;"></div>
            <form id="bc-checkout-form" style="display:grid; grid-template-columns:1fr 1fr auto; gap:0.75rem; align-items:end; margin-top:1rem;">
              <label class="bc-label" style="margin:0;"><span>Full Name *</span><input type="text" name="customerName" class="bc-input" required /></label>
              <label class="bc-label" style="margin:0;"><span>Email *</span><input type="email" name="customerEmail" class="bc-input" required /></label>
              <button type="submit" class="bc-btn bc-btn-primary">Place Order</button>
            </form>
            <div id="bc-checkout-result" style="margin-top:0.75rem; font-size:0.9rem;"></div>
          </div>

          ${catalogHtml}
        </div>
      </section>

      <script>
        (function() {
          const products = ${JSON.stringify(products)};
          let cart = JSON.parse(localStorage.getItem('bc_cart') || '[]');
          const drawer = document.getElementById('bc-cart-drawer');
          const countEl = document.getElementById('bc-cart-count');
          const itemsEl = document.getElementById('bc-cart-items');

          function syncCart() {
            localStorage.setItem('bc_cart', JSON.stringify(cart));
            countEl.textContent = cart.reduce((sum, i) => sum + i.qty, 0);
            if (!cart.length) {
              itemsEl.innerHTML = '<p class="bc-muted">Your basket is empty.</p>';
              return;
            }
            let total = 0;
            itemsEl.innerHTML = cart.map((item, idx) => {
              const prod = products.find((p) => p.id === item.id);
              if (!prod) return '';
              total += prod.price * item.qty;
              return \`<div style="display:flex; justify-content:space-between; align-items:center; padding:0.4rem 0; border-bottom:1px solid hsl(var(--border));">
                <span>\${prod.name} × \${item.qty}</span>
                <span>$\${(prod.price * item.qty).toFixed(2)} <button type="button" class="bc-btn bc-btn-outline" style="padding:0.2rem 0.5rem;" data-rm="\${idx}">×</button></span>
              </div>\`;
            }).join('') + '<div style="font-weight:700; margin-top:0.75rem;">Total: $' + total.toFixed(2) + '</div>';
          }

          document.addEventListener('click', (e) => {
            const addId = e.target.dataset.addCart;
            if (addId) {
              const existing = cart.find((c) => c.id === addId);
              if (existing) existing.qty += 1;
              else cart.push({ id: addId, qty: 1 });
              drawer.style.display = 'block';
              syncCart();
            }
            if (e.target.dataset.rm !== undefined) {
              cart.splice(Number(e.target.dataset.rm), 1);
              syncCart();
            }
          });

          document.getElementById('bc-toggle-cart').addEventListener('click', () => {
            drawer.style.display = drawer.style.display === 'none' ? 'block' : 'none';
          });

          document.getElementById('bc-checkout-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const resEl = document.getElementById('bc-checkout-result');
            try {
              const res = await fetch('/api/public/store/checkout', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  customerName: fd.get('customerName'),
                  customerEmail: fd.get('customerEmail'),
                  items: cart
                })
              });
              const out = await res.json();
              if (!res.ok) throw new Error(out.error || 'Checkout failed');
              cart = [];
              syncCart();
              resEl.textContent = 'Order placed! Reference: ' + out.order.id;
              resEl.style.color = 'hsl(var(--primary))';
              e.target.reset();
            } catch (err) {
              resEl.textContent = err.message;
              resEl.style.color = 'hsl(var(--destructive))';
            }
          });

          syncCart();
        })();
      </script>
    `
  };
}

export function handleApi({ req, parts, body, ctx }) {
  if (req.method === 'POST' && parts[3] === 'checkout') {
    try {
      const order = createOrder(ctx, body);
      return { status: 201, data: { ok: true, order } };
    } catch (err) {
      return { status: 400, data: { error: err.message } };
    }
  }
  return { status: 404, data: { error: 'Not found' } };
}
