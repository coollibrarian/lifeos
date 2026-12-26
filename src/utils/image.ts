const MAX_DIMENSION = 640;
const WEBP_QUALITY = 0.8;

/**
 * Resizes and compresses a user-selected image file to local WebP format
 * on the device without any external service.
 */
export async function compressImageToWebp(file: File): Promise<{
  bytes: Uint8Array;
  previewDataUrl: string;
}> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to read image file.'));
      el.src = objectUrl;
    });

    const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width, img.height, 1));
    const targetW = Math.max(1, Math.round(img.width * scale));
    const targetH = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Image compression canvas is unavailable.');
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) resolve(result);
          else reject(new Error('Failed to convert image to WebP.'));
        },
        'image/webp',
        WEBP_QUALITY,
      );
    });

    const buffer = await blob.arrayBuffer();
    const previewDataUrl = canvas.toDataURL('image/webp', WEBP_QUALITY);
    return { bytes: new Uint8Array(buffer), previewDataUrl };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
