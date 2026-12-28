import path from 'node:path';
import { NextResponse } from 'next/server';
import { downloadObjectFromR2, verifySimulatedR2SignedUrl } from '@bytecrushed/cloudflare';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const key = searchParams.get('key') || '';
  const exp = searchParams.get('exp') || '';
  const sig = searchParams.get('sig') || '';

  if (!verifySimulatedR2SignedUrl({ key, exp, sig })) {
    return NextResponse.json({ error: 'Download link expired or invalid' }, { status: 403 });
  }

  try {
    const buffer = await downloadObjectFromR2({ key, isPrivate: true });
    const filename = path.basename(key) || 'download';
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'private, no-store'
      }
    });
  } catch {
    return NextResponse.json({ error: 'Protected file not found' }, { status: 404 });
  }
}
