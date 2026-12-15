/**
 * Ultra-Reliable Media Uploader & Processor for MalluChat
 * - Client-side downscaling/compression (fast mobile uploads & small payloads)
 * - CORS-compatible HTTPS media hosting via dedicated ntfy media store
 * - Compact embedded thumbnails (< 2.5KB) & full data-URL fallback
 */

const MEDIA_UPLOAD_ENDPOINT = 'https://ntfy.sh/malluchat_media_v1';
const IMAGE_EXT_REGEX = /\.(png|jpe?g|gif|webp|avif|bmp|svg|heic|heif)$/i;
let mediaUploadDisabledUntil = 0;

export const isLocalServerEnvironment = (): boolean => {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1';
};

export const blobToDataUrl = (blob: Blob): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read media blob as data URL'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read media blob'));
    reader.readAsDataURL(blob);
  });
};

const loadImageElement = (file: Blob): Promise<{ source: CanvasImageSource; width: number; height: number; cleanup: () => void }> => {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      const width = img.naturalWidth || img.width;
      const height = img.naturalHeight || img.height;
      if (!width || !height) {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('Image has invalid dimensions'));
        return;
      }
      resolve({
        source: img,
        width,
        height,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Unsupported or unreadable image format'));
    };

    img.src = objectUrl;
  });
};

const renderResizedJpegCanvas = async (
  file: Blob,
  maxWidth: number,
  maxHeight: number
): Promise<{ canvas: HTMLCanvasElement; cleanup: () => void }> => {
  let source: CanvasImageSource;
  let width: number;
  let height: number;
  let cleanup: () => void;

  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      source = bitmap;
      width = bitmap.width;
      height = bitmap.height;
      cleanup = () => {
        try {
          bitmap.close();
        } catch {
          // Ignore close errors
        }
      };
    } catch {
      ({ source, width, height, cleanup } = await loadImageElement(file));
    }
  } else {
    ({ source, width, height, cleanup } = await loadImageElement(file));
  }

  try {
    if (width > height) {
      if (width > maxWidth) {
        height = Math.max(1, Math.round((height * maxWidth) / width));
        width = maxWidth;
      }
    } else if (height > maxHeight) {
      width = Math.max(1, Math.round((width * maxHeight) / height));
      height = maxHeight;
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable');
    }

    // Composite over white so PNGs with transparency do not turn black in JPEG
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(source, 0, 0, width, height);

    return { canvas, cleanup };
  } catch (err) {
    cleanup();
    throw err;
  }
};

export const compressImageToBlob = async (
  file: Blob,
  maxWidth = 1080,
  maxHeight = 1080,
  quality = 0.78
): Promise<Blob> => {
  const { canvas, cleanup } = await renderResizedJpegCanvas(file, maxWidth, maxHeight);
  try {
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob && blob.size > 0) {
            resolve(blob);
          } else {
            reject(new Error('Failed to encode compressed JPEG blob'));
          }
        },
        'image/jpeg',
        quality
      );
    });
  } finally {
    cleanup();
  }
};

export const compressToDataUrl = async (
  file: Blob,
  maxWidth = 300,
  maxHeight = 300,
  quality = 0.35
): Promise<string> => {
  const { canvas, cleanup } = await renderResizedJpegCanvas(file, maxWidth, maxHeight);
  try {
    return canvas.toDataURL('image/jpeg', quality);
  } finally {
    cleanup();
  }
};

export const uploadMediaBlob = async (
  blob: Blob,
  filename: string,
  options?: { timeoutMs?: number; skipInLocalDev?: boolean }
): Promise<string> => {
  const timeoutMs = options?.timeoutMs ?? 3500;
  const skipInLocalDev = options?.skipInLocalDev ?? true;

  if (!blob || blob.size === 0) return '';
  if (Date.now() < mediaUploadDisabledUntil) return '';
  if (skipInLocalDev && isLocalServerEnvironment() && blob.size <= 1024 * 1024) {
    return '';
  }

  const safeName = (filename || 'media.bin')
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 64) || 'media.bin';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(MEDIA_UPLOAD_ENDPOINT, {
      method: 'PUT',
      headers: {
        Filename: safeName,
        Accept: 'application/json',
      },
      body: blob,
      signal: controller.signal,
    });

    if (!res.ok) {
      console.warn(`Media upload returned HTTP ${res.status}`);
      return '';
    }

    const data = await res.json();
    const url = data?.attachment?.url;
    if (typeof url === 'string' && url.startsWith('https://')) {
      // Brief settle window before broadcasting URL to peers
      await new Promise((r) => setTimeout(r, 120));
      return url;
    }
    return '';
  } catch (err) {
    mediaUploadDisabledUntil = Date.now() + 60000;
    console.warn('Media upload failed, falling back to inline data:', err);
    return '';
  } finally {
    clearTimeout(timer);
  }
};

