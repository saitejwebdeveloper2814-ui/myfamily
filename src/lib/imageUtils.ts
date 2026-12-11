export interface CompressedGalleryImage {
  imageDataUrl: string;
  thumbnailDataUrl: string;
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`Unable to read image file "${file.name}". Please upload a valid JPG, PNG, or WebP photo.`));
    };
    img.src = objectUrl;
  });
}

function renderScaledJpeg(
  img: HTMLImageElement,
  maxDimension: number,
  maxDataUrlBytes: number,
  initialQuality = 0.82
): string {
  const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas rendering context is unavailable.');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  let quality = initialQuality;
  let dataUrl = canvas.toDataURL('image/jpeg', quality);

  while (dataUrl.length > maxDataUrlBytes && quality > 0.35) {
    quality -= 0.1;
    dataUrl = canvas.toDataURL('image/jpeg', quality);
  }

  if (dataUrl.length > maxDataUrlBytes) {
    // Re-scale down further if still larger than budget
    const shrinkFactor = Math.sqrt(maxDataUrlBytes / dataUrl.length) * 0.9;
    canvas.width = Math.max(160, Math.round(width * shrinkFactor));
    canvas.height = Math.max(160, Math.round(height * shrinkFactor));
    const ctx2 = canvas.getContext('2d');
    if (ctx2) {
      ctx2.fillStyle = '#FFFFFF';
      ctx2.fillRect(0, 0, canvas.width, canvas.height);
      ctx2.drawImage(img, 0, 0, canvas.width, canvas.height);
      dataUrl = canvas.toDataURL('image/jpeg', 0.72);
    }
  }

  return dataUrl;
}

export async function compressProfilePhoto(file: File): Promise<string> {
  const img = await loadImageElement(file);
  return renderScaledJpeg(img, 360, 240000, 0.84);
}

export async function compressGalleryPhoto(file: File): Promise<CompressedGalleryImage> {
  const img = await loadImageElement(file);
  const imageDataUrl = renderScaledJpeg(img, 1280, 580000, 0.8);
  const thumbnailDataUrl = renderScaledJpeg(img, 420, 150000, 0.76);
  return { imageDataUrl, thumbnailDataUrl };
}

export function cleanPhotoTitle(fileName: string): string {
  const withoutExt = fileName.replace(/\.[^/.]+$/, '');
  const spaced = withoutExt.replace(/[_-]+/g, ' ').trim();
  if (!spaced) return 'Family Moment';
  return spaced.slice(0, 130);
}
