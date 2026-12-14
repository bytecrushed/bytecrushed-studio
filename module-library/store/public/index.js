import {
  addReview,
  attachStripeSessionToOrder,
  createOrder,
  findValidDiscount,
  getReviewStats,
  formatStorePrice,
  getStoreCurrencySymbol,
  getStoreData,
  listApprovedReviews,
  markOrderCancelledFromStripe,
  markOrderPaidFromStripe,
  markOrderRefundedFromStripe,
  sendOrderConfirmationEmail
} from '../shared/service.js';

export function matchRoute(pathname) {
  return pathname === '/shop' || pathname.startsWith('/shop/') || pathname === '/checkout';
}

export function renderHeaderAction() {
  return `<button type="button" class="bc-header-icon-btn" data-bc-open-cart aria-label="Open Basket">
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>
    <span class="bc-header-action-label">Basket</span>
    <span class="bc-count-pill" data-bc-cart-count>0</span>
  </button>`;
}

export function renderGlobalOverlay({ ctx }) {
  const data = getStoreData(ctx);
  const products = data.products || [];
  const stripeEnabled = Boolean(ctx?.stripe?.isConfigured?.());
  const curSymbol = getStoreCurrencySymbol(ctx);

  return `
    <div id="bc-cart-backdrop" class="bc-drawer-backdrop" data-bc-close-cart></div>
    <aside id="bc-cart-drawer" class="bc-drawer-panel" aria-label="Shopping Basket" aria-hidden="true">
      <div class="bc-drawer-head">
        <h2>Your Basket (<span data-bc-cart-count>0</span>)</h2>
        <button type="button" class="bc-drawer-close" data-bc-close-cart aria-label="Close Basket">×</button>
      </div>
      <div id="bc-cart-items" class="bc-drawer-body"></div>
      <div class="bc-drawer-footer">
        <div style="display:flex; justify-content:space-between; align-items:center; font-weight:700; font-size:1.05rem; margin-bottom:0.9rem;">
          <span>Total</span>
          <span id="bc-cart-total">${ctx.escapeHtml(curSymbol)}0.00</span>
        </div>
        <a href="/checkout" id="bc-go-checkout-btn" class="bc-btn bc-btn-primary" style="width:100%;" data-bc-close-cart>
          Proceed to Checkout →
        </a>
        ${stripeEnabled ? '<div class="bc-muted" style="font-size:0.74rem; text-align:center; margin-top:0.5rem;">Secure card checkout powered by Stripe</div>' : ''}
      </div>
    </aside>
    <div id="bc-checkout-toast" style="display:none; position:fixed; bottom:1.25rem; right:1.25rem; z-index:95; max-width:380px; background:hsl(var(--card)); color:hsl(var(--foreground)); border:1px solid hsl(var(--primary)); border-radius:var(--radius, 0.5rem); padding:1rem 1.2rem; box-shadow:var(--shadow-md);"></div>
    <script>
      (function() {
        if (window.__bcStoreDrawerInit) return;
        window.__bcStoreDrawerInit = true;

        const products = ${JSON.stringify(products)};
        const curSymbol = ${JSON.stringify(curSymbol)};
        function findVariant(prod, item) {
          return prod && item && item.variantId && Array.isArray(prod.variants)
            ? prod.variants.find((variant) => variant.id === item.variantId)
            : null;
        }
        function itemPrice(prod, item) {
          const variant = findVariant(prod, item);
          return Number(variant ? variant.price : (prod ? prod.price : 0));
        }
        function itemLabel(prod, item) {
          const variant = findVariant(prod, item);
          return String(prod ? prod.name : '') + (variant && variant.label ? ' — ' + variant.label : '');
        }
        let cart = [];
        try { cart = JSON.parse(localStorage.getItem('bc_cart') || '[]'); } catch (_) { cart = []; }

        const drawer = document.getElementById('bc-cart-drawer');
        const backdrop = document.getElementById('bc-cart-backdrop');
        const itemsEl = document.getElementById('bc-cart-items');
        const totalEl = document.getElementById('bc-cart-total');
        const goCheckoutBtn = document.getElementById('bc-go-checkout-btn');
        const toastEl = document.getElementById('bc-checkout-toast');

        function showToast(html, isError) {
          if (!toastEl) return;
          toastEl.style.borderColor = isError ? 'hsl(var(--destructive))' : 'hsl(var(--primary))';
          toastEl.innerHTML = '<div style="display:flex; justify-content:space-between; align-items:flex-start; gap:0.75rem;"><div>' + html + '</div><button type="button" style="background:none;border:0;cursor:pointer;font-size:1.1rem;color:inherit;line-height:1;" onclick="this.parentElement.parentElement.style.display=\\'none\\'">×</button></div>';
          toastEl.style.display = 'block';
        }

        function openDrawer() {
          if (window.bcAuthDrawer) window.bcAuthDrawer.close();
          drawer.classList.add('open');
          backdrop.classList.add('open');
          drawer.setAttribute('aria-hidden', 'false');
        }

        function closeDrawer() {
          drawer.classList.remove('open');
          backdrop.classList.remove('open');
          drawer.setAttribute('aria-hidden', 'true');
        }

        function syncCart() {
          try { localStorage.setItem('bc_cart', JSON.stringify(cart)); } catch (_) {}
          const count = cart.reduce((sum, i) => sum + i.qty, 0);
          document.querySelectorAll('[data-bc-cart-count]').forEach((el) => { el.textContent = String(count); });

          if (!cart.length) {
            itemsEl.innerHTML = '<div style="padding:2.5rem 0; text-align:center;"><p class="bc-muted" style="margin:0 0 1rem;">Your basket is empty.</p><a href="/shop" class="bc-btn bc-btn-outline" data-bc-close-cart>Browse Shop</a></div>';
            totalEl.textContent = curSymbol + '0.00';
            if (goCheckoutBtn) {
              goCheckoutBtn.style.pointerEvents = 'none';
              goCheckoutBtn.style.opacity = '0.5';
            }
          } else {
            if (goCheckoutBtn) {
              goCheckoutBtn.style.pointerEvents = '';
              goCheckoutBtn.style.opacity = '';
            }
            let total = 0;
            itemsEl.innerHTML = cart.map((item, idx) => {
              const prod = products.find((p) => p.id === item.id);
              if (!prod) return '';
              const unitPrice = itemPrice(prod, item);
              const lineTotal = unitPrice * item.qty;
              total += lineTotal;
              return \`<div style="display:flex; justify-content:space-between; align-items:center; gap:0.75rem; padding:0.75rem 0; border-bottom:1px solid hsl(var(--border));">
                <div style="min-width:0; flex:1;">
                  <a href="/shop/\${encodeURIComponent(prod.slug || prod.id)}" style="font-weight:600; font-size:0.92rem; color:inherit; text-decoration:none;" data-bc-close-cart>\${itemLabel(prod, item)}</a>
                  <div class="bc-muted" style="font-size:0.8rem;">\${curSymbol}\${unitPrice.toFixed(2)} each</div>
                </div>
                <div style="display:flex; align-items:center; gap:0.35rem;">
                  <button type="button" class="bc-btn bc-btn-outline" style="padding:0.2rem 0.55rem; font-size:0.8rem;" data-cart-dec="\${idx}" aria-label="Decrease quantity">−</button>
                  <span style="min-width:20px; text-align:center; font-size:0.85rem; font-weight:600;">\${item.qty}</span>
                  <button type="button" class="bc-btn bc-btn-outline" style="padding:0.2rem 0.55rem; font-size:0.8rem;" data-cart-inc="\${idx}" aria-label="Increase quantity">+</button>
                  <button type="button" class="bc-btn bc-btn-outline" style="padding:0.2rem 0.5rem; font-size:0.8rem;" data-cart-rm="\${idx}" aria-label="Remove item">×</button>
                </div>
              </div>\`;
            }).join('');
            totalEl.textContent = curSymbol + total.toFixed(2);
          }

          window.dispatchEvent(new CustomEvent('bc-cart-updated', { detail: { cart: cart.slice() } }));
        }

        window.bcStoreCart = {
          open: openDrawer,
          close: closeDrawer,
          getItems() {
            return cart.map((c) => ({ ...c }));
          },
          clear() {
            cart = [];
            syncCart();
          },
          setQty(idx, delta) {
            if (!cart[idx]) return;
            cart[idx].qty += delta;
            if (cart[idx].qty <= 0) cart.splice(idx, 1);
            syncCart();
          },
          remove(idx) {
            cart.splice(idx, 1);
            syncCart();
          },
          add(id, qty = 1, open = true, variantId = '') {
            const addQty = Math.max(1, Number(qty || 1));
            const existing = cart.find((c) => c.id === id && String(c.variantId || '') === String(variantId || ''));
            if (existing) existing.qty += addQty;
            else cart.push({ id, qty: addQty, variantId: variantId || '' });
            syncCart();
            if (open) openDrawer();
          }
        };

        document.addEventListener('click', (e) => {
          if (e.target.closest('[data-bc-open-cart]')) {
            openDrawer();
            return;
          }
          if (e.target.closest('[data-bc-close-cart]')) {
            closeDrawer();
            return;
          }
          const addBtn = e.target.closest('[data-add-cart]');
          if (addBtn) {
            const qty = addBtn.dataset.addQty ? Number(addBtn.dataset.addQty) : 1;
            window.bcStoreCart.add(addBtn.dataset.addCart, qty, true);
            return;
          }
          const incBtn = e.target.closest('[data-cart-inc]');
          if (incBtn) {
            window.bcStoreCart.setQty(Number(incBtn.dataset.cartInc), 1);
            return;
          }
          const decBtn = e.target.closest('[data-cart-dec]');
          if (decBtn) {
            window.bcStoreCart.setQty(Number(decBtn.dataset.cartDec), -1);
            return;
          }
          const rmBtn = e.target.closest('[data-cart-rm]');
          if (rmBtn) {
            window.bcStoreCart.remove(Number(rmBtn.dataset.cartRm));
          }
        });

        document.addEventListener('keydown', (e) => {
          if (e.key === 'Escape' && drawer.classList.contains('open')) closeDrawer();
        });

        // Handle return redirect from Stripe Checkout when not on /checkout
        const params = new URLSearchParams(window.location.search);
        const checkoutState = params.get('checkout');
        const sessionId = params.get('session_id');
        const onCheckoutPage = window.location.pathname.endsWith('/checkout');
        if (!onCheckoutPage && checkoutState === 'success' && sessionId) {
          fetch('/api/public/store/checkout-status?session_id=' + encodeURIComponent(sessionId))
            .then((r) => r.json())
            .then((out) => {
              if (out.paid) {
                cart = [];
                syncCart();
                showToast('<strong>Payment confirmed!</strong><div class="bc-muted" style="font-size:0.85rem; margin-top:0.25rem;">Thank you! Order reference: <code>' + (out.order?.id || sessionId) + '</code></div>', false);
              } else {
                showToast('<strong>Payment pending</strong><div class="bc-muted" style="font-size:0.85rem; margin-top:0.25rem;">Your payment is still processing.</div>', false);
              }
              params.delete('checkout');
              params.delete('session_id');
              const clean = window.location.pathname + (params.toString() ? '?' + params.toString() : '');
              window.history.replaceState({}, '', clean);
            })
            .catch(() => {});
        } else if (!onCheckoutPage && checkoutState === 'cancelled') {
          showToast('<strong>Checkout cancelled</strong><div class="bc-muted" style="font-size:0.85rem; margin-top:0.25rem;">Your items are still saved in your basket.</div>', true);
          params.delete('checkout');
          params.delete('order_id');
          const clean = window.location.pathname + (params.toString() ? '?' + params.toString() : '');
          window.history.replaceState({}, '', clean);
        }

        syncCart();
      })();
    </script>`;
}

