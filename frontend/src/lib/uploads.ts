import path from 'node:path';

export const MAX_UPLOAD_FILES = 12;
export const MAX_UPLOAD_FILE_BYTES = 10 * 1024 * 1024; // 10 MB per image

export const SAFE_UPLOAD_FILENAME_REGEX =
  /^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|gif|avif)$/;

export interface DetectedImageType {
  ext: 'jpg' | 'png' | 'webp' | 'gif' | 'avif';
  mimeType: string;
}

/**
 * Resolve the local filesystem directory where listing images are persisted.
 */
export function getUploadsDirectory(): string {
  return path.join(process.cwd(), 'uploads', 'listings');
}

/**
 * Inspect magic bytes of an uploaded buffer to ensure it is a genuine image.
 * Prevents uploading disguised executables, scripts, or HTML/SVG XSS payloads.
 */
export function detectImageTypeFromBuffer(buffer: Buffer): DetectedImageType | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: 'jpg', mimeType: 'image/jpeg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: 'png', mimeType: 'image/png' };
  }

  // GIF: "GIF87a" or "GIF89a"
  if (
    buffer[0] === 0x47 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x38 &&
    (buffer[4] === 0x37 || buffer[4] === 0x39) &&
    buffer[5] === 0x61
  ) {
    return { ext: 'gif', mimeType: 'image/gif' };
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return { ext: 'webp', mimeType: 'image/webp' };
  }

  // AVIF / HEIF family: .... "ftyp" ("avif" | "avis" | "mif1")
  const boxType = buffer.subarray(4, 8).toString('ascii');
  if (boxType === 'ftyp') {
    const brand = buffer.subarray(8, 12).toString('ascii');
    if (brand === 'avif' || brand === 'avis' || brand === 'mif1') {
      return { ext: 'avif', mimeType: 'image/avif' };
    }
  }

  return null;
}

export function getMimeTypeFromFilename(filename: string): string {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.avif')) return 'image/avif';
  return 'application/octet-stream';
}
