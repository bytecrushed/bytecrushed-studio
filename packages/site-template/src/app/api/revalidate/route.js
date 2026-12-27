import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';

export async function POST(request) {
  const expected = process.env.REVALIDATE_SECRET || '';
  const provided = request.headers.get('x-revalidate-secret') || '';

  if (expected) {
    const a = Buffer.from(expected);
    const b = Buffer.from(provided);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
    }
  }

  revalidatePath('/', 'layout');
  return NextResponse.json({ revalidated: true, timestamp: Date.now() });
}
