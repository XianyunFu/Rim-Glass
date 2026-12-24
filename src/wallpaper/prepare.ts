import { requestUrl } from "obsidian";

const MAX_WIDTH = 1920;

export interface PreparedWallpaper {
  ok: boolean;
  displayUrl: string;
  objectUrl: string;
  luminance: number | null;
}

const FAILED: PreparedWallpaper = { ok: false, displayUrl: "", objectUrl: "", luminance: null };

export async function prepareWallpaper(
  url: string,
  readLocal?: () => Promise<ArrayBuffer | null>,
): Promise<PreparedWallpaper> {
  try {
    const bytes = await readImageBytes(url, readLocal);
    if (!bytes || bytes.byteLength < 24) return FAILED;

    const bitmap = await createImageBitmap(new Blob([bytes]));
    try {
      const luminance = averageLuminance(bitmap);
      if (bitmap.width <= MAX_WIDTH) {
        const mime = sniffMime(bytes) ?? "image/jpeg";
        return { ok: true, displayUrl: bytesToDataUrl(bytes, mime), objectUrl: "", luminance };
      }
      const scale = MAX_WIDTH / bitmap.width;
      const width = MAX_WIDTH;
      const height = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = createEl("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return FAILED;
      ctx.drawImage(bitmap, 0, 0, width, height);
      const blob = await canvasToBlob(canvas);
      if (!blob) return FAILED;
      const scaled = await blob.arrayBuffer();
      return { ok: true, displayUrl: bytesToDataUrl(scaled, "image/jpeg"), objectUrl: "", luminance };
    } finally {
      bitmap.close();
    }
  } catch {
    return FAILED;
  }
}

async function readImageBytes(
  url: string,
  readLocal?: () => Promise<ArrayBuffer | null>,
): Promise<ArrayBuffer | null> {
  if (url.startsWith("data:")) return dataUrlBytes(url);
  if (
    url.startsWith("https://") ||
    url.startsWith("blob:") ||
    url.startsWith("app:") ||
    url.startsWith("capacitor:")
  ) {
    try {
      const response = await requestUrl({ url });
      if (response.arrayBuffer) return response.arrayBuffer;
    } catch {
      // Local vault files can also be read through the adapter below.
    }
  }
  if (readLocal) return readLocal();
  return null;
}

function averageLuminance(bitmap: ImageBitmap): number | null {
  const sample = 48;
  const canvas = createEl("canvas");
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

function sniffMime(bytes: ArrayBuffer): string | null {
  const view = new Uint8Array(bytes);
  if (view[0] === 0xff && view[1] === 0xd8 && view[2] === 0xff) return "image/jpeg";
  if (view[0] === 0x89 && view[1] === 0x50 && view[2] === 0x4e && view[3] === 0x47) return "image/png";
  if (view[0] === 0x47 && view[1] === 0x49 && view[2] === 0x46) return "image/gif";
  if (
    view[0] === 0x52 && view[1] === 0x49 && view[2] === 0x46 && view[3] === 0x46 &&
    view[8] === 0x57 && view[9] === 0x45 && view[10] === 0x42 && view[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

function dataUrlBytes(url: string): ArrayBuffer | null {
  const comma = url.indexOf(",");
  if (comma < 0) return null;
  const meta = url.slice(0, comma);
  const payload = url.slice(comma + 1);
  try {
    if (meta.includes(";base64")) {
      const binary = atob(payload);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return bytes.buffer;
    }
    return new TextEncoder().encode(decodeURIComponent(payload)).buffer;
  } catch {
    return null;
  }
}

function bytesToDataUrl(bytes: ArrayBuffer, mime: string): string {
  const bin = new Uint8Array(bytes);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bin.length; i += chunk) {
    binary += String.fromCharCode(...bin.subarray(i, i + chunk));
  }
  return `data:${mime};base64,${btoa(binary)}`;
}
