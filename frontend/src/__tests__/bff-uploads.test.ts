// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import { POST as uploadHandler } from '@/app/api/uploads/route';
import { GET as serveUploadHandler } from '@/app/api/uploads/[filename]/route';
import { getUploadsDirectory } from '@/lib/uploads';

const mockCookieGet = vi.fn();

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: mockCookieGet,
  }),
}));

// Minimal valid 1x1 PNG binary buffer (real magic bytes)
const VALID_PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89,
]);

describe('BFF Image Upload & Serving Routes (/api/uploads)', () => {
  const createdFiles: string[] = [];

  beforeEach(() => {
    vi.restoreAllMocks();
    mockCookieGet.mockReset();
    global.fetch = vi.fn();
  });

  afterEach(async () => {
    for (const filePath of createdFiles.splice(0, createdFiles.length)) {
      await fs.rm(filePath, { force: true }).catch(() => undefined);
    }
  });

  it('1. Rejects unauthenticated uploads with 401', async () => {
    mockCookieGet.mockReturnValue(undefined);
    const req = new Request('http://localhost:3000/api/uploads', { method: 'POST' });
    const res = await uploadHandler(req);
    expect(res.status).toBe(401);
  });

  it('2. Rejects BUYER role with 403 Forbidden', async () => {
    mockCookieGet.mockReturnValue({ value: 'buyer_jwt' });
    vi.mocked(global.fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ id: 'usr_buyer', role: 'BUYER' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const formData = new FormData();
    formData.append('files', new File([VALID_PNG_BYTES], 'house.png', { type: 'image/png' }));

    const req = new Request('http://localhost:3000/api/uploads', {
      method: 'POST',
      body: formData,
    });
    const res = await uploadHandler(req);
    expect(res.status).toBe(403);
  });

  it('3. Rejects disguised non-image file (failed magic bytes check) with 400', async () => {
    mockCookieGet.mockReturnValue({ value: 'owner_jwt' });
    vi.mocked(global.fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ id: 'usr_owner', role: 'OWNER' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const fakeFile = new File(['<script>alert(1)</script>'], 'evil.png', { type: 'image/png' });
    const formData = new FormData();
    formData.append('files', fakeFile);

    const req = new Request('http://localhost:3000/api/uploads', {
      method: 'POST',
      body: formData,
    });
    const res = await uploadHandler(req);
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.message).toContain('không phải là ảnh hợp lệ');
  });

  it('4. Saves valid PNG image for OWNER and serves it back via GET /api/uploads/[filename]', async () => {
    mockCookieGet.mockReturnValue({ value: 'owner_jwt' });
    vi.mocked(global.fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ id: 'usr_owner', role: 'OWNER' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const formData = new FormData();
    formData.append('files', new File([VALID_PNG_BYTES], 'living-room.png', { type: 'image/png' }));

    const uploadReq = new Request('http://localhost:3000/api/uploads', {
      method: 'POST',
      body: formData,
    });
    const uploadRes = await uploadHandler(uploadReq);
    expect(uploadRes.status).toBe(201);

    const uploadData = await uploadRes.json();
    expect(uploadData.files).toHaveLength(1);
    expect(uploadData.files[0].url).toMatch(/^\/api\/uploads\/[a-f0-9-]+\.png$/);

    const filename = uploadData.files[0].url.replace('/api/uploads/', '');
    createdFiles.push(path.join(getUploadsDirectory(), filename));

    // Serve uploaded image back
    const getReq = new Request(`http://localhost:3000/api/uploads/${filename}`);
    const getRes = await serveUploadHandler(getReq, {
      params: Promise.resolve({ filename }),
    });
    expect(getRes.status).toBe(200);
    expect(getRes.headers.get('Content-Type')).toBe('image/png');
    expect(getRes.headers.get('X-Content-Type-Options')).toBe('nosniff');

    const servedBytes = new Uint8Array(await getRes.arrayBuffer());
    expect(servedBytes.length).toBe(VALID_PNG_BYTES.length);
  });

  it('5. Blocks path traversal filenames in GET /api/uploads/[filename]', async () => {
    const req = new Request('http://localhost:3000/api/uploads/..%2Fpackage.json');
    const res = await serveUploadHandler(req, {
      params: Promise.resolve({ filename: '../package.json' }),
    });
    expect(res.status).toBe(400);
  });

  it('6. Uploads multiple formats (JPEG, WebP, GIF) in a single batch and serves each with matching Content-Type', async () => {
    mockCookieGet.mockReturnValue({ value: 'agent_jwt' });
    vi.mocked(global.fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ id: 'usr_agent', role: 'AGENT' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const jpegBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
    const webpBytes = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x14, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);
    const gifBytes = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00, 0x01, 0x00, 0x00, 0x00]);

    const formData = new FormData();
    formData.append('files', new File([jpegBytes], 'phone-photo.jpg', { type: 'image/jpeg' }));
    formData.append('files', new File([webpBytes], 'compressed.webp', { type: 'image/webp' }));
    formData.append('files', new File([gifBytes], 'tour.gif', { type: 'image/gif' }));

    const uploadReq = new Request('http://localhost:3000/api/uploads', {
      method: 'POST',
      body: formData,
    });
    const uploadRes = await uploadHandler(uploadReq);
    expect(uploadRes.status).toBe(201);

    const uploadData = await uploadRes.json();
    expect(uploadData.files).toHaveLength(3);
    expect(uploadData.files[0].mimeType).toBe('image/jpeg');
    expect(uploadData.files[1].mimeType).toBe('image/webp');
    expect(uploadData.files[2].mimeType).toBe('image/gif');

    for (const item of uploadData.files) {
      const filename = item.url.replace('/api/uploads/', '');
      createdFiles.push(path.join(getUploadsDirectory(), filename));
      const getRes = await serveUploadHandler(
        new Request(`http://localhost:3000${item.url}`),
        { params: Promise.resolve({ filename }) },
      );
      expect(getRes.status).toBe(200);
      expect(getRes.headers.get('Content-Type')).toBe(item.mimeType);
    }
  });
});
