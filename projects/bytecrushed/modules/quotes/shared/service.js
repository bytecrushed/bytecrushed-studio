export function getQuotesData(ctx) {
  return ctx.readModuleData('quotes', { settings: { baseFee: 0, options: [] }, requests: [] });
}

export function saveQuotesSettings(ctx, settings) {
  const data = getQuotesData(ctx);
  data.settings = { ...data.settings, ...settings };
  return ctx.writeModuleData('quotes', data);
}

export function submitQuoteRequest(ctx, { name, email, selectedIds = [], notes = '' }) {
  if (!name || !email) throw new Error('Name and email are required');
  const data = getQuotesData(ctx);
  const options = data.settings?.options || [];
  const chosen = options.filter((o) => selectedIds.includes(o.id));
  const estimate = Number(data.settings?.baseFee || 0) + chosen.reduce((s, o) => s + Number(o.price || 0), 0);

  const req = {
    id: 'qt-' + Date.now(),
    createdAt: new Date().toISOString(),
    status: 'new',
    name: String(name).trim(),
    email: String(email).trim(),
    selectedOptions: chosen.map((o) => ({ id: o.id, label: o.label, price: o.price })),
    estimate,
    notes: String(notes || '')
  };

  data.requests = [req, ...(data.requests || [])];
  ctx.writeModuleData('quotes', data);
  return req;
}

export function updateQuoteStatus(ctx, id, status) {
  const data = getQuotesData(ctx);
  const item = (data.requests || []).find((r) => r.id === id);
  if (!item) throw new Error('Quote request not found');
  item.status = status;
  ctx.writeModuleData('quotes', data);
  return item;
}