function renderProductDetailPage({ slug, data, imgDef, ctx }) {
  const esc = ctx.escapeHtml;
  const products = data.products || [];
  const product = products.find((p) => p.slug === slug || p.id === slug);
  if (!product) {
    return {
      title: 'Product Not Found',
      html: `<section class="bc-section">
        <div class="bc-container" style="max-width:640px; text-align:center;">
          <h1 class="bc-h1">Product Not Found</h1>
          <p class="bc-muted">The product you are looking for is unavailable or has been removed.</p>
          <a href="/shop" class="bc-btn bc-btn-primary">← Back to Shop</a>
        </div>
      </section>`
    };
  }

  const related = products.filter((p) => p.id !== product.id).slice(0, 3);
  const reviews = listApprovedReviews(ctx, product.id);
  const reviewStats = getReviewStats(ctx, product.id);
  const hasVariants = Array.isArray(product.variants) && product.variants.length > 0;
  const firstVariant = hasVariants ? product.variants[0] : null;
  const displayPrice = firstVariant ? firstVariant.price : product.price;
  const displayStock = firstVariant ? firstVariant.stock : product.stock;
  const relatedHtml = related.length
    ? `<div style="margin-top:4rem; padding-top:2.5rem; border-top:1px solid hsl(var(--border));">
        <h2 class="bc-h2" style="margin-bottom:1.5rem;">More Products</h2>
        <div class="bc-grid">
          ${related
            .map(
              (r) => `
            <article class="bc-card bc-card-interactive" style="padding:0; overflow:hidden; display:flex; flex-direction:column;">
              <a href="/shop/${esc(r.slug || r.id)}" style="display:block;">${ctx.renderImageSlot(r.productImage, imgDef)}</a>
              <div style="padding:1.25rem; display:flex; flex-direction:column; gap:0.4rem; flex:1;">
                <span class="bc-badge" style="align-self:flex-start;">${esc(r.category)}</span>
                <h3 style="margin:0.15rem 0; font-size:1.05rem;">
                  <a href="/shop/${esc(r.slug || r.id)}" style="color:inherit; text-decoration:none;">${esc(r.name)}</a>
                </h3>
                <div style="display:flex; justify-content:space-between; align-items:center; margin-top:auto; padding-top:0.5rem;">
                  <strong>${esc(formatStorePrice(ctx, r.price))}</strong>
                  <a href="/shop/${esc(r.slug || r.id)}" class="bc-btn bc-btn-outline" style="padding:0.35rem 0.75rem; font-size:0.85rem;">View Product</a>
                </div>
              </div>
            </article>`
            )
            .join('')}
        </div>
      </div>`
    : '';

  return {
    title: product.name,
    html: `
      <section class="bc-section">
        <div class="bc-container">
          <div style="margin-bottom:1.75rem; font-size:0.875rem;" class="bc-muted">
            <a href="/shop" style="color:hsl(var(--primary)); text-decoration:none; font-weight:500;">← Back to Shop</a>
            <span> / ${esc(product.category)} / ${esc(product.name)}</span>
          </div>

          <div class="bc-split" style="gap:2.5rem; align-items:start;">
            <div>${ctx.renderImageSlot(product.productImage, imgDef)}</div>
            <div>
              <div style="display:flex; align-items:center; gap:0.65rem; margin-bottom:0.75rem; flex-wrap:wrap;">
                <span class="bc-badge">${esc(product.category)}</span>
                ${product.digital ? '<span class="bc-badge">Digital download</span>' : ''}
                <span class="bc-muted" id="bc-pdp-stock" style="font-size:0.85rem;">${product.digital ? 'Digital download' : (displayStock > 0 ? `${displayStock} in stock` : 'Out of stock')}</span>
              </div>
              <h1 class="bc-display" style="margin-bottom:0.75rem;">${esc(product.name)}</h1>
              <div id="bc-pdp-price" style="font-size:1.75rem; font-weight:700; margin-bottom:1.25rem;">${esc(formatStorePrice(ctx, displayPrice))}</div>
              <p class="bc-lead" style="margin-bottom:1.25rem;">${esc(product.description || '')}</p>

              ${hasVariants ? `<label class="bc-label" style="max-width:360px; margin-bottom:1.25rem;"><span>Variant</span>
                <select id="bc-pdp-variant" class="bc-select">
                  ${product.variants.map((variant) => `<option value="${esc(variant.id)}" data-price="${Number(variant.price)}" data-stock="${Number(variant.stock)}">${esc(variant.label || 'Variant')} — ${esc(formatStorePrice(ctx, variant.price))}</option>`).join('')}
                </select>
              </label>` : ''}

              <div style="display:flex; flex-wrap:wrap; align-items:center; gap:0.75rem;">
                <label style="display:inline-flex; align-items:center; gap:0.45rem; font-size:0.875rem; font-weight:500;">
                  <span>Qty</span>
                  <input type="number" id="bc-pdp-qty" value="1" min="1" max="${Math.max(1, Number(displayStock || 1))}" class="bc-input" style="width:76px; text-align:center;" ${!product.digital && displayStock <= 0 ? 'disabled' : ''} />
                </label>
                <button type="button" id="bc-pdp-add" class="bc-btn bc-btn-primary" ${!product.digital && displayStock <= 0 ? 'disabled' : ''}>
                  ${!product.digital && displayStock <= 0 ? 'Sold Out' : 'Add to Basket'}
                </button>
                <button type="button" id="bc-pdp-buy" class="bc-btn bc-btn-outline" ${!product.digital && displayStock <= 0 ? 'disabled' : ''}>Buy Now →</button>
              </div>
            </div>
          </div>

          <div style="margin-top:3.5rem; padding-top:2.5rem; border-top:1px solid hsl(var(--border));">
            <h2 class="bc-h2">Customer Reviews</h2>
            <div class="bc-muted" style="margin-bottom:1.25rem;">
              ${reviewStats.count ? `${'★'.repeat(Math.round(reviewStats.average))}${'☆'.repeat(5 - Math.round(reviewStats.average))} ${reviewStats.average} / 5 · ${reviewStats.count} review${reviewStats.count === 1 ? '' : 's'}` : 'No reviews yet.'}
            </div>
            <div style="display:flex; flex-direction:column; gap:0.75rem; margin-bottom:1.75rem;">
              ${reviews.map((review) => `<div class="bc-card" style="padding:1rem;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; flex-wrap:wrap;"><strong>${esc(review.name)}</strong><span class="bc-badge">${'★'.repeat(review.rating)}${'☆'.repeat(5 - review.rating)}</span></div>
                <p class="bc-muted" style="margin:0.5rem 0 0;">${esc(review.comment)}</p>
              </div>`).join('')}
            </div>
            <form id="bc-review-form" class="bc-form" style="max-width:580px;">
              <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.75rem;">
                <label class="bc-label"><span>Your name *</span><input type="text" name="name" class="bc-input" required /></label>
                <label class="bc-label"><span>Rating</span><select name="rating" class="bc-select"><option value="5">5 stars</option><option value="4">4 stars</option><option value="3">3 stars</option><option value="2">2 stars</option><option value="1">1 star</option></select></label>
              </div>
              <label class="bc-label"><span>Review *</span><textarea name="comment" rows="3" class="bc-textarea" required></textarea></label>
              <div class="bc-form-actions">
                <button type="submit" class="bc-btn bc-btn-primary">Submit Review</button>
                <span id="bc-review-result" class="bc-muted" style="font-size:0.85rem;"></span>
              </div>
            </form>
          </div>

          ${relatedHtml}
        </div>
      </section>
      <script>
        (function() {
          const qtyEl = document.getElementById('bc-pdp-qty');
          const addBtn = document.getElementById('bc-pdp-add');
          const buyBtn = document.getElementById('bc-pdp-buy');
          const variantEl = document.getElementById('bc-pdp-variant');
          const priceEl = document.getElementById('bc-pdp-price');
          const stockEl = document.getElementById('bc-pdp-stock');
          const prodId = ${JSON.stringify(product.id)};
          const curSymbol = ${JSON.stringify(getStoreCurrencySymbol(ctx))};
          const isDigital = ${product.digital ? 'true' : 'false'};

          function updateVariant() {
            const option = variantEl ? variantEl.options[variantEl.selectedIndex] : null;
            const price = option ? Number(option.getAttribute('data-price')) : ${Number(product.price)};
            const stock = option ? Number(option.getAttribute('data-stock')) : ${Number(product.stock || 0)};
            if (priceEl) priceEl.textContent = curSymbol + price.toFixed(2);
            if (stockEl) stockEl.textContent = isDigital ? 'Digital download' : (stock > 0 ? stock + ' in stock' : 'Out of stock');
            if (qtyEl) {
              qtyEl.max = String(Math.max(1, stock || 1));
              qtyEl.disabled = !isDigital && stock <= 0;
            }
            if (addBtn) addBtn.disabled = !isDigital && stock <= 0;
            if (buyBtn) buyBtn.disabled = !isDigital && stock <= 0;
          }
          if (variantEl) variantEl.addEventListener('change', updateVariant);

          function addToCart(open) {
            const q = Math.max(1, Number(qtyEl?.value || 1));
            const variantId = variantEl ? variantEl.value : '';
            if (window.bcStoreCart) window.bcStoreCart.add(prodId, q, open, variantId);
          }
          if (addBtn) addBtn.addEventListener('click', () => addToCart(true));
          if (buyBtn) buyBtn.addEventListener('click', () => {
            addToCart(false);
            window.location.href = (window.__bcPrefix || '') + '/checkout';
          });

          const reviewForm = document.getElementById('bc-review-form');
          if (reviewForm) {
            reviewForm.addEventListener('submit', async (e) => {
              e.preventDefault();
              const fd = new FormData(e.target);
              const result = document.getElementById('bc-review-result');
              try {
                const res = await fetch('/api/public/store/review', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    productId: prodId,
                    name: fd.get('name'),
                    rating: Number(fd.get('rating')),
                    comment: fd.get('comment')
                  })
                });
                const out = await res.json();
                if (!res.ok) throw new Error(out.error || 'Could not submit review');
                result.textContent = 'Thanks! Your review is awaiting approval.';
                result.style.color = 'hsl(var(--primary))';
                e.target.reset();
              } catch (err) {
                result.textContent = err.message;
                result.style.color = 'hsl(var(--destructive))';
              }
            });
          }
        })();
      </script>
    `

  };
}

