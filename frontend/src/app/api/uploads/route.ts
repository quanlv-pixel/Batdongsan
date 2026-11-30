import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { getBackendBaseUrl } from '@/lib/server-config';
import {
  detectImageTypeFromBuffer,
  getUploadsDirectory,
  MAX_UPLOAD_FILE_BYTES,
  MAX_UPLOAD_FILES,
} from '@/lib/uploads';

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get('batdongsan_session')?.value;

    if (!sessionCookie) {
      return NextResponse.json(
        {
          statusCode: 401,
          error: 'Unauthorized',
          message: 'Vui lòng đăng nhập để tải ảnh lên.',
        },
        { status: 401 },
      );
    }

    // Verify authenticated session & role with backend
    const backendUrl = getBackendBaseUrl();
    const meRes = await fetch(`${backendUrl}/api/auth/me`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${sessionCookie}`,
      },
    });

    if (!meRes.ok) {
      return NextResponse.json(
        {
          statusCode: 401,
          error: 'Unauthorized',
          message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.',
        },
        { status: 401 },
      );
    }

    const meData = (await meRes.json()) as { role?: string };
    const allowedRoles = ['OWNER', 'AGENT', 'ADMIN'];
    if (!meData?.role || !allowedRoles.includes(meData.role)) {
      return NextResponse.json(
        {
          statusCode: 403,
          error: 'Forbidden',
          message: 'Chỉ chủ sở hữu, môi giới hoặc quản trị viên mới có thể tải ảnh tin đăng.',
        },
        { status: 403 },
      );
    }

    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return NextResponse.json(
        {
          statusCode: 400,
          message: 'Dữ liệu tải lên không hợp lệ (yêu cầu multipart/form-data).',
        },
        { status: 400 },
      );
    }

    const rawEntries = [
      ...formData.getAll('files'),
      ...formData.getAll('file'),
    ];
    const files = rawEntries.filter(
      (entry): entry is File =>
        typeof entry !== 'string' &&
        typeof (entry as File).arrayBuffer === 'function' &&
        (entry as File).size >= 0,
    );

    if (files.length === 0) {
      return NextResponse.json(
        {
          statusCode: 400,
          message: 'Vui lòng chọn ít nhất một tệp ảnh để tải lên.',
        },
        { status: 400 },
      );
    }

    if (files.length > MAX_UPLOAD_FILES) {
      return NextResponse.json(
        {
          statusCode: 400,
          message: `Chỉ được tải lên tối đa ${MAX_UPLOAD_FILES} ảnh mỗi lần.`,
        },
        { status: 400 },
      );
    }

    const uploadDir = getUploadsDirectory();
    await fs.mkdir(uploadDir, { recursive: true });

    const uploaded: Array<{
      url: string;
      name: string;
      size: number;
      mimeType: string;
    }> = [];

    for (const file of files) {
      if (file.size === 0) {
        return NextResponse.json(
          {
            statusCode: 400,
            message: `Tệp "${file.name || 'không tên'}" bị rỗng.`,
          },
          { status: 400 },
        );
      }

      if (file.size > MAX_UPLOAD_FILE_BYTES) {
        return NextResponse.json(
          {
            statusCode: 400,
            message: `Ảnh "${file.name}" vượt quá giới hạn 10 MB.`,
          },
          { status: 400 },
        );
      }

      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const detected = detectImageTypeFromBuffer(buffer);

      if (!detected) {
        return NextResponse.json(
          {
            statusCode: 400,
            message: `Tệp "${file.name}" không phải là ảnh hợp lệ (hỗ trợ JPG, PNG, WebP, GIF, AVIF).`,
          },
          { status: 400 },
        );
      }

      const uniqueName = `${crypto.randomUUID()}.${detected.ext}`;
      const destination = path.join(/*turbopackIgnore: true*/ uploadDir, uniqueName);
      await fs.writeFile(destination, buffer);

      uploaded.push({
        url: `/api/uploads/${uniqueName}`,
        name: file.name || uniqueName,
        size: buffer.length,
        mimeType: detected.mimeType,
      });
    }

    return NextResponse.json({ files: uploaded }, { status: 201 });
  } catch (error: unknown) {
    console.error('[UploadsBFF] Error:', error);
    return NextResponse.json(
      {
        statusCode: 500,
        message: 'Không thể tải ảnh lên lúc này. Vui lòng thử lại sau.',
      },
      { status: 500 },
    );
  }
}
