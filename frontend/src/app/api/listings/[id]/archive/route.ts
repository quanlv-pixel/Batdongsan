import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getBackendBaseUrl } from '@/lib/server-config';

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get('batdongsan_session')?.value;

    if (!sessionCookie) {
      return NextResponse.json(
        {
          statusCode: 401,
          error: 'Unauthorized',
          message: 'Vui lòng đăng nhập để ẩn tin đăng.',
        },
        { status: 401 },
      );
    }

    const { id } = await context.params;
    if (!id || typeof id !== 'string' || id.trim().length === 0) {
      return NextResponse.json(
        {
          statusCode: 400,
          error: 'Bad Request',
          message: 'ID tin đăng không hợp lệ.',
        },
        { status: 400 },
      );
    }

    const backendUrl = getBackendBaseUrl();
    const backendRes = await fetch(
      `${backendUrl}/api/listings/${encodeURIComponent(id.trim())}/archive`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sessionCookie}`,
        },
      },
    );

    const data = await backendRes.json();
    return NextResponse.json(data, { status: backendRes.status });
  } catch (error: unknown) {
    console.error('[ArchiveListingBFF] Error:', error);
    return NextResponse.json(
      {
        statusCode: 500,
        error: 'Internal Server Error',
        message: 'Internal Server Error',
      },
      { status: 500 },
    );
  }
}
