import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { withSiteDb } from '../../../../../lib/site-loader.js';

export async function POST(request) {
  const body = await request.json().catch(() => null);
  const jobId = String(body?.jobId || '').trim();
  const name = String(body?.name || '').trim();
  const email = String(body?.email || '').trim().toLowerCase();
  const note = String(body?.note || '').trim();

  if (!name || !email.includes('@')) {
    return NextResponse.json({ error: 'Name and email are required.' }, { status: 400 });
  }

  const id = `app_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  withSiteDb(({ sqlite }) => {
    sqlite
      .prepare(
        `INSERT INTO job_applications (id, job_id, name, email, note, status, created_at)
         VALUES (?, ?, ?, ?, ?, 'new', ?)`
      )
      .run(id, jobId || null, name, email, note, Date.now());
  });

  return NextResponse.json({ ok: true, id }, { status: 201 });
}
