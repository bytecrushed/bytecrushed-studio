function normalizeDiscount(discount) {
  return {
    id: discount?.id || 'disc-' + Date.now(),
    code: String(discount?.code || '').trim().toUpperCase(),
    type: discount?.type === 'fixed' ? 'fixed' : 'percentage',
    value: Math.max(0, Number(discount?.value || 0)),
    active: discount?.active !== false,
    minSubtotal: Math.max(0, Number(discount?.minSubtotal || 0)),
    expiresAt: String(discount?.expiresAt || ''),
    usageLimit: Math.max(0, Number(discount?.usageLimit || 0)),
    usedCount: Math.max(0, Number(discount?.usedCount || 0))
  };
}

function normalizeProduct(product) {
  return {
    ...product,
    digital: product?.digital === true,
    downloadUrl: String(product?.downloadUrl || ''),
    variants: (product?.variants || []).map((variant, index) => ({
      id: variant?.id || 'var-' + (index + 1),
      label: String(variant?.label || ''),
      sku: String(variant?.sku || ''),
      price: Number(variant?.price ?? product?.price ?? 0),
      stock: Math.max(0, Number(variant?.stock ?? product?.stock ?? 0))
    }))
  };
}

function normalizeReview(review) {
  return {
    id: review?.id || 'rev-' + Date.now(),
    productId: review?.productId || '',
    name: String(review?.name || '').trim(),
    rating: Math.max(1, Math.min(5, Number(review?.rating || 5))),
    comment: String(review?.comment || '').trim(),
    approved: review?.approved === true,
    createdAt: review?.createdAt || new Date().toISOString()
  };
}

export function getStoreData(ctx) {
  const data = ctx.readModuleData('store', {
    storeEyebrow: 'Catalogue',
    storeTitle: 'Store',
    storeDescription: '',
    products: [],
    orders: [],
    discounts: [],
    reviews: [],
    settings: {
      lowStockThreshold: 5,
      orderEmail: '',
      taxRate: 0,
      shippingFlat: 0,
      freeShippingThreshold: 0
    }
  });
  return {
    ...data,
    products: (data.products || []).map(normalizeProduct),
    discounts: (data.discounts || []).map(normalizeDiscount),
    reviews: (data.reviews || []).map(normalizeReview),
    settings: {
      lowStockThreshold: 5,
      orderEmail: '',
      taxRate: 0,
      shippingFlat: 0,
      freeShippingThreshold: 0,
      ...(data.settings || {})
    }
  };
}

export function formatStorePrice(ctx, amount, currency = null) {
  if (ctx?.stripe?.formatAmount) {
    return ctx.stripe.formatAmount(amount, currency);
  }
  return `£${Number(amount || 0).toFixed(2)}`;
}

export function getStoreCurrencySymbol(ctx, currency = null) {
  if (ctx?.stripe?.getCurrencySymbol) {
    return ctx.stripe.getCurrencySymbol(currency);
  }
  return '£';
}

export function upsertProduct(ctx, input) {
  const data = getStoreData(ctx);
  const products = [...(data.products || [])];
  const id = input.id || 'prod-' + Date.now();
  const slug = String(input.slug || input.name || id)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const idx = products.findIndex((p) => p.id === id);
  const existing = idx >= 0 ? products[idx] : {};

  const record = normalizeProduct({
    id,
    name: String(input.name || 'Untitled Product').trim(),
    slug,
    sku: String(input.sku ?? existing.sku ?? '').trim(),
    price: Number(input.price ?? existing.price ?? 0),
    stock: Number(input.stock ?? existing.stock ?? 0),
    category: String(input.category || 'General').trim(),
    description: String(input.description || ''),
    digital: input.digital !== undefined ? Boolean(input.digital) : Boolean(existing.digital),
    downloadUrl: input.downloadUrl !== undefined ? String(input.downloadUrl || '') : String(existing.downloadUrl || ''),
    variants: Array.isArray(input.variants) ? input.variants : (existing.variants || []),
    productImage: input.productImage ?? existing.productImage ?? { url: '', alt: '' }
  });

  if (idx >= 0) products[idx] = record;
  else products.push(record);

  ctx.writeModuleData('store', { ...data, products });
  return record;
}

