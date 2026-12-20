import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { getBackendBaseUrl } from '@/lib/server-config';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get('batdongsan_session')?.value;
    if (!sessionCookie) {
      return NextResponse.json({ statusCode: 401, message: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const backendUrl = getBackendBaseUrl();
    const backendRes = await fetch(
      `${backendUrl}/api/contact-requests/consignments/${encodeURIComponent(id.trim())}/assign`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionCookie}`,
        },
        body: JSON.stringify(body ?? {}),
      },
    );

    const data = await backendRes.json();
    return NextResponse.json(data, { status: backendRes.status });
  } catch (error: unknown) {
    console.error('[ConsignmentAssignBFF] Error:', error);
    return NextResponse.json({ statusCode: 500, message: 'Internal Server Error' }, { status: 500 });
  }
}
