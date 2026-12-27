import { NextResponse } from 'next/server';
import { loadSiteState } from '../../../lib/site-loader.js';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const state = loadSiteState();
    return NextResponse.json({
      ok: true,
      slug: state.settings.slug,
      businessName: state.settings.businessName,
      pages: state.pages.length
    });
  } catch (err) {
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}
