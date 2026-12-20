import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { getBackendBaseUrl } from '@/lib/server-config';

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get('batdongsan_session')?.value;
    if (!sessionCookie) {
      return NextResponse.json({ statusCode: 401, message: 'Unauthorized' }, { status: 401 });
    }

    const scope = new URL(request.url).searchParams.get('scope') || 'mine';
    const segment =
      scope === 'admin' ? 'admin' : scope === 'assigned' ? 'assigned' : 'mine';

    const backendUrl = getBackendBaseUrl();
    const backendRes = await fetch(
      `${backendUrl}/api/contact-requests/consignments/${segment}`,
      {
        method: 'GET',
        headers: { Authorization: `Bearer ${sessionCookie}` },
        cache: 'no-store',
      },
    );

    const data = await backendRes.json();
    return NextResponse.json(data, { status: backendRes.status });
  } catch (error: unknown) {
    console.error('[ConsignmentsGetBFF] Error:', error);
    return NextResponse.json({ statusCode: 500, message: 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get('batdongsan_session')?.value;
    if (!sessionCookie) {
      return NextResponse.json({ statusCode: 401, message: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { statusCode: 400, message: 'Payload ký gửi không hợp lệ.' },
        { status: 400 },
      );
    }

    const backendUrl = getBackendBaseUrl();
    const backendRes = await fetch(`${backendUrl}/api/contact-requests/consignments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${sessionCookie}`,
      },
      body: JSON.stringify(body),
    });

    const data = await backendRes.json();
    return NextResponse.json(data, { status: backendRes.status });
  } catch (error: unknown) {
    console.error('[ConsignmentsPostBFF] Error:', error);
    return NextResponse.json({ statusCode: 500, message: 'Internal Server Error' }, { status: 500 });
  }
}