function renderCheckoutPage({ data, ctx }) {
  const esc = ctx.escapeHtml;
  const products = data.products || [];
  const curSymbol = getStoreCurrencySymbol(ctx);
  const stripeEnabled = Boolean(ctx?.stripe?.isConfigured?.());

  return {
    title: 'Checkout',
    html: `
      <section class="bc-section">
        <div class="bc-container">
          <div style="margin-bottom:2rem;">
            <a href="/shop" style="color:hsl(var(--primary)); text-decoration:none; font-size:0.875rem; font-weight:500;">← Continue Shopping</a>
            <h1 class="bc-display" style="margin-top:0.5rem; margin-bottom:0.35rem;">Checkout</h1>
            <p class="bc-muted" style="margin:0;">Complete your shipping details and review your order before payment.</p>
          </div>

          <div id="bc-co-status-banner" style="display:none; margin-bottom:1.75rem;"></div>

          <div id="bc-co-empty" class="bc-card" style="display:none; text-align:center; padding:3rem 1.5rem;">
            <h2 class="bc-h2" style="margin-top:0;">Your basket is empty</h2>
            <p class="bc-muted" style="margin-bottom:1.5rem;">Add products from the shop before checking out.</p>
            <a href="/shop" class="bc-btn bc-btn-primary">Browse Shop</a>
          </div>

          <div id="bc-co-grid" class="bc-split" style="gap:2.25rem; align-items:start;">
            <div class="bc-card">
              <h2 class="bc-h2" style="margin-top:0; margin-bottom:1.25rem;">Customer &amp; Shipping Details</h2>
              <form id="bc-co-form" class="bc-form" style="display:flex; flex-direction:column; gap:0.9rem;">
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.9rem;">
                  <label class="bc-label" style="margin:0;"><span>Full Name *</span><input type="text" name="customerName" id="bc-co-name" class="bc-input" required /></label>
                  <label class="bc-label" style="margin:0;"><span>Email Address *</span><input type="email" name="customerEmail" id="bc-co-email" class="bc-input" required /></label>
                </div>
                <label class="bc-label" style="margin:0;"><span>Phone Number</span><input type="tel" name="customerPhone" class="bc-input" /></label>
                <label class="bc-label" style="margin:0;"><span>Shipping Street Address *</span><input type="text" name="addressLine1" class="bc-input" required /></label>
                <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:0.9rem;">
                  <label class="bc-label" style="margin:0;"><span>City *</span><input type="text" name="city" class="bc-input" required /></label>
                  <label class="bc-label" style="margin:0;"><span>Postcode / ZIP *</span><input type="text" name="postalCode" class="bc-input" required /></label>
                  <label class="bc-label" style="margin:0;"><span>Country *</span><input type="text" name="country" class="bc-input" value="United Kingdom" required /></label>
                </div>
                <label class="bc-label" style="margin:0;"><span>Order Notes (optional)</span><textarea name="notes" rows="2" class="bc-textarea"></textarea></label>

                <div style="padding:0.9rem; border:1px solid hsl(var(--border)); border-radius:var(--radius, 0.5rem); background:hsl(var(--muted)/0.25);">
                  <div style="font-weight:600; font-size:0.9rem; margin-bottom:0.25rem;">
                    ${stripeEnabled ? 'Payment: Secure Card Checkout (Stripe)' : 'Payment: Order Request / Pay on Invoice'}
                  </div>
                  <div class="bc-muted" style="font-size:0.82rem;">
                    ${stripeEnabled
                      ? 'You will be redirected to Stripe to complete your card payment securely.'
                      : 'Your order will be recorded immediately and confirmed by the store owner.'}
                  </div>
                </div>

                <button type="submit" id="bc-co-submit" class="bc-btn bc-btn-primary" style="width:100%;">
                  ${stripeEnabled ? 'Continue to Secure Payment →' : 'Place Order'}
                </button>
                <div id="bc-co-error" style="font-size:0.875rem; color:hsl(var(--destructive));"></div>
              </form>
            </div>

            <div class="bc-card">
              <h2 class="bc-h2" style="margin-top:0; margin-bottom:1rem;">Order Summary</h2>
              <div id="bc-co-summary-items"></div>
              <div style="border-top:1px solid hsl(var(--border)); margin-top:1rem; padding-top:1rem; display:flex; flex-direction:column; gap:0.45rem; font-size:0.95rem;">
                <div style="display:flex; justify-content:space-between;"><span class="bc-muted">Subtotal</span><span id="bc-co-subtotal">${esc(curSymbol)}0.00</span></div>
                <div id="bc-co-discount-row" style="display:none; justify-content:space-between; color:hsl(var(--primary));"><span>Discount</span><span id="bc-co-discount-amount">−${esc(curSymbol)}0.00</span></div>
                <div id="bc-co-shipping-row" style="display:none; justify-content:space-between;"><span class="bc-muted">Shipping</span><span id="bc-co-shipping">${esc(curSymbol)}0.00</span></div>
                <div id="bc-co-tax-row" style="display:none; justify-content:space-between;"><span class="bc-muted">Tax</span><span id="bc-co-tax">${esc(curSymbol)}0.00</span></div>
                <div style="display:flex; justify-content:space-between; font-size:1.15rem; font-weight:700; margin-top:0.25rem;"><span>Total</span><span id="bc-co-total">${esc(curSymbol)}0.00</span></div>
              </div>
              <div style="margin-top:1rem;">
                <label class="bc-label"><span>Discount code</span>
                  <div style="display:flex; gap:0.5rem;">
                    <input id="bc-co-discount" class="bc-input" placeholder="Enter code" />
                    <button type="button" id="bc-co-apply-discount" class="bc-btn bc-btn-outline">Apply</button>
                  </div>
                </label>
                <div id="bc-co-discount-status" class="bc-muted" style="font-size:0.8rem; margin-top:0.25rem;"></div>
              </div>
            </div>
          </div>
        </div>
      </section>
      <script>
        (function() {
          const products = ${JSON.stringify(products)};
          const curSymbol = ${JSON.stringify(curSymbol)};
          const emptyEl = document.getElementById('bc-co-empty');
          const gridEl = document.getElementById('bc-co-grid');
          const bannerEl = document.getElementById('bc-co-status-banner');
          const summaryEl = document.getElementById('bc-co-summary-items');
          const storeSettings = ${JSON.stringify(data.settings || {})};
          const subtotalEl = document.getElementById('bc-co-subtotal');
          const discountRow = document.getElementById('bc-co-discount-row');
          const discountAmountEl = document.getElementById('bc-co-discount-amount');
          const shippingRow = document.getElementById('bc-co-shipping-row');
          const shippingEl = document.getElementById('bc-co-shipping');
          const taxRow = document.getElementById('bc-co-tax-row');
          const taxEl = document.getElementById('bc-co-tax');
          const discountInput = document.getElementById('bc-co-discount');
          const applyDiscountBtn = document.getElementById('bc-co-apply-discount');
          const discountStatus = document.getElementById('bc-co-discount-status');
          const totalEl = document.getElementById('bc-co-total');
          const formEl = document.getElementById('bc-co-form');
          let appliedDiscount = null;
          function findVariant(prod, item) {
            return prod && item && item.variantId && Array.isArray(prod.variants)
              ? prod.variants.find((variant) => variant.id === item.variantId)
              : null;
          }
          function itemPrice(prod, item) {
            const variant = findVariant(prod, item);
            return Number(variant ? variant.price : (prod ? prod.price : 0));
          }
          function itemLabel(prod, item) {
            const variant = findVariant(prod, item);
            return String(prod ? prod.name : '') + (variant && variant.label ? ' — ' + variant.label : '');
          }
          const submitBtn = document.getElementById('bc-co-submit');
          const errEl = document.getElementById('bc-co-error');
          const nameInput = document.getElementById('bc-co-name');
          const emailInput = document.getElementById('bc-co-email');
          function findVariant(prod, item) {
            return prod && item && item.variantId && Array.isArray(prod.variants)
              ? prod.variants.find((variant) => variant.id === item.variantId)
              : null;
          }
          function itemPrice(prod, item) {
            const variant = findVariant(prod, item);
            return Number(variant ? variant.price : (prod ? prod.price : 0));
          }
          function itemLabel(prod, item) {
            const variant = findVariant(prod, item);
            return String(prod ? prod.name : '') + (variant && variant.label ? ' — ' + variant.label : '');
          }

          if (window.bcCurrentUser) {
            if (nameInput && !nameInput.value && window.bcCurrentUser.name) nameInput.value = window.bcCurrentUser.name;
            if (emailInput && !emailInput.value && window.bcCurrentUser.email) emailInput.value = window.bcCurrentUser.email;
          }

          let orderCompleted = false;

          function renderOrderConfirmation(title, subtitle, order) {
            orderCompleted = true;
            gridEl.style.display = 'none';
            emptyEl.style.display = 'none';
            const itemsHtml = (order?.items || [])
              .map((i) => '<div style="display:flex; justify-content:space-between; padding:0.4rem 0; border-bottom:1px solid hsl(var(--border)); font-size:0.9rem;"><span>' + i.name + ' × ' + i.qty + '</span><strong>' + curSymbol + (Number(i.price) * Number(i.qty)).toFixed(2) + '</strong></div>')
              .join('');
            bannerEl.style.display = 'block';
            bannerEl.innerHTML = '<div class="bc-card" style="border-color:hsl(var(--primary));">' +
              '<span class="bc-badge" style="margin-bottom:0.5rem;">Order Confirmed</span>' +
              '<h2 class="bc-h2" style="margin:0.25rem 0;">' + title + '</h2>' +
              '<p class="bc-muted" style="margin:0 0 1rem;">' + subtitle + '</p>' +
              (order ? '<div style="margin-bottom:1rem;"><strong>Order Reference:</strong> <code>' + order.id + '</code></div>' + itemsHtml +
                '<div style="display:flex; justify-content:space-between; padding-top:0.75rem; font-weight:700;"><span>Total</span><span>' + curSymbol + Number(order.total || 0).toFixed(2) + '</span></div>' : '') +
              '<div style="margin-top:1.5rem;"><a href="/shop" class="bc-btn bc-btn-primary">Back to Shop</a></div>' +
              '</div>';
          }

          function renderCheckoutCart() {
            if (orderCompleted) return;
            const cart = window.bcStoreCart ? window.bcStoreCart.getItems() : [];
            if (!cart.length) {
              gridEl.style.display = 'none';
              emptyEl.style.display = 'block';
              return;
            }
            emptyEl.style.display = 'none';
            gridEl.style.display = '';
            let subtotal = 0;
            summaryEl.innerHTML = cart.map((item, idx) => {
              const prod = products.find((p) => p.id === item.id);
              if (!prod) return '';
              const unitPrice = itemPrice(prod, item);
              const line = unitPrice * item.qty;
              subtotal += line;
              return '<div style="display:flex; justify-content:space-between; align-items:center; gap:0.75rem; padding:0.75rem 0; border-bottom:1px solid hsl(var(--border));">' +
                '<div style="min-width:0; flex:1;">' +
                  '<div style="font-weight:600; font-size:0.92rem;">' + itemLabel(prod, item) + '</div>' +
                  '<div class="bc-muted" style="font-size:0.8rem;">' + curSymbol + unitPrice.toFixed(2) + ' × ' + item.qty + '</div>' +
                '</div>' +
                '<div style="display:flex; align-items:center; gap:0.35rem;">' +
                  '<button type="button" class="bc-btn bc-btn-outline" style="padding:0.15rem 0.45rem; font-size:0.78rem;" data-co-dec="' + idx + '">−</button>' +
                  '<button type="button" class="bc-btn bc-btn-outline" style="padding:0.15rem 0.45rem; font-size:0.78rem;" data-co-inc="' + idx + '">+</button>' +
                  '<strong style="min-width:64px; text-align:right; font-size:0.92rem;">' + curSymbol + line.toFixed(2) + '</strong>' +
                '</div>' +
              '</div>';
            }).join('');
            const discountAmount = appliedDiscount ? Math.min(Number(appliedDiscount.amount) || 0, subtotal) : 0;
            const allDigital = cart.every((item) => {
              const prod = products.find((p) => p.id === item.id);
              return prod && prod.digital;
            });
            const freeThreshold = Number(storeSettings.freeShippingThreshold || 0);
            const shipping = allDigital ? 0 : (freeThreshold > 0 && subtotal >= freeThreshold ? 0 : Number(storeSettings.shippingFlat || 0));
            const tax = Number((Math.max(0, subtotal - discountAmount) * Number(storeSettings.taxRate || 0) / 100).toFixed(2));
            const total = Math.max(0, subtotal - discountAmount + shipping + tax);
            if (subtotalEl) subtotalEl.textContent = curSymbol + subtotal.toFixed(2);
            if (discountRow) discountRow.style.display = discountAmount > 0 ? 'flex' : 'none';
            if (discountAmountEl) discountAmountEl.textContent = '−' + curSymbol + discountAmount.toFixed(2);
            if (shippingRow) shippingRow.style.display = shipping > 0 ? 'flex' : 'none';
            if (shippingEl) shippingEl.textContent = curSymbol + shipping.toFixed(2);
            if (taxRow) taxRow.style.display = tax > 0 ? 'flex' : 'none';
            if (taxEl) taxEl.textContent = curSymbol + tax.toFixed(2);
            totalEl.textContent = curSymbol + total.toFixed(2);
            formEl.querySelectorAll('[name="addressLine1"], [name="city"], [name="postalCode"], [name="country"]').forEach((field) => {
              field.required = !allDigital;
            });
          }

          if (applyDiscountBtn) {
            applyDiscountBtn.addEventListener('click', async () => {
              const code = String(discountInput.value || '').trim();
              if (!code) {
                appliedDiscount = null;
                if (discountStatus) discountStatus.textContent = 'Discount removed.';
                renderCheckoutCart();
                return;
              }
              const cart = window.bcStoreCart ? window.bcStoreCart.getItems() : [];
              let subtotal = 0;
              cart.forEach((item) => {
                const prod = products.find((p) => p.id === item.id);
                if (prod) subtotal += itemPrice(prod, item) * Number(item.qty);
              });
              if (discountStatus) discountStatus.textContent = 'Checking code...';
              try {
                const res = await fetch('/api/public/store/validate-discount', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ code, subtotal })
                });
                const out = await res.json();
                if (!res.ok) throw new Error(out.error || 'Invalid discount code');
                appliedDiscount = { code: out.discount.code, amount: Number(out.discount.amount) };
                if (discountStatus) discountStatus.textContent = 'Discount applied.';
              } catch (err) {
                appliedDiscount = null;
                if (discountStatus) discountStatus.textContent = err.message;
              }
              renderCheckoutCart();
            });
          }

          summaryEl.addEventListener('click', (e) => {
            const dec = e.target.closest('[data-co-dec]');
            if (dec && window.bcStoreCart) {
              window.bcStoreCart.setQty(Number(dec.dataset.coDec), -1);
              return;
            }
            const inc = e.target.closest('[data-co-inc]');
            if (inc && window.bcStoreCart) {
              window.bcStoreCart.setQty(Number(inc.dataset.coInc), 1);
            }
          });

          window.addEventListener('bc-cart-updated', renderCheckoutCart);

          const params = new URLSearchParams(window.location.search);
          const checkoutState = params.get('checkout');
          const sessionId = params.get('session_id');
          if (checkoutState === 'success' && sessionId) {
            fetch('/api/public/store/checkout-status?session_id=' + encodeURIComponent(sessionId))
              .then((r) => r.json())
              .then((out) => {
                if (out.paid) {
                  if (window.bcStoreCart) window.bcStoreCart.clear();
                  renderOrderConfirmation('Thank you for your order!', 'Your card payment has been confirmed.', out.order);
                } else {
                  bannerEl.style.display = 'block';
                  bannerEl.innerHTML = '<div class="bc-card"><strong>Payment pending</strong><p class="bc-muted" style="margin:0.25rem 0 0;">Your payment is still processing.</p></div>';
                }
              })
              .catch(() => {});
          } else if (checkoutState === 'cancelled') {
            bannerEl.style.display = 'block';
            bannerEl.innerHTML = '<div class="bc-card" style="border-color:hsl(var(--destructive));"><strong>Payment cancelled</strong><p class="bc-muted" style="margin:0.25rem 0 0;">Your basket items are still saved below.</p></div>';
          }

          formEl.addEventListener('submit', async (e) => {
            e.preventDefault();
            errEl.textContent = '';
            const items = window.bcStoreCart ? window.bcStoreCart.getItems() : [];
            if (!items.length) {
              errEl.textContent = 'Your basket is empty.';
              return;
            }
            const fd = new FormData(e.target);
            const origLabel = submitBtn.textContent;
            submitBtn.disabled = true;
            submitBtn.textContent = 'Processing...';
            try {
              const res = await fetch('/api/public/store/checkout', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  customerName: fd.get('customerName'),
                  customerEmail: fd.get('customerEmail'),
                  customerPhone: fd.get('customerPhone'),
                  shippingAddress: {
                    line1: fd.get('addressLine1'),
                    city: fd.get('city'),
                    postalCode: fd.get('postalCode'),
                    country: fd.get('country')
                  },
                  notes: fd.get('notes'),
                  discountCode: appliedDiscount ? appliedDiscount.code : '',
                  items
                })
              });
              const out = await res.json();
              if (!res.ok) throw new Error(out.error || 'Checkout failed');
              if (out.mode === 'stripe' && out.checkoutUrl) {
                window.location.href = out.checkoutUrl;
                return;
              }
              if (window.bcStoreCart) window.bcStoreCart.clear();
              renderOrderConfirmation('Order Placed!', 'We have received your order and will process it shortly.', out.order);
            } catch (err) {
              errEl.textContent = err.message;
              submitBtn.disabled = false;
              submitBtn.textContent = origLabel;
            }
          });

          renderCheckoutCart();
        })();
      </script>
    `
  };
}

