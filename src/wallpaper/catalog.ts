export interface WallpaperPhoto {
  url: string;
  credit: string;
  source: "unsplash" | "sample";
}

interface SamplePhoto {
  tags: string[];
  id: string;
  credit: string;
}

const SAMPLES: SamplePhoto[] = [
  { tags: ["nature", "forest", "自然", "森林"], id: "photo-1441974231531-c6227db76b6e", credit: "Unsplash 示例：森林" },
  { tags: ["space", "night", "星空", "太空"], id: "photo-1462331940025-496dfbfc7564", credit: "Unsplash 示例：星空" },
  { tags: ["ocean", "sea", "海", "海洋"], id: "photo-1505142468610-359e7d316be0", credit: "Unsplash 示例：海面" },
  { tags: ["mountain", "山"], id: "photo-1464822759023-fed622ff2c3b", credit: "Unsplash 示例：山" },
  { tags: ["city", "城市"], id: "photo-1449824913935-59a10b8d2000", credit: "Unsplash 示例：城市" },
  { tags: ["desert", "沙漠"], id: "photo-1509316785289-025f5b846b35", credit: "Unsplash 示例：沙漠" },
];

export function sampleWallpaper(keyword: string, previousUrl = "", language: "zh" | "en" = "zh"): WallpaperPhoto {
  const query = keyword.trim().toLowerCase();
  const matched = SAMPLES.filter((photo) => photo.tags.some((tag) => query.includes(tag)));
  const pool = matched.length > 0 ? matched : SAMPLES;
  const start = hashKeyword(query) % pool.length;
  let photo = pool[start]!;
  if (pool.length > 1) {
    for (let step = 0; step < pool.length; step++) {
      const candidate = pool[(start + step) % pool.length]!;
      const url = sampleUrl(candidate.id);
      if (url !== previousUrl) {
        photo = candidate;
        break;
      }
    }
  } else if (sampleUrl(photo.id) === previousUrl) {
    photo = SAMPLES[(start + 1) % SAMPLES.length]!;
  }
  return {
    url: sampleUrl(photo.id),
    credit: language === "en" ? englishCredit(photo.credit) : photo.credit,
    source: "sample",
  };
}

function englishCredit(credit: string): string {
  const labels: Record<string, string> = {
    "Unsplash 示例：森林": "Unsplash sample: forest",
    "Unsplash 示例：星空": "Unsplash sample: night sky",
    "Unsplash 示例：海面": "Unsplash sample: sea",
    "Unsplash 示例：山": "Unsplash sample: mountain",
    "Unsplash 示例：城市": "Unsplash sample: city",
    "Unsplash 示例：沙漠": "Unsplash sample: desert",
  };
  return labels[credit] ?? credit;
}

function sampleUrl(id: string): string {
  return `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1800&q=80`;
}

function hashKeyword(value: string): number {
  let hash = 0;
  for (const char of value) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash;
}

export function normalizeImageUrl(value: string): string {
  let trimmed = value.trim().replace(/^<|>$/g, "").replace(/^['"]|['"]$/g, "");
  if (trimmed.startsWith("//")) trimmed = `https:${trimmed}`;
  return trimmed;
}

export function isHttpImageUrl(value: string): boolean {
  try {
    const url = new URL(normalizeImageUrl(value));
    return url.protocol === "https:";
  } catch {
    return false;
  }
}

export function isSafeWallpaperUrl(value: string): boolean {
  const trimmed = normalizeImageUrl(value);
  if (!trimmed || /["\\\n\r]/.test(trimmed)) return false;
  if (isHttpImageUrl(trimmed)) return true;
  if (trimmed.startsWith("data:image/")) return true;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  return /^(app|blob|capacitor):/i.test(trimmed);
}

export function cssWallpaperUrl(value: string): string {
  const escaped = normalizeImageUrl(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  return `url("${escaped}")`;
}
