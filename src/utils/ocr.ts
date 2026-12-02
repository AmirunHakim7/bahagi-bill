const MAX_OCR_WIDTH = 1600;
const CONTRAST_FACTOR = 1.55;

function loadImageFromUrl(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load receipt image'));
    img.src = src;
  });
}

function clampByte(value: number): number {
  if (value <= 0) return 0;
  if (value >= 255) return 255;
  return Math.round(value);
}

/**
 * Prepares a receipt photo for OCR by scaling within 1600px width,
 * converting to grayscale, and enhancing contrast so thermal ink stands out.
 */
async function preprocessReceiptImage(file: File): Promise<HTMLCanvasElement> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageFromUrl(objectUrl);
    const origWidth = img.naturalWidth || img.width;
    const origHeight = img.naturalHeight || img.height;

    if (origWidth <= 0 || origHeight <= 0) {
      throw new Error('Invalid image dimensions');
    }

    const scale = origWidth > MAX_OCR_WIDTH ? MAX_OCR_WIDTH / origWidth : 1;
    const width = Math.max(1, Math.round(origWidth * scale));
    const height = Math.max(1, Math.round(origHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable');
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, width, height);

    const imageData = ctx.getImageData(0, 0, width, height);
    const data = imageData.data;

    for (let i = 0; i < data.length; i += 4) {
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      const enhanced = clampByte((lum - 128) * CONTRAST_FACTOR + 128);
      data[i] = enhanced;
      data[i + 1] = enhanced;
      data[i + 2] = enhanced;
      data[i + 3] = 255;
    }

    ctx.putImageData(imageData, 0, 0);
    return canvas;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Scans a receipt image entirely client-side using a dynamically imported
 * tesseract.js worker (code-split so initial bundle stays lightweight).
 */
export async function scanReceiptImage(
  file: File,
  onProgress?: (pct: number, status: string) => void
): Promise<string> {
  onProgress?.(5, 'preparing image');
  const canvas = await preprocessReceiptImage(file);

  onProgress?.(10, 'loading ocr engine');
  const { createWorker } = await import('tesseract.js');

  const worker = await createWorker('eng', 1, {
    logger: (message) => {
      const rawProgress =
        typeof message.progress === 'number' && Number.isFinite(message.progress)
          ? message.progress
          : 0;
      const pct = Math.min(99, Math.max(10, Math.round(rawProgress * 100)));
      onProgress?.(pct, message.status || 'recognizing');
    },
  });

  try {
    const result = await worker.recognize(canvas);
    onProgress?.(100, 'done');
    return (result.data.text ?? '').trim();
  } finally {
    await worker.terminate();
  }
}