export function render({ pathname = '/shop', reqUrl, ctx }) {
  const data = getStoreData(ctx);
  const esc = ctx.escapeHtml;
  const layout = ctx.getModuleLayout('store');
  const allProducts = data.products || [];
  const query = reqUrl?.searchParams?.get('q') || '';
  const category = reqUrl?.searchParams?.get('category') || '';
  const sort = reqUrl?.searchParams?.get('sort') || '';
  const categories = Array.from(new Set(allProducts.map((product) => product.category).filter(Boolean)));
  const needle = String(query || '').trim().toLowerCase();
  let products = allProducts.filter((product) => {
    if (category && product.category !== category) return false;
    if (!needle) return true;
    return [product.name, product.description, product.category, product.sku].join(' ').toLowerCase().includes(needle);
  });
  if (sort === 'price-asc') products = [...products].sort((a, b) => Number(a.price) - Number(b.price));
  else if (sort === 'price-desc') products = [...products].sort((a, b) => Number(b.price) - Number(a.price));
  else if (sort === 'name') products = [...products].sort((a, b) => String(a.name).localeCompare(String(b.name)));
  const imgDef = ctx.getModule('store')?.manifest?.imageSlots?.productImage || {
    aspectRatio: '4 / 3',
    label: 'Product Image'
  };

  if (pathname === '/checkout') {
    return renderCheckoutPage({ data, ctx });
  }

  if (pathname.startsWith('/shop/')) {
    const slug = decodeURIComponent(pathname.slice('/shop/'.length).replace(/\/+$/, ''));
    if (slug) {
      return renderProductDetailPage({ slug, data, imgDef, ctx });
    }
  }

  const renderCard = (p) => `
    <article class="bc-card bc-card-interactive" style="padding:0; overflow:hidden; display:flex; flex-direction:column;">
      <a href="/shop/${esc(p.slug || p.id)}" style="display:block;">${ctx.renderImageSlot(p.productImage, imgDef)}</a>
      <div style="padding:1.5rem; display:flex; flex-direction:column; gap:0.5rem; flex:1;">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <span class="bc-badge">${esc(p.category)}</span>
          <span class="bc-muted" style="font-size:0.8rem;">${p.stock > 0 ? `${p.stock} in stock` : 'Out of stock'}</span>
        </div>
        <h2 style="margin:0.15rem 0; font-size:1.15rem;">
          <a href="/shop/${esc(p.slug || p.id)}" style="color:inherit; text-decoration:none;">${esc(p.name)}</a>
        </h2>
        <p class="bc-muted" style="margin:0; font-size:0.9rem; flex:1;">${esc(p.description)}</p>
        <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; margin-top:0.75rem;">
          <strong style="font-size:1.15rem;">${esc(formatStorePrice(ctx, p.price))}</strong>
          <div style="display:flex; gap:0.4rem;">
            <a href="/shop/${esc(p.slug || p.id)}" class="bc-btn bc-btn-outline" style="padding:0.45rem 0.75rem;">View</a>
            <button type="button" class="bc-btn bc-btn-primary" data-add-cart="${esc(p.id)}" ${p.stock <= 0 ? 'disabled' : ''}>
              ${p.stock > 0 ? 'Add to Basket' : 'Sold Out'}
            </button>
          </div>
        </div>
      </div>
    </article>`;

  const filterFormHtml = `
    <form method="get" action="/shop" class="bc-store-filter-form">
      <input type="search" name="q" class="bc-input" placeholder="Search products..." value="${esc(query)}" />
      <select name="category" class="bc-select">
        <option value="">All categories</option>
        ${categories.map((item) => `<option value="${esc(item)}" ${category === item ? 'selected' : ''}>${esc(item)}</option>`).join('')}
      </select>
      <select name="sort" class="bc-select">
        <option value="">Default order</option>
        <option value="price-asc" ${sort === 'price-asc' ? 'selected' : ''}>Price: low to high</option>
        <option value="price-desc" ${sort === 'price-desc' ? 'selected' : ''}>Price: high to low</option>
        <option value="name" ${sort === 'name' ? 'selected' : ''}>Name A–Z</option>
      </select>
      <button type="submit" class="bc-btn bc-btn-primary">Filter</button>
      ${query || category || sort ? '<a href="/shop" class="bc-btn bc-btn-outline">Clear</a>' : ''}
      <span class="bc-muted bc-store-filter-count">${products.length} product${products.length === 1 ? '' : 's'}</span>
    </form>`;

  let catalogHtml = '';
  if (layout === 'product-list') {
    catalogHtml = `
      <div style="display:flex; flex-direction:column; gap:1rem;">
        ${products
          .map(
            (p) => `
          <div class="bc-card" style="display:grid; grid-template-columns:160px 1fr auto; gap:1.5rem; align-items:center;">
            <a href="/shop/${esc(p.slug || p.id)}" style="display:block;">${ctx.renderImageSlot(p.productImage, imgDef)}</a>
            <div>
              <span class="bc-badge">${esc(p.category)}</span>
              <h2 style="margin:0.35rem 0; font-size:1.2rem;"><a href="/shop/${esc(p.slug || p.id)}" style="color:inherit; text-decoration:none;">${esc(p.name)}</a></h2>
              <p class="bc-muted" style="margin:0; font-size:0.92rem;">${esc(p.description)}</p>
            </div>
            <div style="text-align:right;">
              <div style="font-size:1.25rem; font-weight:700; margin-bottom:0.5rem;">${esc(formatStorePrice(ctx, p.price))}</div>
              <div style="display:flex; gap:0.4rem; justify-content:flex-end;">
                <a href="/shop/${esc(p.slug || p.id)}" class="bc-btn bc-btn-outline">View</a>
                <button type="button" class="bc-btn bc-btn-primary" data-add-cart="${esc(p.id)}" ${p.stock <= 0 ? 'disabled' : ''}>Add to Basket</button>
              </div>
            </div>
          </div>`
          )
          .join('')}
      </div>`;
  } else if (layout === 'store-grid') {
    catalogHtml = `<div class="bc-store-grid" data-bc-source="hyperui:marketing/product-cards/1">${products.map(renderCard).join('')}</div>`;
  } else if (layout === 'store-collection') {
    catalogHtml = `
      <div class="bc-store-category-chips">
        <a href="/shop" class="bc-badge ${!category ? 'is-active' : ''}" style="text-decoration:none;">All</a>
        ${categories.map((item) => `<a href="/shop?category=${encodeURIComponent(item)}" class="bc-badge ${category === item ? 'is-active' : ''}" style="text-decoration:none;">${esc(item)}</a>`).join('')}
      </div>
      <div class="bc-store-grid" data-bc-source="hyperui:marketing/product-collections/1">${products.map(renderCard).join('')}</div>`;
  } else if (layout === 'store-featured') {
    const [featured, ...rest] = products;
    catalogHtml = featured
      ? `<article class="bc-store-featured" data-bc-source="hyperui:templates/storefront/1">
          <a href="/shop/${esc(featured.slug || featured.id)}" class="bc-store-featured-media">${ctx.renderImageSlot(featured.productImage, { ...imgDef, aspectRatio: '4 / 3' })}</a>
          <div class="bc-store-featured-copy">
            <span class="bc-badge">${esc(featured.category)}</span>
            <h2><a href="/shop/${esc(featured.slug || featured.id)}">${esc(featured.name)}</a></h2>
            <p class="bc-muted">${esc(featured.description)}</p>
            <strong>${esc(formatStorePrice(ctx, featured.price))}</strong>
            <button type="button" class="bc-btn bc-btn-primary" data-add-cart="${esc(featured.id)}" ${featured.stock <= 0 ? 'disabled' : ''}>${featured.stock > 0 ? 'Add to Basket' : 'Sold Out'}</button>
          </div>
        </article>
        ${rest.length ? `<div class="bc-store-grid">${rest.map(renderCard).join('')}</div>` : ''}`
      : '<p class="bc-muted">No products yet.</p>';
  } else if (layout === 'store-collection-filtered') {
    catalogHtml = `<div class="bc-store-grid" data-bc-source="hyperui:marketing/product-collections/4">${products.map(renderCard).join('')}</div>`;
  } else {
    catalogHtml = `<div class="bc-grid">${products.map(renderCard).join('')}</div>`;
  }

  if (layout === 'store-collection-filtered') {
    return {
      title: data.storeTitle || 'Shop',
      html: `
        <section class="bc-section bc-layout-store-${layout}">
          <div class="bc-container">
            <div style="max-width:640px; margin-bottom:2rem;">
              <h1 class="bc-display">${esc(data.storeTitle || 'Shop')}</h1>
              ${data.storeDescription ? `<p class="bc-lead" style="margin-bottom:0;">${esc(data.storeDescription)}</p>` : ''}
            </div>
            <div class="bc-store-filtered">
              <aside class="bc-store-filter-panel">
                <h2 class="bc-h3">Filter</h2>
                ${filterFormHtml}
              </aside>
              <div>${catalogHtml}</div>
            </div>
          </div>
        </section>
      `
    };
  }

  return {
    title: data.storeTitle || 'Shop',
    html: `
      <section class="bc-section bc-layout-store-${layout}">
        <div class="bc-container">
          <div style="max-width:640px; margin-bottom:2rem;">
            <h1 class="bc-display">${esc(data.storeTitle || 'Shop')}</h1>
            ${data.storeDescription ? `<p class="bc-lead" style="margin-bottom:0;">${esc(data.storeDescription)}</p>` : ''}
          </div>
          ${filterFormHtml}
          ${catalogHtml}
        </div>
      </section>
    `
  };
}

