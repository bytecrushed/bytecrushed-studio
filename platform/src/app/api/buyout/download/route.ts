import fs from 'node:fs';
import { NextResponse } from 'next/server';
import { resolveBuyoutZipPath, resolveHandoffArchivePath, verifyBuyoutDownloadToken } from '@/lib/billing';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get('token') || '';
  const verified = verifyBuyoutDownloadToken(token);
  if (!verified) {
    return NextResponse.json({ error: 'Buyout download link is invalid or has expired' }, { status: 403 });
  }

  const zipPath = resolveBuyoutZipPath(verified.slug);
  const handoffPath = resolveHandoffArchivePath(verified.slug);
  const isHandoff = !fs.existsSync(zipPath) && fs.existsSync(handoffPath);
  const filePath = isHandoff ? handoffPath : zipPath;
  if (!fs.existsSync(filePath)) {
    return NextResponse.json({ error: 'Buyout archive not found' }, { status: 404 });
  }

  const buffer = fs.readFileSync(filePath);
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      'Content-Type': isHandoff ? 'application/gzip' : 'application/zip',
      'Content-Disposition': `attachment; filename="${verified.slug}-${isHandoff ? 'handoff.tar.gz' : 'standalone-buyout.zip'}"`,
      'Content-Length': String(buffer.length),
      'Cache-Control': 'private, no-store'
    }
  });
}
