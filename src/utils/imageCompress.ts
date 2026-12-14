/**
 * Client-side image normalization & compression for Crop Scan.
 * Converts camera captures (including large mobile photos or non-standard MIME types)
 * into a compact JPEG payload (<= 1024px longest edge) so Gemini Vision responds faster
 * and never triggers 413 Payload Too Large or unsupported MIME errors.
 */

export interface NormalizedImagePayload {
  base64: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  dataUrl: string;
}

const SUPPORTED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_DIMENSION = 1024;
const JPEG_QUALITY = 0.84;

function parseDataUrl(dataUrl: string): { base64: string; mimeType: string } {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) {
    throw new Error('Could not read the selected image.');
  }
  const header = dataUrl.slice(0, commaIdx);
  const mimeMatch = /^data:([^;]+);base64$/i.exec(header);
  const mimeType = (mimeMatch?.[1] || 'image/jpeg').toLowerCase();
  return {
    base64: dataUrl.slice(commaIdx + 1),
    mimeType,
  };
}

function blobToRawDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string' && reader.result.includes(',')) {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the selected image.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read image data.'));
    reader.readAsDataURL(blob);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Unable to decode the selected image file.'));
    img.src = src;
  });
}

export async function normalizeBlobForCropScan(blob: Blob): Promise<NormalizedImagePayload> {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await loadImageElement(objectUrl);
    const naturalW = img.naturalWidth || img.width;
    const naturalH = img.naturalHeight || img.height;

    if (!naturalW || !naturalH) {
      throw new Error('Selected image appears to be empty.');
    }

    const scale = Math.min(1, MAX_DIMENSION / Math.max(naturalW, naturalH));
    const targetW = Math.max(1, Math.round(naturalW * scale));
    const targetH = Math.max(1, Math.round(naturalH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas unavailable');
    }

    // Fill light background in case a transparent PNG is converted to JPEG
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const compressedUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
    const { base64 } = parseDataUrl(compressedUrl);

    if (!base64 || base64.length < 100) {
      throw new Error('Compressed image data was invalid.');
    }

    return {
      base64,
      mimeType: 'image/jpeg',
      dataUrl: compressedUrl,
    };
  } catch {
    // Fallback to raw DataURL if canvas decoding fails (e.g., restricted environment)
    const rawUrl = await blobToRawDataUrl(blob);
    const parsed = parseDataUrl(rawUrl);
    const mime = SUPPORTED_MIMES.has(parsed.mimeType)
      ? (parsed.mimeType as NormalizedImagePayload['mimeType'])
      : SUPPORTED_MIMES.has(blob.type)
        ? (blob.type as NormalizedImagePayload['mimeType'])
        : null;

    if (!mime) {
      throw new Error('Unsupported image format. Please use a JPG, PNG, or WebP photo.');
    }

    return {
      base64: parsed.base64,
      mimeType: mime,
      dataUrl: rawUrl,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function loadAndNormalizeImageUrl(imageUrl: string): Promise<NormalizedImagePayload> {
  const response = await fetch(imageUrl);
  if (!response.ok) {
    throw new Error('Could not load sample leaf photo.');
  }
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (contentType && !contentType.startsWith('image/')) {
    throw new Error('Sample photo could not be loaded as an image.');
  }
  const blob = await response.blob();
  return normalizeBlobForCropScan(blob);
}