export function deleteProduct(ctx, id) {
  const data = getStoreData(ctx);
  const products = (data.products || []).filter((p) => p.id !== id);
  ctx.writeModuleData('store', { ...data, products });
  return { deleted: id };
}

export function createOrder(
  ctx,
  {
    customerName,
    customerEmail,
    customerPhone = '',
    shippingAddress = null,
    notes = '',
    items,
    discountCode = '',
    paymentProvider = 'manual',
    currency = null,
    deductStockImmediately = true
  }
) {
  const data = getStoreData(ctx);
  if (!customerName || !customerEmail || !Array.isArray(items) || !items.length) {
    throw new Error('Customer name, email, and at least one item are required');
  }

  const products = [...(data.products || [])];
  let subtotalRaw = 0;
  const orderItems = [];
  let hasPhysicalItems = false;
  let hasDigitalItems = false;

  for (const item of items) {
    const prod = products.find((p) => p.id === item.id);
    const qty = Math.max(1, Number(item.qty || 1));
    if (!prod) throw new Error(`Product "${item.id}" not found`);
    const variant = item.variantId && Array.isArray(prod.variants)
      ? prod.variants.find((entry) => entry.id === item.variantId)
      : null;
    if (item.variantId && !variant) throw new Error(`Variant for "${prod.name}" not found`);
    const unitPrice = Number(variant ? variant.price : prod.price);
    const digital = Boolean(prod.digital);
    if (digital) {
      hasDigitalItems = true;
    } else {
      hasPhysicalItems = true;
      const available = Number(variant ? variant.stock : prod.stock);
      if (available < qty) throw new Error(`Insufficient stock for "${prod.name}"`);
      if (deductStockImmediately) {
        if (variant) variant.stock = Math.max(0, available - qty);
        else prod.stock = Math.max(0, available - qty);
      }
    }
    subtotalRaw += unitPrice * qty;
    orderItems.push({
      id: prod.id,
      name: prod.name,
      variantId: variant ? variant.id : '',
      variantLabel: variant ? variant.label : '',
      price: unitPrice,
      qty,
      digital,
      downloadUrl: digital ? String(prod.downloadUrl || '') : ''
    });
  }

  const subtotal = Number(subtotalRaw.toFixed(2));
  let appliedDiscount = null;
  let discountAmount = 0;
  if (String(discountCode || '').trim()) {
    const validation = findValidDiscount(ctx, discountCode, subtotal);
    appliedDiscount = validation.discount;
    discountAmount = validation.amount;
    const target = (data.discounts || []).find((item) => item.id === appliedDiscount.id);
    if (target) target.usedCount = Number(target.usedCount || 0) + 1;
  }

  const shippingFlat = Number(data.settings?.shippingFlat || 0);
  const freeThreshold = Number(data.settings?.freeShippingThreshold || 0);
  const shipping = hasPhysicalItems && !(freeThreshold > 0 && subtotal >= freeThreshold) ? shippingFlat : 0;
  const taxRate = Number(data.settings?.taxRate || 0);
  const tax = Number((Math.max(0, subtotal - discountAmount) * taxRate / 100).toFixed(2));
  const finalTotal = Number(Math.max(0, subtotal - discountAmount + shipping + tax).toFixed(2));

  const resolvedCurrency = String(currency || ctx?.stripe?.getCurrency?.() || 'gbp').toLowerCase();
  const cleanShipping =
    shippingAddress && typeof shippingAddress === 'object'
      ? {
          line1: String(shippingAddress.line1 || '').trim(),
          city: String(shippingAddress.city || '').trim(),
          postalCode: String(shippingAddress.postalCode || '').trim(),
          country: String(shippingAddress.country || '').trim()
        }
      : null;

  const order = {
    id: 'ord-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
    createdAt: new Date().toISOString(),
    status: paymentProvider === 'stripe' ? 'awaiting_payment' : 'pending',
    paymentProvider,
    paymentStatus: paymentProvider === 'stripe' ? 'unpaid' : 'manual',
    currency: resolvedCurrency,
    stockDeducted: Boolean(deductStockImmediately),
    stripeSessionId: null,
    stripePaymentIntentId: null,
    stripeRefundId: null,
    customerName: String(customerName).trim(),
    customerEmail: String(customerEmail).trim(),
    customerPhone: String(customerPhone || '').trim(),
    shippingAddress: cleanShipping,
    notes: String(notes || '').trim(),
    items: orderItems,
    subtotal,
    discountCode: appliedDiscount ? appliedDiscount.code : '',
    discountAmount,
    shipping,
    tax,
    hasDigitalItems,
    total: finalTotal
  };

  data.products = products;
  data.orders = [order, ...(data.orders || [])];
  ctx.writeModuleData('store', data);
  return order;
}

