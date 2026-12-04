import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getBackendBaseUrl } from '@/lib/server-config';

async function proxyToggle(
  method: 'POST' | 'DELETE',
  listingId: string,
): Promise<NextResponse> {
  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get('batdongsan_session')?.value;

    if (!sessionCookie) {
      return NextResponse.json(
        {
          statusCode: 401,
          error: 'Unauthorized',
          message: 'Vui lòng đăng nhập để lưu tin đăng.',
        },
        { status: 401 },
      );
    }

    const cleanId = listingId?.trim();
    if (!cleanId) {
      return NextResponse.json(
        { statusCode: 400, message: 'Mã tin đăng không hợp lệ.' },
        { status: 400 },
      );
    }

    const backendUrl = getBackendBaseUrl();
    const backendRes = await fetch(
      `${backendUrl}/api/saved-listings/${encodeURIComponent(cleanId)}`,
      {
        method,
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${sessionCookie}`,
        },
      },
    );

    const data = await backendRes.json();
    return NextResponse.json(data, { status: backendRes.status });
  } catch (error: unknown) {
    console.error(`[SavedListingToggleBFF:${method}] Error:`, error);
    return NextResponse.json(
      { statusCode: 500, message: 'Internal Server Error' },
      { status: 500 },
    );
  }
}

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ listingId: string }> },
) {
  const { listingId } = await params;
  return proxyToggle('POST', listingId);
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ listingId: string }> },
) {
  const { listingId } = await params;
  return proxyToggle('DELETE', listingId);
}