export interface ProcessedImageResult {
  imageUrl: string;
  thumbUrl: string;
}

export const processImageAttachment = async (file: File, privateMode = false): Promise<ProcessedImageResult> => {
  if (!file || file.size === 0) {
    throw new Error('Selected file is empty');
  }

  const isValidImageMime = Boolean(file.type && file.type.startsWith('image/'));
  const isValidImageExt = IMAGE_EXT_REGEX.test(file.name || '');
  if (!isValidImageMime && !isValidImageExt) {
    throw new Error('Please select a valid image file (JPG, PNG, WebP, or GIF)');
  }

  if (file.size > 25 * 1024 * 1024) {
    throw new Error('Image is too large (max 25 MB)');
  }

  const isGif = file.type === 'image/gif' || /\.gif$/i.test(file.name || '');

  // Small permanent embedded thumbnail (~1.2–2.2KB JPEG data URL)
  let thumbUrl = '';
  try {
    thumbUrl = await compressToDataUrl(file, 120, 120, 0.26);
  } catch (err) {
    console.warn('Thumbnail generation error:', err);
  }

  // Keep private media on the WebRTC data channel.
  if (privateMode && isGif && file.size <= 10 * 1024 * 1024) {
    return { imageUrl: await blobToDataUrl(file), thumbUrl };
  }

  if (isGif) {
    const remoteGifUrl = file.size <= 10 * 1024 * 1024
      ? await uploadMediaBlob(file, file.name || 'animation.gif')
      : '';

    if (remoteGifUrl) {
      return {
        imageUrl: remoteGifUrl,
        thumbUrl: thumbUrl || remoteGifUrl,
      };
    }

    // Preserve animated GIF inline if reasonably sized
    if (file.size <= 900 * 1024) {
      const gifDataUrl = await blobToDataUrl(file);
      return {
        imageUrl: gifDataUrl,
        thumbUrl: thumbUrl || gifDataUrl,
      };
    }

    if (thumbUrl) {
      const compactFallback = await compressToDataUrl(file, 640, 640, 0.55);
      return {
        imageUrl: compactFallback,
        thumbUrl,
      };
    }

    throw new Error('Failed to upload GIF. Please try a smaller GIF or check your connection.');
  }

  // Non-GIF photo: verify browser can decode it & produce compact JPEG (~50-150KB)
  let uploadBlob: Blob;
  try {
    uploadBlob = await compressImageToBlob(file, 1080, 1080, 0.78);
  } catch {
    if (!thumbUrl) {
      throw new Error('Could not process this image format. Please choose a JPG, PNG, or WebP photo.');
    }
    return {
      imageUrl: thumbUrl,
      thumbUrl,
    };
  }

  const baseName = (file.name || 'photo').replace(/\.[^.]+$/, '') || 'photo';
  const remoteUrl = privateMode ? '' : await uploadMediaBlob(uploadBlob, `${baseName}.jpg`);

  if (remoteUrl) {
    return {
      imageUrl: remoteUrl,
      thumbUrl: thumbUrl || remoteUrl,
    };
  }

  // Inline compact fallback when remote upload is skipped (local dev) or unavailable
  let compactFullUrl = '';
  try {
    compactFullUrl = await compressToDataUrl(uploadBlob, 720, 720, 0.55);
  } catch {
    compactFullUrl = await blobToDataUrl(uploadBlob);
  }

  const finalImageUrl = compactFullUrl || thumbUrl;
  if (!finalImageUrl) {
    throw new Error('Failed to encode image attachment');
  }

  return {
    imageUrl: finalImageUrl,
    thumbUrl: thumbUrl || finalImageUrl,
  };
};

export const uploadOrCompressImage = async (file: File, privateMode = false): Promise<string> => {
  const result = await processImageAttachment(file, privateMode);
  return result.imageUrl;
};
