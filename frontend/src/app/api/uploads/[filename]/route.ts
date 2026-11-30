import { NextResponse } from 'next/server';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  getMimeTypeFromFilename,
  getUploadsDirectory,
  SAFE_UPLOAD_FILENAME_REGEX,
} from '@/lib/uploads';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ filename: string }> },
) {
  try {
    const { filename } = await params;

    if (!filename || !SAFE_UPLOAD_FILENAME_REGEX.test(filename)) {
      return NextResponse.json(
        { statusCode: 400, message: 'Tên tệp không hợp lệ.' },
        { status: 400 },
      );
    }

    const uploadDir = getUploadsDirectory();
    const resolvedPath = path.resolve(/*turbopackIgnore: true*/ uploadDir, filename);

    // Defense-in-depth path traversal guard
    if (!resolvedPath.startsWith(path.resolve(uploadDir) + path.sep)) {
      return NextResponse.json(
        { statusCode: 400, message: 'Đường dẫn tệp không hợp lệ.' },
        { status: 400 },
      );
    }

    let fileBuffer: Buffer;
    try {
      fileBuffer = await fs.readFile(resolvedPath);
    } catch {
      return NextResponse.json(
        { statusCode: 404, message: 'Không tìm thấy ảnh.' },
        { status: 404 },
      );
    }

    return new NextResponse(new Uint8Array(fileBuffer), {
      status: 200,
      headers: {
        'Content-Type': getMimeTypeFromFilename(filename),
        'Content-Length': String(fileBuffer.length),
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error: unknown) {
    console.error('[ServeUploadBFF] Error:', error);
    return NextResponse.json(
      { statusCode: 500, message: 'Internal Server Error' },
      { status: 500 },
    );
  }
}
