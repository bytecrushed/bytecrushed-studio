import crypto from 'node:crypto';

const APPLICATION_STATUSES = new Set(['new', 'reviewing', 'interview', 'offer', 'hired', 'rejected']);

function slugify(value) {
  return String(value || 'role')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'role';
}

function normalizeJob(job) {
  return {
    id: job?.id || 'job-' + Date.now(),
    title: String(job?.title || 'Untitled Role').trim(),
    slug: job?.slug || slugify(job?.title || 'role'),
    department: String(job?.department || 'General').trim(),
    location: String(job?.location || 'Remote').trim(),
    type: String(job?.type || 'Full-time').trim(),
    salary: String(job?.salary || '').trim(),
    description: String(job?.description || ''),
    open: job?.open !== false,
    expiresAt: String(job?.expiresAt || '')
  };
}

function normalizeApplication(application) {
  return {
    id: application?.id || 'app-' + Date.now(),
    createdAt: application?.createdAt || new Date().toISOString(),
    status: APPLICATION_STATUSES.has(application?.status) ? application.status : 'new',
    jobId: application?.jobId || '',
    jobTitle: application?.jobTitle || '',
    name: String(application?.name || '').trim(),
    email: String(application?.email || '').trim(),
    phone: String(application?.phone || '').trim(),
    portfolioUrl: String(application?.portfolioUrl || '').trim(),
    linkedinUrl: String(application?.linkedinUrl || '').trim(),
    resumeUrl: String(application?.resumeUrl || '').trim(),
    resumeName: String(application?.resumeName || '').trim(),
    coverNote: String(application?.coverNote || ''),
    notes: String(application?.notes || '')
  };
}

function isJobExpired(job) {
  if (!job?.expiresAt) return false;
  const stamp = new Date(job.expiresAt).getTime();
  return Number.isFinite(stamp) && stamp < Date.now();
}

export function getJobsData(ctx) {
  const data = ctx.readModuleData('jobs', {
    eyebrow: 'Careers',
    heading: 'Careers',
    description: '',
    teamImage: { url: '', alt: '' },
    jobs: [],
    applications: []
  });
  return {
    ...data,
    jobs: (data.jobs || []).map(normalizeJob),
    applications: (data.applications || []).map(normalizeApplication)
  };
}

export function getPublicJobs(ctx) {
  return (getJobsData(ctx).jobs || []).filter((job) => job.open !== false && !isJobExpired(job));
}

export function findJobBySlug(ctx, slug) {
  const clean = String(slug || '').trim();
  return getPublicJobs(ctx).find((job) => job.slug === clean) || null;
}

export function upsertJob(ctx, input) {
  const data = getJobsData(ctx);
  const jobs = [...(data.jobs || [])];
  const id = input.id || 'job-' + Date.now();
  const idx = jobs.findIndex((job) => job.id === id);
  const existing = idx >= 0 ? jobs[idx] : {};
  const title = String(input.title || 'Untitled Role').trim();

  const record = normalizeJob({
    ...existing,
    id,
    title,
    slug: String(input.slug || '').trim() || existing.slug || slugify(title),
    department: input.department ?? existing.department,
    location: input.location ?? existing.location,
    type: input.type ?? existing.type,
    salary: input.salary ?? existing.salary,
    description: input.description ?? existing.description,
    expiresAt: input.expiresAt ?? existing.expiresAt,
    open: input.open !== undefined ? Boolean(input.open) : (existing.open !== false)
  });

  if (idx >= 0) jobs[idx] = record;
  else jobs.push(record);

  ctx.writeModuleData('jobs', { ...data, jobs });
  return record;
}

export function deleteJob(ctx, id) {
  const data = getJobsData(ctx);
  ctx.writeModuleData('jobs', { ...data, jobs: (data.jobs || []).filter((job) => job.id !== id) });
  return { deleted: id };
}

export function submitApplication(ctx, payload) {
  const { jobId, name, email } = payload || {};
  if (!jobId || !name || !email) throw new Error('Role, name, and email are required');
  const data = getJobsData(ctx);
  const job = (data.jobs || []).find((item) => item.id === jobId && item.open !== false);
  if (!job || isJobExpired(job)) throw new Error('This role is no longer open');

  const app = normalizeApplication({
    id: 'app-' + Date.now(),
    createdAt: new Date().toISOString(),
    status: 'new',
    jobId,
    jobTitle: job.title,
    name,
    email,
    phone: payload.phone,
    portfolioUrl: payload.portfolioUrl,
    linkedinUrl: payload.linkedinUrl,
    resumeUrl: payload.resumeUrl,
    resumeName: payload.resumeName,
    coverNote: payload.coverNote
  });

  data.applications = [app, ...(data.applications || [])];
  ctx.writeModuleData('jobs', data);
  return app;
}

export function updateApplicationStatus(ctx, id, status) {
  if (!APPLICATION_STATUSES.has(status)) throw new Error('Invalid application status');
  const data = getJobsData(ctx);
  const app = (data.applications || []).find((item) => item.id === id);
  if (!app) throw new Error('Application not found');
  app.status = status;
  ctx.writeModuleData('jobs', data);
  return app;
}

export function updateApplicationNotes(ctx, id, notes) {
  const data = getJobsData(ctx);
  const app = (data.applications || []).find((item) => item.id === id);
  if (!app) throw new Error('Application not found');
  app.notes = String(notes || '');
  ctx.writeModuleData('jobs', data);
  return app;
}

export function saveResumeUpload(ctx, { dataUrl, name }) {
  const match = String(dataUrl || '').match(/^data:([^;]+);base64,(.+)$/);
  if (!match) throw new Error('Invalid resume file');
  const allowed = {
    'application/pdf': 'pdf',
    'application/msword': 'doc',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx'
  };
  const ext = allowed[match[1]];
  if (!ext) throw new Error('Please upload a PDF, DOC, or DOCX file');
  const buffer = Buffer.from(match[2], 'base64');
  if (!buffer.length) throw new Error('Empty resume file');
  if (buffer.length > 5 * 1024 * 1024) throw new Error('Resume must be 5MB or smaller');
  const filename = 'resume-' + Date.now() + '-' + crypto.randomBytes(4).toString('hex') + '.' + ext;
  const url = ctx.writePublicFile('uploads/resumes/' + filename, buffer);
  return {
    url,
    name: String(name || filename).trim(),
    size: buffer.length
  };
}