export function upsertDiscount(ctx, input) {
  const data = getStoreData(ctx);
  const discounts = [...(data.discounts || [])];
  const id = input.id || 'disc-' + Date.now();
  const idx = discounts.findIndex((discount) => discount.id === id);
  const existing = idx >= 0 ? discounts[idx] : {};
  const record = normalizeDiscount({
    ...existing,
    id,
    code: String(input.code || existing.code || '').trim(),
    type: input.type === 'fixed' ? 'fixed' : (input.type || existing.type || 'percentage'),
    value: input.value ?? existing.value,
    active: input.active !== undefined ? Boolean(input.active) : (existing.active !== false),
    minSubtotal: input.minSubtotal ?? existing.minSubtotal,
    expiresAt: input.expiresAt ?? existing.expiresAt,
    usageLimit: input.usageLimit ?? existing.usageLimit,
    usedCount: existing.usedCount || 0
  });
  if (!record.code) throw new Error('Discount code is required');
  if (idx >= 0) discounts[idx] = record;
  else discounts.push(record);
  ctx.writeModuleData('store', { ...data, discounts });
  return record;
}

export function deleteDiscount(ctx, id) {
  const data = getStoreData(ctx);
  ctx.writeModuleData('store', { ...data, discounts: (data.discounts || []).filter((discount) => discount.id !== id) });
  return { deleted: id };
}

export function findValidDiscount(ctx, code, subtotal = 0) {
  const clean = String(code || '').trim().toUpperCase();
  if (!clean) return { discount: null, amount: 0 };
  const data = getStoreData(ctx);
  const discount = (data.discounts || []).find((item) => item.code === clean);
  if (!discount || !discount.active) throw new Error('Discount code is invalid or inactive');
  if (discount.expiresAt && Date.now() > new Date(discount.expiresAt).getTime()) {
    throw new Error('Discount code has expired');
  }
  if (discount.usageLimit > 0 && discount.usedCount >= discount.usageLimit) {
    throw new Error('Discount code has reached its usage limit');
  }
  if (discount.minSubtotal > 0 && Number(subtotal) < discount.minSubtotal) {
    throw new Error('This discount requires a minimum subtotal');
  }
  const amount = discount.type === 'percentage'
    ? Number(subtotal) * (discount.value / 100)
    : Math.min(Number(discount.value), Number(subtotal));
  return { discount, amount: Number(Math.max(0, amount).toFixed(2)) };
}

export function updateStoreSettings(ctx, updates = {}) {
  const data = getStoreData(ctx);
  const next = {
    ...data,
    settings: {
      ...data.settings,
      lowStockThreshold: updates.lowStockThreshold != null
        ? Math.max(0, Number(updates.lowStockThreshold) || 0)
        : data.settings.lowStockThreshold,
      orderEmail: updates.orderEmail != null ? String(updates.orderEmail).trim() : data.settings.orderEmail,
      taxRate: updates.taxRate != null ? Math.max(0, Number(updates.taxRate) || 0) : data.settings.taxRate,
      shippingFlat: updates.shippingFlat != null ? Math.max(0, Number(updates.shippingFlat) || 0) : data.settings.shippingFlat,
      freeShippingThreshold: updates.freeShippingThreshold != null
        ? Math.max(0, Number(updates.freeShippingThreshold) || 0)
        : data.settings.freeShippingThreshold
    }
  };
  ctx.writeModuleData('store', next);
  return next.settings;
}

