import { requestUrl } from "obsidian";

const SAMPLE = 48;

export async function measureWallpaperLuminance(
  url: string,
  readLocal?: () => Promise<ArrayBuffer | null>,
): Promise<number | null> {
  try {
    const bytes = await readImageBytes(url, readLocal);
    if (!bytes) return null;
    return await averageLuminance(bytes);
  } catch {
    return null;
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
  if (readLocal) return readLocal();
  return null;
}

async function averageLuminance(bytes: ArrayBuffer): Promise<number | null> {
  const blob = new Blob([bytes]);
  const bitmap = await createImageBitmap(blob);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = SAMPLE;
    canvas.height = SAMPLE;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(bitmap, 0, 0, SAMPLE, SAMPLE);
    const pixels = ctx.getImageData(0, 0, SAMPLE, SAMPLE).data;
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
  } finally {
    bitmap.close();
  }
}

export function contrastMask(
  luminance: number | null,
  light: boolean,
  strength: number,
): string {
  const amount = Math.min(0.8, Math.max(0, strength));
  if (amount <= 0) return "transparent";

  const known = typeof luminance === "number" && Number.isFinite(luminance);
  if (!known) {
    const fallback = amount * 0.55;
    return light
      ? `rgb(255 255 255 / ${fallback.toFixed(3)})`
      : `rgb(8 10 16 / ${fallback.toFixed(3)})`;
  }

  const level = Math.min(1, Math.max(0, luminance));
  const extremity = Math.abs(level - 0.5) * 2;
  const opacity = amount * (0.55 + 0.45 * extremity);
  // Bright photos get a dark veil; dark photos get a light veil.
  return level >= 0.5
    ? `rgb(8 10 16 / ${opacity.toFixed(3)})`
    : `rgb(255 255 255 / ${opacity.toFixed(3)})`;
}
