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

export function sampleWallpaper(keyword: string): WallpaperPhoto {
  const query = keyword.trim().toLowerCase();
  const matched = SAMPLES.find((photo) => photo.tags.some((tag) => query.includes(tag)));
  const photo = matched ?? SAMPLES[hashKeyword(query) % SAMPLES.length]!;
  return {
    url: `https://images.unsplash.com/${photo.id}?auto=format&fit=crop&w=1800&q=80`,
    credit: photo.credit,
    source: "sample",
  };
}

function hashKeyword(value: string): number {
  let hash = 0;
  for (const char of value) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash;
}

export function isHttpImageUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}