export async function sendOrderConfirmationEmail(ctx, orderId, { force = false } = {}) {
  const data = getStoreData(ctx);
  const order = (data.orders || []).find((item) => item.id === orderId);
  if (!order || !order.customerEmail || (!force && order.confirmationEmailSentAt)) {
    return { sent: false, skipped: true };
  }
  const siteTitle = ctx.project?.siteSettings?.siteTitle || ctx.project?.name || 'Website';
  const esc = ctx.escapeHtml;
  const symbol = getStoreCurrencySymbol(ctx, order.currency);
  const rows = (order.items || []).map((item) =>
    `<tr><td style="padding:6px 0;">${esc(item.name)}${item.variantLabel ? ' — ' + esc(item.variantLabel) : ''} × ${esc(item.qty)}</td><td style="padding:6px 0; text-align:right;">${esc(symbol)}${(Number(item.price) * Number(item.qty)).toFixed(2)}</td></tr>`
  ).join('');
  const downloads = (order.items || []).filter((item) => item.digital && item.downloadUrl && (order.paymentStatus === 'paid' || order.status === 'paid' || order.status === 'completed'));
  const downloadsHtml = downloads.length
    ? `<div style="margin-top:18px; padding:14px; border:1px solid #e2e8f0; border-radius:8px;"><strong>Your downloads</strong><ul style="margin:8px 0 0; padding-left:18px;">${downloads.map((item) => `<li><a href="${esc(item.downloadUrl)}">${esc(item.name)}</a></li>`).join('')}</ul></div>`
    : '';
  const html = `
    <div style="font-family:sans-serif; max-width:560px; margin:0 auto; padding:24px;">
      <h2 style="margin:0 0 8px;">Order confirmed</h2>
      <p style="color:#475569; margin:0 0 20px;">Thanks ${esc(order.customerName)}. We have received your order from <strong>${esc(siteTitle)}</strong>.</p>
      <p style="margin:0 0 16px;"><strong>Order:</strong> ${esc(order.id)}</p>
      <table style="width:100%; border-collapse:collapse; font-size:14px;">${rows}</table>
      <div style="border-top:1px solid #e2e8f0; margin-top:12px; padding-top:12px; font-size:14px;">
        <div style="display:flex; justify-content:space-between; color:#64748b;"><span>Subtotal</span><span>${esc(symbol)}${Number(order.subtotal || order.total).toFixed(2)}</span></div>
        ${order.discountAmount ? `<div style="display:flex; justify-content:space-between; color:#16a34a;"><span>Discount ${esc(order.discountCode || '')}</span><span>−${esc(symbol)}${Number(order.discountAmount).toFixed(2)}</span></div>` : ''}
        ${order.shipping ? `<div style="display:flex; justify-content:space-between; color:#64748b;"><span>Shipping</span><span>${esc(symbol)}${Number(order.shipping).toFixed(2)}</span></div>` : ''}
        ${order.tax ? `<div style="display:flex; justify-content:space-between; color:#64748b;"><span>Tax</span><span>${esc(symbol)}${Number(order.tax).toFixed(2)}</span></div>` : ''}
        <div style="display:flex; justify-content:space-between; font-weight:700; margin-top:6px;"><span>Total</span><span>${esc(symbol)}${Number(order.total).toFixed(2)}</span></div>
      </div>
      ${downloadsHtml}
      <p style="color:#64748b; font-size:13px; margin-top:24px;">We will be in touch about fulfilment.</p>
    </div>`;
  const text = `Order ${order.id} confirmed. Total ${symbol}${Number(order.total).toFixed(2)}.`;
  const result = await ctx.sendEmail({ to: order.customerEmail, subject: `Order confirmed — ${siteTitle}`, html, text });
  const ownerEmail = data.settings?.orderEmail || ctx.getBusinessDetails?.().contactEmail || '';
  if (ownerEmail && ownerEmail !== order.customerEmail) {
    try {
      await ctx.sendEmail({ to: ownerEmail, subject: `New order — ${order.id}`, html, text });
    } catch (_) {}
  }
  order.confirmationEmailSentAt = new Date().toISOString();
  ctx.writeModuleData('store', data);
  return { sent: result.sent };
}

export function attachStripeSessionToOrder(ctx, orderId, sessionId) {
  const data = getStoreData(ctx);
  const order = (data.orders || []).find((o) => o.id === orderId);
  if (!order) throw new Error('Order not found');
  order.stripeSessionId = sessionId;
  ctx.writeModuleData('store', data);
  return order;
}

