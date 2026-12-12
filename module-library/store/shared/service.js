export function getStoreData(ctx) {
  return ctx.readModuleData('store', { storeEyebrow: 'Catalogue', storeTitle: 'Store', storeDescription: '', products: [], orders: [] });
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

  const record = {
    id,
    name: String(input.name || 'Untitled Product').trim(),
    slug,
    price: Number(input.price ?? existing.price ?? 0),
    stock: Number(input.stock ?? existing.stock ?? 0),
    category: String(input.category || 'General').trim(),
    description: String(input.description || ''),
    productImage: input.productImage ?? existing.productImage ?? { url: '', alt: '' }
  };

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

export function createOrder(ctx, { customerName, customerEmail, items }) {
  const data = getStoreData(ctx);
  if (!customerName || !customerEmail || !Array.isArray(items) || !items.length) {
    throw new Error('Customer name, email, and at least one item are required');
  }

  const products = [...(data.products || [])];
  let total = 0;
  const orderItems = [];

  for (const item of items) {
    const prod = products.find((p) => p.id === item.id);
    const qty = Math.max(1, Number(item.qty || 1));
    if (!prod) throw new Error(`Product "${item.id}" not found`);
    if (prod.stock < qty) throw new Error(`Insufficient stock for "${prod.name}"`);
    prod.stock -= qty;
    total += prod.price * qty;
    orderItems.push({ id: prod.id, name: prod.name, price: prod.price, qty });
  }

  const order = {
    id: 'ord-' + Date.now(),
    createdAt: new Date().toISOString(),
    status: 'pending',
    customerName: String(customerName).trim(),
    customerEmail: String(customerEmail).trim(),
    items: orderItems,
    total
  };

  data.products = products;
  data.orders = [order, ...(data.orders || [])];
  ctx.writeModuleData('store', data);
  return order;
}

export function updateOrderStatus(ctx, orderId, status) {
  const data = getStoreData(ctx);
  const order = (data.orders || []).find((o) => o.id === orderId);
  if (!order) throw new Error('Order not found');
  order.status = status;
  ctx.writeModuleData('store', data);
  return order;
}
