const DEFAULT_SETTINGS = {
  lowStockThreshold: 5,
  orderEmail: '',
  taxRate: 0,
  shippingFlat: 0,
  freeShippingThreshold: 0
};

function safeJsonParse(raw, fallback) {
  if (raw == null || raw === '') return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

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
    id: product?.id || 'prod-' + Date.now(),
    name: String(product?.name || 'Untitled Product').trim(),
    slug: String(product?.slug || product?.name || product?.id || '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, ''),
    sku: String(product?.sku || '').trim(),
    price: Number(product?.price ?? 0),
    stock: Math.max(0, Number(product?.stock ?? 0)),
    category: String(product?.category || 'General').trim(),
    description: String(product?.description || ''),
    digital: product?.digital === true,
    downloadUrl: String(product?.downloadUrl || ''),
    variants: (Array.isArray(product?.variants) ? product.variants : []).map((variant, index) => ({
      id: variant?.id || 'var-' + (index + 1),
      label: String(variant?.label || ''),
      sku: String(variant?.sku || ''),
      price: Number(variant?.price ?? product?.price ?? 0),
      stock: Math.max(0, Number(variant?.stock ?? product?.stock ?? 0))
    })),
    productImage:
      product?.productImage && typeof product.productImage === 'object'
        ? { url: String(product.productImage.url || ''), alt: String(product.productImage.alt || '') }
        : { url: '', alt: '' }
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

function normalizeSettings(settings) {
  return {
    ...DEFAULT_SETTINGS,
    ...(settings && typeof settings === 'object' ? settings : {}),
    lowStockThreshold: Math.max(0, Number(settings?.lowStockThreshold ?? DEFAULT_SETTINGS.lowStockThreshold) || 0),
    orderEmail: String(settings?.orderEmail ?? DEFAULT_SETTINGS.orderEmail).trim(),
    taxRate: Math.max(0, Number(settings?.taxRate ?? DEFAULT_SETTINGS.taxRate) || 0),
    shippingFlat: Math.max(0, Number(settings?.shippingFlat ?? DEFAULT_SETTINGS.shippingFlat) || 0),
    freeShippingThreshold: Math.max(
      0,
      Number(settings?.freeShippingThreshold ?? DEFAULT_SETTINGS.freeShippingThreshold) || 0
    )
  };
}

function runTransaction(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {}
    throw err;
  }
}

function rowToProduct(row) {
  if (!row) return null;
  return normalizeProduct({
    id: row.id,
    name: row.name,
    slug: row.slug,
    sku: row.sku,
    price: row.price,
    stock: row.stock,
    category: row.category,
    description: row.description,
    digital: Boolean(row.digital),
    downloadUrl: row.download_url,
    variants: safeJsonParse(row.variants_json, []),
    productImage: safeJsonParse(row.product_image_json, { url: '', alt: '' })
  });
}

function rowToOrder(row) {
  if (!row) return null;
  const order = {
    id: row.id,
    createdAt: row.created_at,
    status: row.status,
    paymentProvider: row.payment_provider,
    paymentStatus: row.payment_status,
    currency: row.currency,
    stockDeducted: Boolean(row.stock_deducted),
    stripeSessionId: row.stripe_session_id || null,
    stripePaymentIntentId: row.stripe_payment_intent_id || null,
    stripeRefundId: row.stripe_refund_id || null,
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    customerPhone: row.customer_phone || '',
    shippingAddress: safeJsonParse(row.shipping_address_json, null),
    notes: row.notes || '',
    items: safeJsonParse(row.items_json, []),
    subtotal: Number(row.subtotal || 0),
    discountCode: row.discount_code || '',
    discountAmount: Number(row.discount_amount || 0),
    shipping: Number(row.shipping || 0),
    tax: Number(row.tax || 0),
    hasDigitalItems: Boolean(row.has_digital_items),
    total: Number(row.total || 0)
  };
  if (row.paid_at) order.paidAt = row.paid_at;
  if (row.refunded_at) order.refundedAt = row.refunded_at;
  if (row.confirmation_email_sent_at) order.confirmationEmailSentAt = row.confirmation_email_sent_at;
  return order;
}

function rowToDiscount(row) {
  if (!row) return null;
  return normalizeDiscount({
    id: row.id,
    code: row.code,
    type: row.type,
    value: row.value,
    active: Boolean(row.active),
    minSubtotal: row.min_subtotal,
    expiresAt: row.expires_at,
    usageLimit: row.usage_limit,
    usedCount: row.used_count
  });
}

function rowToReview(row) {
  if (!row) return null;
  return normalizeReview({
    id: row.id,
    productId: row.product_id,
    name: row.name,
    rating: row.rating,
    comment: row.comment,
    approved: Boolean(row.approved),
    createdAt: row.created_at
  });
}

function getMetaValue(db, key, fallback) {
  const row = db.prepare('SELECT value FROM store_meta WHERE key = ?').get(key);
  return row ? row.value : fallback;
}

function setMetaValue(db, key, value) {
  db.prepare(
    'INSERT INTO store_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  ).run(key, String(value));
}

function insertProductRow(db, prod, sortOrder, now) {
  db.prepare(
    `INSERT OR REPLACE INTO store_products (
      id, name, slug, sku, price, stock, category, description,
      digital, download_url, variants_json, product_image_json,
      sort_order, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    prod.id,
    prod.name,
    prod.slug,
    prod.sku,
    prod.price,
    prod.stock,
    prod.category,
    prod.description,
    prod.digital ? 1 : 0,
    prod.downloadUrl,
    JSON.stringify(prod.variants || []),
    JSON.stringify(prod.productImage || { url: '', alt: '' }),
    sortOrder,
    now,
    now
  );
}

function insertOrderRow(db, order) {
  db.prepare(
    `INSERT OR REPLACE INTO store_orders (
      id, created_at, status, payment_provider, payment_status, currency,
      stock_deducted, stripe_session_id, stripe_payment_intent_id, stripe_refund_id,
      customer_name, customer_email, customer_phone, shipping_address_json, notes,
      items_json, subtotal, discount_code, discount_amount, shipping, tax,
      has_digital_items, total, paid_at, refunded_at, confirmation_email_sent_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    order.id,
    order.createdAt || new Date().toISOString(),
    order.status || 'pending',
    order.paymentProvider || 'manual',
    order.paymentStatus || 'manual',
    order.currency || 'gbp',
    order.stockDeducted ? 1 : 0,
    order.stripeSessionId || null,
    order.stripePaymentIntentId || null,
    order.stripeRefundId || null,
    order.customerName || '',
    order.customerEmail || '',
    order.customerPhone || '',
    order.shippingAddress ? JSON.stringify(order.shippingAddress) : null,
    order.notes || '',
    JSON.stringify(order.items || []),
    Number(order.subtotal || 0),
    order.discountCode || '',
    Number(order.discountAmount || 0),
    Number(order.shipping || 0),
    Number(order.tax || 0),
    order.hasDigitalItems ? 1 : 0,
    Number(order.total || 0),
    order.paidAt || null,
    order.refundedAt || null,
    order.confirmationEmailSentAt || null
  );
}

function insertDiscountRow(db, discount) {
  db.prepare(
    `INSERT OR REPLACE INTO store_discounts (
      id, code, type, value, active, min_subtotal, expires_at, usage_limit, used_count
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    discount.id,
    discount.code,
    discount.type,
    discount.value,
    discount.active ? 1 : 0,
    discount.minSubtotal,
    discount.expiresAt,
    discount.usageLimit,
    discount.usedCount
  );
}

function insertReviewRow(db, review) {
  db.prepare(
    `INSERT OR REPLACE INTO store_reviews (
      id, product_id, name, rating, comment, approved, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    review.id,
    review.productId,
    review.name,
    review.rating,
    review.comment,
    review.approved ? 1 : 0,
    review.createdAt
  );
}

export function ensureStoreTables(ctx) {
  const db = ctx.db;
  db.exec(`
    CREATE TABLE IF NOT EXISTS store_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS store_products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT NOT NULL,
      sku TEXT NOT NULL DEFAULT '',
      price REAL NOT NULL DEFAULT 0,
      stock INTEGER NOT NULL DEFAULT 0,
      category TEXT NOT NULL DEFAULT 'General',
      description TEXT NOT NULL DEFAULT '',
      digital INTEGER NOT NULL DEFAULT 0,
      download_url TEXT NOT NULL DEFAULT '',
      variants_json TEXT NOT NULL DEFAULT '[]',
      product_image_json TEXT NOT NULL DEFAULT '{}',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS store_orders (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      status TEXT NOT NULL,
      payment_provider TEXT NOT NULL,
      payment_status TEXT NOT NULL,
      currency TEXT NOT NULL,
      stock_deducted INTEGER NOT NULL DEFAULT 0,
      stripe_session_id TEXT,
      stripe_payment_intent_id TEXT,
      stripe_refund_id TEXT,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      customer_phone TEXT NOT NULL DEFAULT '',
      shipping_address_json TEXT,
      notes TEXT NOT NULL DEFAULT '',
      items_json TEXT NOT NULL DEFAULT '[]',
      subtotal REAL NOT NULL DEFAULT 0,
      discount_code TEXT NOT NULL DEFAULT '',
      discount_amount REAL NOT NULL DEFAULT 0,
      shipping REAL NOT NULL DEFAULT 0,
      tax REAL NOT NULL DEFAULT 0,
      has_digital_items INTEGER NOT NULL DEFAULT 0,
      total REAL NOT NULL DEFAULT 0,
      paid_at TEXT,
      refunded_at TEXT,
      confirmation_email_sent_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_store_orders_session ON store_orders(stripe_session_id);
    CREATE INDEX IF NOT EXISTS idx_store_orders_pi ON store_orders(stripe_payment_intent_id);
    CREATE INDEX IF NOT EXISTS idx_store_orders_created ON store_orders(created_at DESC);
    CREATE TABLE IF NOT EXISTS store_discounts (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      type TEXT NOT NULL DEFAULT 'percentage',
      value REAL NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      min_subtotal REAL NOT NULL DEFAULT 0,
      expires_at TEXT NOT NULL DEFAULT '',
      usage_limit INTEGER NOT NULL DEFAULT 0,
      used_count INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS store_reviews (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL,
      name TEXT NOT NULL,
      rating INTEGER NOT NULL DEFAULT 5,
      comment TEXT NOT NULL,
      approved INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_store_reviews_product ON store_reviews(product_id, approved);
  `);

  const migrated = getMetaValue(db, 'migrated_from_json', '');
  if (migrated === '1') return;

  runTransaction(db, () => {
    if (getMetaValue(db, 'migrated_from_json', '') === '1') return;
    const seed = typeof ctx.readModuleData === 'function' ? ctx.readModuleData('store', null) : null;
    const now = new Date().toISOString();

    setMetaValue(db, 'storeEyebrow', seed?.storeEyebrow ?? 'Catalogue');
    setMetaValue(db, 'storeTitle', seed?.storeTitle ?? 'Store');
    setMetaValue(db, 'storeDescription', seed?.storeDescription ?? '');
    setMetaValue(db, 'settings', JSON.stringify(normalizeSettings(seed?.settings)));

    if (seed && typeof seed === 'object') {
      (seed.products || []).forEach((item, index) => {
        insertProductRow(db, normalizeProduct(item), index, now);
      });
      (seed.orders || []).forEach((order) => {
        if (order?.id) insertOrderRow(db, order);
      });
      (seed.discounts || []).forEach((discount) => {
        const norm = normalizeDiscount(discount);
        if (norm.code) insertDiscountRow(db, norm);
      });
      (seed.reviews || []).forEach((review) => {
        const norm = normalizeReview(review);
        if (norm.productId && norm.name) insertReviewRow(db, norm);
      });
    }

    setMetaValue(db, 'migrated_from_json', '1');
  });
}

function getSettingsRow(db) {
  return normalizeSettings(safeJsonParse(getMetaValue(db, 'settings', '{}'), {}));
}

function validateDiscountRow(db, code, subtotal = 0) {
  const clean = String(code || '').trim().toUpperCase();
  if (!clean) return { discount: null, amount: 0 };
  const row = db.prepare('SELECT * FROM store_discounts WHERE code = ?').get(clean);
  const discount = rowToDiscount(row);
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
  const amount =
    discount.type === 'percentage'
      ? Number(subtotal) * (discount.value / 100)
      : Math.min(Number(discount.value), Number(subtotal));
  return { discount, amount: Number(Math.max(0, amount).toFixed(2)) };
}

export function getStoreData(ctx) {
  ensureStoreTables(ctx);
  const db = ctx.db;
  const products = db
    .prepare('SELECT * FROM store_products ORDER BY sort_order ASC, rowid ASC')
    .all()
    .map(rowToProduct);
  const orders = db
    .prepare('SELECT * FROM store_orders ORDER BY created_at DESC, rowid DESC')
    .all()
    .map(rowToOrder);
  const discounts = db
    .prepare('SELECT * FROM store_discounts ORDER BY rowid ASC')
    .all()
    .map(rowToDiscount);
  const reviews = db
    .prepare('SELECT * FROM store_reviews ORDER BY created_at DESC, rowid DESC')
    .all()
    .map(rowToReview);

  return {
    storeEyebrow: getMetaValue(db, 'storeEyebrow', 'Catalogue'),
    storeTitle: getMetaValue(db, 'storeTitle', 'Store'),
    storeDescription: getMetaValue(db, 'storeDescription', ''),
    products,
    orders,
    discounts,
    reviews,
    settings: getSettingsRow(db)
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
  ensureStoreTables(ctx);
  const db = ctx.db;
  const id = input.id || 'prod-' + Date.now();
  const existingRow = db.prepare('SELECT * FROM store_products WHERE id = ?').get(id);
  const existing = existingRow ? rowToProduct(existingRow) : {};
  const slug = String(input.slug || input.name || id)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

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
    downloadUrl:
      input.downloadUrl !== undefined ? String(input.downloadUrl || '') : String(existing.downloadUrl || ''),
    variants: Array.isArray(input.variants) ? input.variants : existing.variants || [],
    productImage: input.productImage ?? existing.productImage ?? { url: '', alt: '' }
  });

  const now = new Date().toISOString();
  const sortOrder = existingRow
    ? existingRow.sort_order
    : Number(db.prepare('SELECT COALESCE(MAX(sort_order), -1) + 1 AS next FROM store_products').get()?.next || 0);
  const createdAt = existingRow ? existingRow.created_at : now;

  db.prepare(
    `INSERT INTO store_products (
      id, name, slug, sku, price, stock, category, description,
      digital, download_url, variants_json, product_image_json,
      sort_order, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      slug = excluded.slug,
      sku = excluded.sku,
      price = excluded.price,
      stock = excluded.stock,
      category = excluded.category,
      description = excluded.description,
      digital = excluded.digital,
      download_url = excluded.download_url,
      variants_json = excluded.variants_json,
      product_image_json = excluded.product_image_json,
      updated_at = excluded.updated_at`
  ).run(
    record.id,
    record.name,
    record.slug,
    record.sku,
    record.price,
    record.stock,
    record.category,
    record.description,
    record.digital ? 1 : 0,
    record.downloadUrl,
    JSON.stringify(record.variants || []),
    JSON.stringify(record.productImage || { url: '', alt: '' }),
    sortOrder,
    createdAt,
    now
  );

  return record;
}

export function deleteProduct(ctx, id) {
  ensureStoreTables(ctx);
  ctx.db.prepare('DELETE FROM store_products WHERE id = ?').run(id);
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
  ensureStoreTables(ctx);
  if (!customerName || !customerEmail || !Array.isArray(items) || !items.length) {
    throw new Error('Customer name, email, and at least one item are required');
  }

  const db = ctx.db;
  return runTransaction(db, () => {
    const productCache = new Map();
    const modifiedProductIds = new Set();
    let subtotalRaw = 0;
    const orderItems = [];
    let hasPhysicalItems = false;
    let hasDigitalItems = false;

    for (const item of items) {
      let prod = productCache.get(item.id);
      if (!prod) {
        const row = db.prepare('SELECT * FROM store_products WHERE id = ?').get(item.id);
        if (!row) throw new Error(`Product "${item.id}" not found`);
        prod = rowToProduct(row);
        productCache.set(item.id, prod);
      }

      const qty = Math.max(1, Number(item.qty || 1));
      const variant =
        item.variantId && Array.isArray(prod.variants)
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
          modifiedProductIds.add(prod.id);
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
      const validation = validateDiscountRow(db, discountCode, subtotal);
      appliedDiscount = validation.discount;
      discountAmount = validation.amount;
      db.prepare('UPDATE store_discounts SET used_count = used_count + 1 WHERE id = ?').run(appliedDiscount.id);
    }

    const now = new Date().toISOString();
    const updateProdStmt = db.prepare(
      'UPDATE store_products SET stock = ?, variants_json = ?, updated_at = ? WHERE id = ?'
    );
    for (const prodId of modifiedProductIds) {
      const prod = productCache.get(prodId);
      updateProdStmt.run(prod.stock, JSON.stringify(prod.variants || []), now, prod.id);
    }

    const settings = getSettingsRow(db);
    const shippingFlat = Number(settings.shippingFlat || 0);
    const freeThreshold = Number(settings.freeShippingThreshold || 0);
    const shipping = hasPhysicalItems && !(freeThreshold > 0 && subtotal >= freeThreshold) ? shippingFlat : 0;
    const taxRate = Number(settings.taxRate || 0);
    const tax = Number(((Math.max(0, subtotal - discountAmount) * taxRate) / 100).toFixed(2));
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
      createdAt: now,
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

    insertOrderRow(db, order);
    return order;
  });
}

export function upsertDiscount(ctx, input) {
  ensureStoreTables(ctx);
  const db = ctx.db;
  const id = input.id || 'disc-' + Date.now();
  const existingRow = db.prepare('SELECT * FROM store_discounts WHERE id = ?').get(id);
  const existing = existingRow ? rowToDiscount(existingRow) : {};

  const record = normalizeDiscount({
    ...existing,
    id,
    code: String(input.code || existing.code || '').trim(),
    type: input.type === 'fixed' ? 'fixed' : input.type || existing.type || 'percentage',
    value: input.value ?? existing.value,
    active: input.active !== undefined ? Boolean(input.active) : existing.active !== false,
    minSubtotal: input.minSubtotal ?? existing.minSubtotal,
    expiresAt: input.expiresAt ?? existing.expiresAt,
    usageLimit: input.usageLimit ?? existing.usageLimit,
    usedCount: existing.usedCount || 0
  });
  if (!record.code) throw new Error('Discount code is required');

  const conflict = db
    .prepare('SELECT id FROM store_discounts WHERE code = ? AND id != ?')
    .get(record.code, record.id);
  if (conflict) throw new Error(`Discount code "${record.code}" already exists`);

  insertDiscountRow(db, record);
  return record;
}

export function deleteDiscount(ctx, id) {
  ensureStoreTables(ctx);
  ctx.db.prepare('DELETE FROM store_discounts WHERE id = ?').run(id);
  return { deleted: id };
}

export function findValidDiscount(ctx, code, subtotal = 0) {
  ensureStoreTables(ctx);
  return validateDiscountRow(ctx.db, code, subtotal);
}

export function updateStoreSettings(ctx, updates = {}) {
  ensureStoreTables(ctx);
  const db = ctx.db;
  const current = getSettingsRow(db);
  const next = normalizeSettings({
    ...current,
    lowStockThreshold:
      updates.lowStockThreshold != null
        ? Math.max(0, Number(updates.lowStockThreshold) || 0)
        : current.lowStockThreshold,
    orderEmail: updates.orderEmail != null ? String(updates.orderEmail).trim() : current.orderEmail,
    taxRate: updates.taxRate != null ? Math.max(0, Number(updates.taxRate) || 0) : current.taxRate,
    shippingFlat: updates.shippingFlat != null ? Math.max(0, Number(updates.shippingFlat) || 0) : current.shippingFlat,
    freeShippingThreshold:
      updates.freeShippingThreshold != null
        ? Math.max(0, Number(updates.freeShippingThreshold) || 0)
        : current.freeShippingThreshold
  });
  setMetaValue(db, 'settings', JSON.stringify(next));
  return next;
}

export async function sendOrderConfirmationEmail(ctx, orderId, { force = false } = {}) {
  ensureStoreTables(ctx);
  const db = ctx.db;
  const row = db.prepare('SELECT * FROM store_orders WHERE id = ?').get(orderId);
  const order = rowToOrder(row);
  if (!order || !order.customerEmail || (!force && order.confirmationEmailSentAt)) {
    return { sent: false, skipped: true };
  }
  const settings = getSettingsRow(db);
  const siteTitle = ctx.project?.siteSettings?.siteTitle || ctx.project?.name || 'Website';
  const esc = ctx.escapeHtml;
  const symbol = getStoreCurrencySymbol(ctx, order.currency);
  const rows = (order.items || [])
    .map(
      (item) =>
        `<tr><td style="padding:6px 0;">${esc(item.name)}${item.variantLabel ? ' — ' + esc(item.variantLabel) : ''} × ${esc(item.qty)}</td><td style="padding:6px 0; text-align:right;">${esc(symbol)}${(Number(item.price) * Number(item.qty)).toFixed(2)}</td></tr>`
    )
    .join('');
  const downloads = (order.items || []).filter(
    (item) =>
      item.digital &&
      item.downloadUrl &&
      (order.paymentStatus === 'paid' || order.status === 'paid' || order.status === 'completed')
  );
  const downloadsHtml = downloads.length
    ? `<div style="margin-top:18px; padding:14px; border:1px solid #e2e8f0; border-radius:8px;"><strong>Your downloads</strong><ul style="margin:8px 0 0; padding-left:18px;">${downloads
        .map((item) => `<li><a href="${esc(item.downloadUrl)}">${esc(item.name)}</a></li>`)
        .join('')}</ul></div>`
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
  const ownerEmail = settings.orderEmail || ctx.getBusinessDetails?.().contactEmail || '';
  if (ownerEmail && ownerEmail !== order.customerEmail) {
    try {
      await ctx.sendEmail({ to: ownerEmail, subject: `New order — ${order.id}`, html, text });
    } catch (_) {}
  }
  const sentAt = new Date().toISOString();
  db.prepare('UPDATE store_orders SET confirmation_email_sent_at = ? WHERE id = ?').run(sentAt, order.id);
  return { sent: result.sent };
}

export function attachStripeSessionToOrder(ctx, orderId, sessionId) {
  ensureStoreTables(ctx);
  const db = ctx.db;
  const row = db.prepare('SELECT * FROM store_orders WHERE id = ?').get(orderId);
  if (!row) throw new Error('Order not found');
  db.prepare('UPDATE store_orders SET stripe_session_id = ? WHERE id = ?').run(sessionId, orderId);
  return rowToOrder(db.prepare('SELECT * FROM store_orders WHERE id = ?').get(orderId));
}

function findOrderRow(db, { orderId = null, sessionId = null, paymentIntentId = null }) {
  if (orderId) {
    const byId = db.prepare('SELECT * FROM store_orders WHERE id = ?').get(orderId);
    if (byId) return byId;
  }
  if (sessionId) {
    const bySession = db.prepare('SELECT * FROM store_orders WHERE stripe_session_id = ?').get(sessionId);
    if (bySession) return bySession;
  }
  if (paymentIntentId) {
    const byPi = db.prepare('SELECT * FROM store_orders WHERE stripe_payment_intent_id = ?').get(paymentIntentId);
    if (byPi) return byPi;
  }
  return null;
}

export function markOrderPaidFromStripe(ctx, { orderId = null, sessionId = null, paymentIntentId = null }) {
  ensureStoreTables(ctx);
  const db = ctx.db;
  return runTransaction(db, () => {
    const row = findOrderRow(db, { orderId, sessionId });
    if (!row) return null;
    const order = rowToOrder(row);
    const now = new Date().toISOString();

    if (!order.stockDeducted) {
      const updateProdStmt = db.prepare(
        'UPDATE store_products SET stock = ?, variants_json = ?, updated_at = ? WHERE id = ?'
      );
      for (const item of order.items || []) {
        if (item.digital) continue;
        const prodRow = db.prepare('SELECT * FROM store_products WHERE id = ?').get(item.id);
        if (!prodRow) continue;
        const prod = rowToProduct(prodRow);
        const qty = Number(item.qty || 1);
        if (item.variantId) {
          const variant = (prod.variants || []).find((entry) => entry.id === item.variantId);
          if (variant) variant.stock = Math.max(0, Number(variant.stock || 0) - qty);
        } else {
          prod.stock = Math.max(0, Number(prod.stock || 0) - qty);
        }
        updateProdStmt.run(prod.stock, JSON.stringify(prod.variants || []), now, prod.id);
      }
      order.stockDeducted = true;
    }

    const nextStatus =
      order.status === 'awaiting_payment' || order.status === 'pending' ? 'paid' : order.status;
    const nextSessionId = order.stripeSessionId || sessionId || null;
    const nextPi = paymentIntentId || order.stripePaymentIntentId || null;
    const nextPaidAt = order.paidAt || now;

    db.prepare(
      `UPDATE store_orders
       SET status = ?, payment_provider = 'stripe', payment_status = 'paid',
           stock_deducted = ?, stripe_session_id = ?, stripe_payment_intent_id = ?, paid_at = ?
       WHERE id = ?`
    ).run(nextStatus, order.stockDeducted ? 1 : 0, nextSessionId, nextPi, nextPaidAt, order.id);

    return rowToOrder(db.prepare('SELECT * FROM store_orders WHERE id = ?').get(order.id));
  });
}

export function markOrderCancelledFromStripe(ctx, { orderId = null, sessionId = null }) {
  ensureStoreTables(ctx);
  const db = ctx.db;
  const row = findOrderRow(db, { orderId, sessionId });
  if (!row) return null;
  const order = rowToOrder(row);
  if (order.paymentStatus === 'paid') return order;
  db.prepare(`UPDATE store_orders SET status = 'cancelled', payment_status = 'expired' WHERE id = ?`).run(order.id);
  return rowToOrder(db.prepare('SELECT * FROM store_orders WHERE id = ?').get(order.id));
}

export function markOrderRefundedFromStripe(ctx, { orderId = null, paymentIntentId = null, refundId = null }) {
  ensureStoreTables(ctx);
  const db = ctx.db;
  const row = findOrderRow(db, { orderId, paymentIntentId });
  if (!row) return null;
  const order = rowToOrder(row);
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE store_orders
     SET status = 'refunded', payment_status = 'refunded',
         stripe_refund_id = COALESCE(?, stripe_refund_id), refunded_at = ?
     WHERE id = ?`
  ).run(refundId || null, now, order.id);
  return rowToOrder(db.prepare('SELECT * FROM store_orders WHERE id = ?').get(order.id));
}

export function addReview(ctx, { productId, name, rating, comment }) {
  ensureStoreTables(ctx);
  const db = ctx.db;
  const product = db.prepare('SELECT id FROM store_products WHERE id = ?').get(productId);
  if (!product) throw new Error('Product not found');
  const cleanName = String(name || '').trim();
  const cleanComment = String(comment || '').trim();
  if (!cleanName || !cleanComment) throw new Error('Name and review are required');
  const review = normalizeReview({
    id: 'rev-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
    productId,
    name: cleanName,
    rating,
    comment: cleanComment,
    approved: false,
    createdAt: new Date().toISOString()
  });
  insertReviewRow(db, review);
  return review;
}

export function listApprovedReviews(ctx, productId) {
  ensureStoreTables(ctx);
  return ctx.db
    .prepare('SELECT * FROM store_reviews WHERE product_id = ? AND approved = 1 ORDER BY created_at DESC, rowid DESC')
    .all(productId)
    .map(rowToReview);
}

export function getReviewStats(ctx, productId) {
  const reviews = listApprovedReviews(ctx, productId);
  if (!reviews.length) return { count: 0, average: 0 };
  const average = reviews.reduce((sum, review) => sum + Number(review.rating || 0), 0) / reviews.length;
  return { count: reviews.length, average: Number(average.toFixed(1)) };
}

export function updateReviewApproval(ctx, id, approved) {
  ensureStoreTables(ctx);
  const db = ctx.db;
  const row = db.prepare('SELECT * FROM store_reviews WHERE id = ?').get(id);
  if (!row) throw new Error('Review not found');
  db.prepare('UPDATE store_reviews SET approved = ? WHERE id = ?').run(approved ? 1 : 0, id);
  return rowToReview(db.prepare('SELECT * FROM store_reviews WHERE id = ?').get(id));
}

export function deleteReview(ctx, id) {
  ensureStoreTables(ctx);
  ctx.db.prepare('DELETE FROM store_reviews WHERE id = ?').run(id);
  return { deleted: id };
}

export function updateOrderStatus(ctx, orderId, status) {
  ensureStoreTables(ctx);
  const db = ctx.db;
  const row = db.prepare('SELECT * FROM store_orders WHERE id = ?').get(orderId);
  if (!row) throw new Error('Order not found');
  db.prepare('UPDATE store_orders SET status = ? WHERE id = ?').run(status, orderId);
  return rowToOrder(db.prepare('SELECT * FROM store_orders WHERE id = ?').get(orderId));
}