export function markOrderPaidFromStripe(ctx, { orderId = null, sessionId = null, paymentIntentId = null }) {
  const data = getStoreData(ctx);
  const order = (data.orders || []).find(
    (o) => (orderId && o.id === orderId) || (sessionId && o.stripeSessionId === sessionId)
  );
  if (!order) return null;

  if (!order.stockDeducted) {
    const products = [...(data.products || [])];
    for (const item of order.items || []) {
      if (item.digital) continue;
      const prod = products.find((p) => p.id === item.id);
      if (!prod) continue;
      const qty = Number(item.qty || 1);
      if (item.variantId) {
        const variant = (prod.variants || []).find((entry) => entry.id === item.variantId);
        if (variant) variant.stock = Math.max(0, Number(variant.stock || 0) - qty);
      } else {
        prod.stock = Math.max(0, Number(prod.stock || 0) - qty);
      }
    }
    data.products = products;
    order.stockDeducted = true;
  }

  if (order.status === 'awaiting_payment' || order.status === 'pending') {
    order.status = 'paid';
  }
  order.paymentProvider = 'stripe';
  order.paymentStatus = 'paid';
  if (sessionId && !order.stripeSessionId) order.stripeSessionId = sessionId;
  if (paymentIntentId) order.stripePaymentIntentId = paymentIntentId;
  if (!order.paidAt) order.paidAt = new Date().toISOString();

  ctx.writeModuleData('store', data);
  return order;
}

export function markOrderCancelledFromStripe(ctx, { orderId = null, sessionId = null }) {
  const data = getStoreData(ctx);
  const order = (data.orders || []).find(
    (o) => (orderId && o.id === orderId) || (sessionId && o.stripeSessionId === sessionId)
  );
  if (!order || order.paymentStatus === 'paid') return order || null;
  order.status = 'cancelled';
  order.paymentStatus = 'expired';
  ctx.writeModuleData('store', data);
  return order;
}

export function markOrderRefundedFromStripe(ctx, { orderId = null, paymentIntentId = null, refundId = null }) {
  const data = getStoreData(ctx);
  const order = (data.orders || []).find(
    (o) => (orderId && o.id === orderId) || (paymentIntentId && o.stripePaymentIntentId === paymentIntentId)
  );
  if (!order) return null;
  order.status = 'refunded';
  order.paymentStatus = 'refunded';
  if (refundId) order.stripeRefundId = refundId;
  order.refundedAt = new Date().toISOString();
  ctx.writeModuleData('store', data);
  return order;
}

export function addReview(ctx, { productId, name, rating, comment }) {
  const data = getStoreData(ctx);
  const product = (data.products || []).find((item) => item.id === productId);
  if (!product) throw new Error('Product not found');
  const cleanName = String(name || '').trim();
  const cleanComment = String(comment || '').trim();
  if (!cleanName || !cleanComment) throw new Error('Name and review are required');
  const review = normalizeReview({
    id: 'rev-' + Date.now(),
    productId,
    name: cleanName,
    rating,
    comment: cleanComment,
    approved: false,
    createdAt: new Date().toISOString()
  });
  data.reviews = [review, ...(data.reviews || [])];
  ctx.writeModuleData('store', data);
  return review;
}

export function listApprovedReviews(ctx, productId) {
  const data = getStoreData(ctx);
  return (data.reviews || []).filter((review) => review.productId === productId && review.approved);
}

export function getReviewStats(ctx, productId) {
  const reviews = listApprovedReviews(ctx, productId);
  if (!reviews.length) return { count: 0, average: 0 };
  const average = reviews.reduce((sum, review) => sum + Number(review.rating || 0), 0) / reviews.length;
  return { count: reviews.length, average: Number(average.toFixed(1)) };
}

export function updateReviewApproval(ctx, id, approved) {
  const data = getStoreData(ctx);
  const review = (data.reviews || []).find((item) => item.id === id);
  if (!review) throw new Error('Review not found');
  review.approved = Boolean(approved);
  ctx.writeModuleData('store', data);
  return review;
}

export function deleteReview(ctx, id) {
  const data = getStoreData(ctx);
  ctx.writeModuleData('store', { ...data, reviews: (data.reviews || []).filter((review) => review.id !== id) });
  return { deleted: id };
}

export function updateOrderStatus(ctx, orderId, status) {
  const data = getStoreData(ctx);
  const order = (data.orders || []).find((o) => o.id === orderId);
  if (!order) throw new Error('Order not found');
  order.status = status;
  ctx.writeModuleData('store', data);
  return order;
}
