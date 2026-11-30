const MAX_DIMENSION = 1920;
const COMPRESS_THRESHOLD_BYTES = 900 * 1024; // Only compress images > 900 KB
const JPEG_QUALITY = 0.85;

/**
 * Compresses large desktop/smartphone photos client-side before uploading so
 * multi-megabyte mobile captures upload fast while keeping crisp visual quality.
 * Gracefully returns the original File when Canvas is unavailable or for GIFs.
 */
export async function compressImageIfNeeded(file: File): Promise<File> {
  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return file;
  }

  // Keep small files and animated GIFs untouched
  if (file.size <= COMPRESS_THRESHOLD_BYTES || file.type === 'image/gif') {
    return file;
  }

  let objectUrl: string | null = null;
  try {
    objectUrl = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image load failed'));
      el.src = objectUrl!;
    });

    const { naturalWidth: origW, naturalHeight: origH } = img;
    if (!origW || !origH) return file;

    let targetW = origW;
    let targetH = origH;
    if (origW > MAX_DIMENSION || origH > MAX_DIMENSION) {
      const ratio = Math.min(MAX_DIMENSION / origW, MAX_DIMENSION / origH);
      targetW = Math.round(origW * ratio);
      targetH = Math.round(origH * ratio);
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;

    ctx.drawImage(img, 0, 0, targetW, targetH);

    const outputType = file.type === 'image/png' ? 'image/webp' : 'image/jpeg';
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), outputType, JPEG_QUALITY),
    );

    if (!blob || blob.size >= file.size) {
      return file;
    }

    const baseName = file.name.replace(/\.[^.]+$/, '');
    const ext = outputType === 'image/webp' ? 'webp' : 'jpg';
    return new File([blob], `${baseName}.${ext}`, {
      type: outputType,
      lastModified: Date.now(),
    });
  } catch {
    return file;
  } finally {
    if (objectUrl && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(objectUrl);
    }
  }
}
