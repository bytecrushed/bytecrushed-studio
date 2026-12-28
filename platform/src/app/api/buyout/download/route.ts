import fs from 'node:fs';
import { NextResponse } from 'next/server';
import { resolveBuyoutZipPath, verifyBuyoutDownloadToken } from '@/lib/billing';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get('token') || '';
  const verified = verifyBuyoutDownloadToken(token);
  if (!verified) {
    return NextResponse.json({ error: 'Buyout download link is invalid or has expired' }, { status: 403 });
  }

  const zipPath = resolveBuyoutZipPath(verified.slug);
  if (!fs.existsSync(zipPath)) {
    return NextResponse.json({ error: 'Buyout archive not found' }, { status: 404 });
  }

  const buffer = fs.readFileSync(zipPath);
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="${verified.slug}-standalone-buyout.zip"`,
      'Content-Length': String(buffer.length),
      'Cache-Control': 'private, no-store'
    }
  });
}
