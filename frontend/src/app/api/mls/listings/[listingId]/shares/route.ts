import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getBackendBaseUrl } from '@/lib/server-config';

export async function GET(
  request: Request,
  context: { params: Promise<{ listingId: string }> },
) {
  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get('batdongsan_session')?.value;

    if (!sessionCookie) {
      return NextResponse.json(
        { statusCode: 401, message: 'Vui lòng đăng nhập để xem danh sách chia sẻ MLS.' },
        { status: 401 },
      );
    }

    const { listingId } = await context.params;
    if (!listingId || typeof listingId !== 'string' || listingId.trim().length === 0) {
      return NextResponse.json(
        { statusCode: 400, message: 'ID tin đăng không hợp lệ.' },
        { status: 400 },
      );
    }

    const { searchParams } = new URL(request.url);
    const qs = searchParams.toString();
    const backendUrl = getBackendBaseUrl();

    const backendRes = await fetch(
      `${backendUrl}/api/mls/listings/${encodeURIComponent(listingId.trim())}/shares${qs ? `?${qs}` : ''}`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${sessionCookie}`,
        },
        cache: 'no-store',
      },
    );

    const data = await backendRes.json();
    return NextResponse.json(data, { status: backendRes.status });
  } catch (error: unknown) {
    console.error('[ListingMlsSharesBFF] Error:', error);
    return NextResponse.json(
      { statusCode: 500, message: 'Internal Server Error' },
      { status: 500 },
    );
  }
}