function getRequestOrigin(req) {
  const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim();
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost').split(',')[0].trim();
  const prefix = String(req.headers['x-forwarded-prefix'] || '').replace(/\/+$/, '');
  return `${proto}://${host}${prefix}`;
}

export async function handleApi({ req, reqUrl, parts, body, ctx }) {
  if (req.method === 'POST' && parts[3] === 'review') {
    try {
      const review = addReview(ctx, body);
      return { status: 201, data: { ok: true, review } };
    } catch (err) {
      return { status: 400, data: { error: err.message } };
    }
  }

  // 0. Validate a discount code before checkout
  if (req.method === 'POST' && parts[3] === 'validate-discount') {
    try {
      const subtotal = Number(body.subtotal || 0);
      const { discount, amount } = findValidDiscount(ctx, body.code, subtotal);
      return {
        status: 200,
        data: {
          ok: true,
          discount: { code: discount.code, type: discount.type, value: discount.value, amount },
          subtotal,
          total: Number(Math.max(0, subtotal - amount).toFixed(2))
        }
      };
    } catch (err) {
      return { status: 400, data: { error: err.message } };
    }
  }

  // 1. Checkout: creates real Stripe Checkout Session when global Stripe is configured
  if (req.method === 'POST' && parts[3] === 'checkout') {
    try {
      const stripeConfigured = Boolean(ctx?.stripe?.isConfigured?.());
      if (stripeConfigured) {
        const order = createOrder(ctx, {
          ...body,
          paymentProvider: 'stripe',
          currency: ctx.stripe.getCurrency(),
          deductStockImmediately: false
        });
        const origin = getRequestOrigin(req);
        const checkoutBase = `${origin}/checkout`;

        const session = await ctx.stripe.createCheckoutSession({
          lineItems: order.items,
          customerEmail: order.customerEmail,
          successUrl: `${checkoutBase}?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
          cancelUrl: `${checkoutBase}?checkout=cancelled&order_id=${encodeURIComponent(order.id)}`,
          metadata: {
            project_slug: ctx.project?.slug || '',
            site_name: ctx.project?.siteSettings?.siteTitle || ctx.project?.name || '',
            order_id: order.id
          }
        });

        const updatedOrder = attachStripeSessionToOrder(ctx, order.id, session.id);
        return {
          status: 201,
          data: {
            ok: true,
            mode: 'stripe',
            sessionId: session.id,
            checkoutUrl: session.url,
            order: updatedOrder
          }
        };
      }

      const order = createOrder(ctx, body);
      try { await sendOrderConfirmationEmail(ctx, order.id); } catch (_) {}
      return { status: 201, data: { ok: true, mode: 'manual', order } };
    } catch (err) {
      return { status: 400, data: { error: err.message } };
    }
  }

  // 2. Verify Stripe Checkout session on return redirect
  if (req.method === 'GET' && parts[3] === 'checkout-status') {
    try {
      const sessionId = reqUrl?.searchParams?.get('session_id') || '';
      if (!sessionId) return { status: 400, data: { error: 'session_id is required' } };
      if (!ctx?.stripe?.isConfigured?.()) {
        return { status: 400, data: { error: 'Stripe is not configured' } };
      }
      const session = await ctx.stripe.retrieveCheckoutSession(sessionId);
      const isPaid = session.payment_status === 'paid' || session.status === 'complete';
      let order = null;
      if (isPaid) {
        order = markOrderPaidFromStripe(ctx, {
          orderId: session.metadata?.order_id || null,
          sessionId: session.id,
          paymentIntentId: typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id || null
        });
        if (order) {
          try { await sendOrderConfirmationEmail(ctx, order.id); } catch (_) {}
        }
      }
      return {
        status: 200,
        data: {
          ok: true,
          paid: isPaid,
          paymentStatus: session.payment_status,
          order
        }
      };
    } catch (err) {
      return { status: 400, data: { error: err.message } };
    }
  }

  // 3. Stripe Webhook endpoint (verifies HMAC-SHA256 Stripe-Signature)
  if (req.method === 'POST' && parts[3] === 'webhook') {
    try {
      const sig = req.headers['stripe-signature'];
      const event = ctx.stripe.verifyWebhookSignature(req.rawBody || '', sig);
      const obj = event?.data?.object || {};

      if (event.type === 'checkout.session.completed') {
        const paidOrder = markOrderPaidFromStripe(ctx, {
          orderId: obj.metadata?.order_id || null,
          sessionId: obj.id || null,
          paymentIntentId: typeof obj.payment_intent === 'string' ? obj.payment_intent : obj.payment_intent?.id || null
        });
        if (paidOrder) {
          try { await sendOrderConfirmationEmail(ctx, paidOrder.id); } catch (_) {}
        }
      } else if (event.type === 'checkout.session.expired') {
        markOrderCancelledFromStripe(ctx, {
          orderId: obj.metadata?.order_id || null,
          sessionId: obj.id || null
        });
      } else if (event.type === 'charge.refunded') {
        markOrderRefundedFromStripe(ctx, {
          orderId: obj.metadata?.order_id || null,
          paymentIntentId: typeof obj.payment_intent === 'string' ? obj.payment_intent : null,
          refundId: obj.refunds?.data?.[0]?.id || obj.id || null
        });
      }

      return { status: 200, data: { received: true, type: event.type } };
    } catch (err) {
      return { status: 400, data: { error: err.message } };
    }
  }

  return { status: 404, data: { error: 'Not found' } };
}
