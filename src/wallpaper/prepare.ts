import { requestUrl } from "obsidian";

const MAX_WIDTH = 1920;

export interface PreparedWallpaper {
  displayUrl: string;
  objectUrl: string;
  luminance: number | null;
}

export async function prepareWallpaper(
  url: string,
  readLocal?: () => Promise<ArrayBuffer | null>,
): Promise<PreparedWallpaper> {
  try {
    const bytes = await readImageBytes(url, readLocal);
    if (!bytes) return { displayUrl: url, objectUrl: "", luminance: null };

    const bitmap = await createImageBitmap(new Blob([bytes]));
    try {
      const luminance = averageLuminance(bitmap);
      if (bitmap.width <= MAX_WIDTH) {
        return { displayUrl: url, objectUrl: "", luminance };
      }
      const scale = MAX_WIDTH / bitmap.width;
      const width = MAX_WIDTH;
      const height = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return { displayUrl: url, objectUrl: "", luminance };
      ctx.drawImage(bitmap, 0, 0, width, height);
      const blob = await canvasToBlob(canvas);
      if (!blob) return { displayUrl: url, objectUrl: "", luminance };
      const objectUrl = URL.createObjectURL(blob);
      return { displayUrl: objectUrl, objectUrl, luminance };
    } finally {
      bitmap.close();
    }
  } catch {
    // Keep the original address so the backdrop can still load even if downsampling fails.
    return { displayUrl: url, objectUrl: "", luminance: null };
  }
}

async function readImageBytes(
  url: string,
  readLocal?: () => Promise<ArrayBuffer | null>,
): Promise<ArrayBuffer | null> {
  if (url.startsWith("https://")) {
    const response = await requestUrl({ url });
    return response.arrayBuffer ?? null;
  }
  if (url.startsWith("blob:") || url.startsWith("app:") || url.startsWith("/")) {
    try {
      const response = await fetch(url);
      if (response.ok) return await response.arrayBuffer();
    } catch {
      // Local vault files can also be read through the adapter below.
    }
  }
  if (readLocal) return readLocal();
  return null;
}

function averageLuminance(bitmap: ImageBitmap): number | null {
  const sample = 48;
  const canvas = document.createElement("canvas");
  canvas.width = sample;
  canvas.height = sample;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(bitmap, 0, 0, sample, sample);
  const pixels = ctx.getImageData(0, 0, sample, sample).data;
  let sum = 0;
  let count = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    const alpha = pixels[i + 3] ?? 0;
    if (alpha < 16) continue;
    const r = (pixels[i] ?? 0) / 255;
    const g = (pixels[i + 1] ?? 0) / 255;
    const b = (pixels[i + 2] ?? 0) / 255;
    sum += 0.2126 * r + 0.7152 * g + 0.0722 * b;
    count += 1;
  }
  if (!count) return null;
  return sum / count;
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.86);
  });
}
