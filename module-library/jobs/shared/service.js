export function getJobsData(ctx) {
  return ctx.readModuleData('jobs', { eyebrow: 'Careers', heading: 'Careers', description: '', teamImage: { url: '', alt: '' }, jobs: [], applications: [] });
}

export function upsertJob(ctx, input) {
  const data = getJobsData(ctx);
  const jobs = [...(data.jobs || [])];
  const id = input.id || 'job-' + Date.now();
  const idx = jobs.findIndex((j) => j.id === id);
  const existing = idx >= 0 ? jobs[idx] : {};

  const record = {
    id,
    title: String(input.title || 'Untitled Role').trim(),
    department: String(input.department || 'General').trim(),
    location: String(input.location || 'Remote').trim(),
    type: String(input.type || 'Full-time').trim(),
    description: String(input.description || ''),
    open: input.open !== undefined ? Boolean(input.open) : (existing.open !== false)
  };

  if (idx >= 0) jobs[idx] = record;
  else jobs.push(record);

  ctx.writeModuleData('jobs', { ...data, jobs });
  return record;
}

export function deleteJob(ctx, id) {
  const data = getJobsData(ctx);
  ctx.writeModuleData('jobs', { ...data, jobs: (data.jobs || []).filter((j) => j.id !== id) });
  return { deleted: id };
}

export function submitApplication(ctx, { jobId, name, email, portfolioUrl = '', coverNote = '' }) {
  if (!jobId || !name || !email) throw new Error('Role, name, and email are required');
  const data = getJobsData(ctx);
  const job = (data.jobs || []).find((j) => j.id === jobId && j.open !== false);
  if (!job) throw new Error('This role is no longer open');

  const app = {
    id: 'app-' + Date.now(),
    createdAt: new Date().toISOString(),
    status: 'new',
    jobId,
    jobTitle: job.title,
    name: String(name).trim(),
    email: String(email).trim(),
    portfolioUrl: String(portfolioUrl || '').trim(),
    coverNote: String(coverNote || '')
  };

  data.applications = [app, ...(data.applications || [])];
  ctx.writeModuleData('jobs', data);
  return app;
}

export function updateApplicationStatus(ctx, id, status) {
  const data = getJobsData(ctx);
  const app = (data.applications || []).find((a) => a.id === id);
  if (!app) throw new Error('Application not found');
  app.status = status;
  ctx.writeModuleData('jobs', data);
  return app;
}
