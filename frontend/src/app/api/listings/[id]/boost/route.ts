import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { getBackendBaseUrl } from '@/lib/server-config';

const VALID_TIERS = new Set(['FREE', 'SILVER', 'DIAMOND']);

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get('batdongsan_session')?.value;
    if (!sessionCookie) {
      return NextResponse.json(
        { statusCode: 401, message: 'Vui lòng đăng nhập để nâng cấp tin đăng.' },
        { status: 401 },
      );
    }

    const { id } = await context.params;
    const body = (await request.json().catch(() => null)) as { tier?: unknown } | null;
    if (!body || typeof body.tier !== 'string' || !VALID_TIERS.has(body.tier)) {
      return NextResponse.json(
        { statusCode: 400, message: 'Gói đẩy tin không hợp lệ (FREE, SILVER, DIAMOND).' },
        { status: 400 },
      );
    }

    const backendUrl = getBackendBaseUrl();
    const backendRes = await fetch(
      `${backendUrl}/api/listings/${encodeURIComponent(id.trim())}/boost`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionCookie}`,
        },
        body: JSON.stringify({ tier: body.tier }),
      },
    );

    const data = await backendRes.json();
    return NextResponse.json(data, { status: backendRes.status });
  } catch (error: unknown) {
    console.error('[BoostListingBFF] Error:', error);
    return NextResponse.json({ statusCode: 500, message: 'Internal Server Error' }, { status: 500 });
  }
}
