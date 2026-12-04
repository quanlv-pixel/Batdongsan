import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getBackendBaseUrl } from '@/lib/server-config';
import { sanitizePublicListing } from '@/lib/public-listings';
import { SavedListingsResponse } from '@/types';

export async function GET(request: Request) {
  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get('batdongsan_session')?.value;

    if (!sessionCookie) {
      return NextResponse.json(
        {
          statusCode: 401,
          error: 'Unauthorized',
          message: 'Vui lòng đăng nhập để xem tin đã lưu.',
        },
        { status: 401 },
      );
    }

    const { searchParams } = new URL(request.url);
    const params = new URLSearchParams();
    const page = searchParams.get('page');
    const limit = searchParams.get('limit');
    if (page) params.set('page', page);
    if (limit) params.set('limit', limit);

    const qs = params.toString();
    const backendUrl = getBackendBaseUrl();
    const backendRes = await fetch(
      `${backendUrl}/api/saved-listings${qs ? `?${qs}` : ''}`,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${sessionCookie}`,
        },
        cache: 'no-store',
      },
    );

    const data = (await backendRes.json()) as SavedListingsResponse;
    if (!backendRes.ok) {
      return NextResponse.json(data, { status: backendRes.status });
    }

    const rawItems = Array.isArray(data?.data) ? data.data : [];
    const sanitizedItems = rawItems
      .filter((item) => item?.listing && item.listing.status === 'APPROVED')
      .map((item) => ({
        id: item.id,
        savedAt: item.savedAt,
        listing: sanitizePublicListing(item.listing),
      }));

    return NextResponse.json(
      {
        data: sanitizedItems,
        meta: data?.meta ?? {
          total: sanitizedItems.length,
          page: 1,
          limit: 12,
          totalPages: sanitizedItems.length > 0 ? 1 : 0,
        },
      },
      { status: 200 },
    );
  } catch (error: unknown) {
    console.error('[SavedListingsBFF] Error:', error);
    return NextResponse.json(
      { statusCode: 500, message: 'Internal Server Error' },
      { status: 500 },
    );
  }
}
