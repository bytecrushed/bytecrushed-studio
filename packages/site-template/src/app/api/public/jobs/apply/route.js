import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { withSiteDb } from '../../../../../lib/site-loader.js';
import { dispatchOutboundWebhooks, verifyTurnstileToken } from '../../../../../lib/integrations.js';

const ALLOWED_CV_EXT = new Set(['.pdf', '.doc', '.docx', '.txt']);

export async function POST(request) {
  const contentType = request.headers.get('content-type') || '';
  let jobId = '';
  let name = '';
  let email = '';
  let note = '';
  let turnstileToken = '';
  let cvUrl = '';

  if (contentType.includes('multipart/form-data')) {
    const formData = await request.formData();
    jobId = String(formData.get('jobId') || '').trim();
    name = String(formData.get('name') || '').trim();
    email = String(formData.get('email') || '').trim().toLowerCase();
    note = String(formData.get('note') || '').trim();
    turnstileToken = String(formData.get('turnstileToken') || '').trim();

    const cvFile = formData.get('cv');
    if (cvFile instanceof File && cvFile.size > 0) {
      if (cvFile.size > 5 * 1024 * 1024) {
        return NextResponse.json({ error: 'CV file must be 5MB or smaller.' }, { status: 400 });
      }
      const ext = path.extname(cvFile.name || '').toLowerCase() || '.pdf';
      if (!ALLOWED_CV_EXT.has(ext)) {
        return NextResponse.json({ error: 'Only PDF, DOC, DOCX, or TXT CVs are accepted.' }, { status: 400 });
      }
      const cvDir = path.join(process.cwd(), 'data', 'cv-uploads');
      fs.mkdirSync(cvDir, { recursive: true });
      const safeName = `cv-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;
      const buf = Buffer.from(await cvFile.arrayBuffer());
      fs.writeFileSync(path.join(cvDir, safeName), buf);
      cvUrl = `private://cv-uploads/${safeName}`;
    }
  } else {
    const body = await request.json().catch(() => null);
    jobId = String(body?.jobId || '').trim();
    name = String(body?.name || '').trim();
    email = String(body?.email || '').trim().toLowerCase();
    note = String(body?.note || '').trim();
    turnstileToken = String(body?.turnstileToken || '').trim();
  }

  if (!name || !email.includes('@')) {
    return NextResponse.json({ error: 'Name and email are required.' }, { status: 400 });
  }

  const ts = await verifyTurnstileToken(turnstileToken);
  if (!ts.verified) {
    return NextResponse.json({ error: ts.error || 'Turnstile check failed' }, { status: 400 });
  }

  const id = `app_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  const deliveries = await withSiteDb(async ({ sqlite }) => {
    sqlite
      .prepare(
        `INSERT INTO job_applications (id, job_id, name, email, note, cv_url, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 'new', ?)`
      )
      .run(id, jobId || null, name, email, note, cvUrl || null, Date.now());

    return dispatchOutboundWebhooks(sqlite, 'job.applied', {
      id,
      jobId: jobId || null,
      name,
      email,
      hasCv: Boolean(cvUrl)
    });
  });

  return NextResponse.json({ ok: true, id, cvUrl: cvUrl || null, webhookDeliveries: deliveries.length }, { status: 201 });
}
