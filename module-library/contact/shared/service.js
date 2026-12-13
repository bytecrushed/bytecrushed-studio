export function getContactData(ctx) {
  const data = ctx.readModuleData('contact', { settings: {}, submissions: [] });
  const biz = typeof ctx.getBusinessDetails === 'function' ? ctx.getBusinessDetails() : null;
  if (!biz) return data;
  return {
    ...data,
    settings: {
      ...(data.settings || {}),
      contactEmail: biz.contactEmail || data.settings?.contactEmail || '',
      contactPhone: biz.contactPhone || data.settings?.contactPhone || '',
      address: biz.address || data.settings?.address || '',
      openingHours: biz.openingHours || data.settings?.openingHours || ''
    }
  };
}

export function updateContactSettings(ctx, settings) {
  const data = getContactData(ctx);
  data.settings = { ...data.settings, ...settings };
  return ctx.writeModuleData('contact', data);
}

export function addSubmission(ctx, payload) {
  const data = getContactData(ctx);
  const fields = data.settings?.fields || [];
  for (const field of fields) {
    if (field.required && !String(payload[field.name] || '').trim()) {
      throw new Error(`${field.label} is required`);
    }
  }
  const submission = {
    id: 'sub-' + Date.now(),
    createdAt: new Date().toISOString(),
    status: 'new',
    name: String(payload.name || ''),
    email: String(payload.email || ''),
    subject: String(payload.subject || ''),
    message: String(payload.message || '')
  };
  data.submissions = [submission, ...(data.submissions || [])];
  ctx.writeModuleData('contact', data);
  return submission;
}

export function deleteSubmission(ctx, id) {
  const data = getContactData(ctx);
  data.submissions = (data.submissions || []).filter((s) => s.id !== id);
  ctx.writeModuleData('contact', data);
  return { deleted: id };
}
