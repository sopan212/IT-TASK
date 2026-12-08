export interface CompressedImageResult {
  dataUrl: string;
  thumbDataUrl: string;
  sizeBytes: number;
}

const MAX_DIMENSION = 1080;
const THUMB_DIMENSION = 240;
const MAX_DATA_URL_LENGTH = 360_000;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    img.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file foto.'));
    reader.readAsDataURL(file);
  });
}

function renderResizedJpeg(
  img: HTMLImageElement,
  maxDim: number,
  quality: number
): { canvas: HTMLCanvasElement; dataUrl: string } {
  const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
  const targetWidth = Math.max(1, Math.round(img.width * scale));
  const targetHeight = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas browser tidak tersedia untuk kompresi foto.');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  return { canvas, dataUrl: canvas.toDataURL('image/jpeg', quality) };
}

export async function compressImageToDataUrl(
  file: File
): Promise<CompressedImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('File harus berupa gambar (JPG, PNG, WebP).');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(rawDataUrl);

  const qualities = [0.76, 0.62, 0.48, 0.35];
  const initial = renderResizedJpeg(img, MAX_DIMENSION, qualities[0]);
  let bestDataUrl = initial.dataUrl;

  for (const q of qualities) {
    const candidate = initial.canvas.toDataURL('image/jpeg', q);
    bestDataUrl = candidate;
    if (candidate.length <= MAX_DATA_URL_LENGTH) {
      break;
    }
  }

  if (bestDataUrl.length > MAX_DATA_URL_LENGTH) {
    bestDataUrl = renderResizedJpeg(img, 760, 0.55).dataUrl;
  }

  // Generate ultra-lightweight thumbnail (~5-12 KB) for fast list rendering
  const thumb = renderResizedJpeg(img, THUMB_DIMENSION, 0.55);
  let thumbDataUrl = thumb.dataUrl;
  if (thumbDataUrl.length > 28_000) {
    thumbDataUrl = thumb.canvas.toDataURL('image/jpeg', 0.4);
  }

  const base64Part = bestDataUrl.split(',')[1] || '';
  const sizeBytes = Math.round((base64Part.length * 3) / 4);

  return { dataUrl: bestDataUrl, thumbDataUrl, sizeBytes };
}
