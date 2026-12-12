export function getNewsletterData(ctx) {
  return ctx.readModuleData('newsletter', { settings: {}, subscribers: [], dispatches: [] });
}

export function saveNewsletterSettings(ctx, settings) {
  const data = getNewsletterData(ctx);
  data.settings = { ...data.settings, ...settings };
  return ctx.writeModuleData('newsletter', data);
}

export function subscribeEmail(ctx, { email, name = '' }) {
  const clean = String(email || '').trim().toLowerCase();
  if (!clean || !clean.includes('@')) throw new Error('A valid email address is required');

  const data = getNewsletterData(ctx);
  const existing = (data.subscribers || []).find((s) => s.email === clean);
  if (existing) return existing;

  const sub = {
    id: 'sub-' + Date.now(),
    email: clean,
    name: String(name || '').trim(),
    subscribedAt: new Date().toISOString()
  };
  data.subscribers = [sub, ...(data.subscribers || [])];
  ctx.writeModuleData('newsletter', data);
  return sub;
}

export function deleteSubscriber(ctx, id) {
  const data = getNewsletterData(ctx);
  data.subscribers = (data.subscribers || []).filter((s) => s.id !== id);
  ctx.writeModuleData('newsletter', data);
  return { deleted: id };
}

export function publishDispatch(ctx, { subject, body }) {
  if (!subject || !body) throw new Error('Subject and body are required');
  const data = getNewsletterData(ctx);
  const disp = {
    id: 'disp-' + Date.now(),
    subject: String(subject).trim(),
    body: String(body).trim(),
    publishedAt: new Date().toISOString()
  };
  data.dispatches = [disp, ...(data.dispatches || [])];
  ctx.writeModuleData('newsletter', data);
  return disp;
}
