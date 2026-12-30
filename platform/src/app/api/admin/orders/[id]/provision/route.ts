import { NextResponse } from 'next/server';
import { checkSuperAdminAccess } from '@/lib/guards';
import { provisionSiteFromOrder } from '@/lib/orders';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await checkSuperAdminAccess();
  if (!guard.ok || !guard.user) {
    return NextResponse.json(
      { error: guard.detail || 'Unauthorized', reason: guard.reason },
      { status: guard.reason === 'unauthenticated' ? 401 : 403 }
    );
  }

  try {
    const { id } = await context.params;
    let shareWithCustomer = true;
    try {
      const body = await request.json();
      if (typeof body?.shareWithCustomer === 'boolean') {
        shareWithCustomer = body.shareWithCustomer;
      }
    } catch {
      // Empty body defaults to shareWithCustomer: true for 1-click admin delivery
    }

    const result = provisionSiteFromOrder({
      orderId: id,
      actorUserId: guard.user.id,
      shareWithCustomer
    });

    return NextResponse.json(
      {
        ok: true,
        alreadyProvisioned: result.alreadyProvisioned,
        sharedWithCustomer: shareWithCustomer,
        site: result.site,
        order: result.order,
        linkedOwner: result.linkedOwner,
        claimUrl: result.claimUrl
      },
      { status: result.alreadyProvisioned ? 200 : 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Could not provision site from order' },
      { status: 400 }
    );
  }
}
