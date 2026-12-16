import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getBackendBaseUrl } from '@/lib/server-config';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email, password, rememberMe, userId } = body ?? {};
    const backendUrl = getBackendBaseUrl();

    // Whitelist only email, password, and optional userId for NestJS LoginDto
    const loginPayload: { email: string; password: string; userId?: string } = {
      email,
      password,
    };
    if (typeof userId === 'string' && userId.trim().length > 0) {
      loginPayload.userId = userId;
    }

    const response = await fetch(`${backendUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(loginPayload),
    });

    const data = await response.json();

    if (!response.ok) {
      return NextResponse.json(data, { status: response.status });
    }

    // Multiple accounts match the same email and password — ask user to select one
    if (data?.requiresAccountSelection === true && Array.isArray(data?.accounts)) {
      return NextResponse.json(
        {
          requiresAccountSelection: true,
          accounts: data.accounts,
        },
        { status: 200 },
      );
    }

    const { accessToken, user } = data;

    // Derive remaining validity from JWT exp claim on the server
    let jwtRemainingSec: number | null = null;
    try {
      if (typeof accessToken === 'string') {
        const parts = accessToken.split('.');
        if (parts.length === 3) {
          const payloadJson = Buffer.from(parts[1], 'base64').toString('utf-8');
          const payload = JSON.parse(payloadJson);
          if (typeof payload.exp === 'number') {
            const nowSec = Math.floor(Date.now() / 1000);
            const diffSec = payload.exp - nowSec;
            if (diffSec > 0) {
              jwtRemainingSec = diffSec;
            }
          }
        }
      }
    } catch {
      jwtRemainingSec = null;
    }

    // Configure HttpOnly session or persistent cookie
    const cookieOptions: {
      httpOnly: boolean;
      secure: boolean;
      sameSite: 'lax';
      path: string;
      maxAge?: number;
    } = {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
    };

    // Only set maxAge if rememberMe is true AND JWT has valid remaining lifetime
    // Cookie lifetime NEVER exceeds actual JWT remaining validity
    if (rememberMe === true && jwtRemainingSec !== null && jwtRemainingSec > 0) {
      cookieOptions.maxAge = Math.min(jwtRemainingSec, 7 * 24 * 60 * 60);
    }

    const cookieStore = await cookies();
    cookieStore.set('batdongsan_session', accessToken, cookieOptions);

    // Return user info only — never expose raw JWT to browser JavaScript
    return NextResponse.json({ user }, { status: 200 });
  } catch {
    return NextResponse.json(
      {
        statusCode: 500,
        message: 'Không thể kết nối đến máy chủ xác thực. Vui lòng thử lại sau.',
        error: 'Internal Server Error',
      },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { action, email, code, newPassword, userId } = body ?? {};
    const backendUrl = getBackendBaseUrl();

    let targetPath = '';
    const payload: Record<string, unknown> = {};

    if (action === 'request') {
      targetPath = '/api/auth/forgot-password';
      payload.email = email;
    } else if (action === 'verify') {
      targetPath = '/api/auth/verify-reset-code';
      payload.email = email;
      payload.code = code;
    } else if (action === 'reset') {
      targetPath = '/api/auth/reset-password';
      payload.email = email;
      payload.code = code;
      payload.newPassword = newPassword;
    } else {
      return NextResponse.json(
        {
          statusCode: 400,
          message: 'Invalid password reset action',
          error: 'Bad Request',
        },
        { status: 400 },
      );
    }

    if (typeof userId === 'string' && userId.trim().length > 0) {
      payload.userId = userId;
    }

    const response = await fetch(`${backendUrl}${targetPath}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json(
      {
        statusCode: 500,
        message: 'Không thể kết nối đến máy chủ khôi phục mật khẩu. Vui lòng thử lại sau.',
        error: 'Internal Server Error',
      },
      { status: 500 },
    );
  }
}
