import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const dist = join(root, "dist");

const SAMPLES = [
  { tags: ["nature", "forest", "自然", "森林"], id: "photo-1441974231531-c6227db76b6e", credit: "Unsplash 示例：森林" },
  { tags: ["space", "night", "星空", "太空"], id: "photo-1462331940025-496dfbfc7564", credit: "Unsplash 示例：星空" },
  { tags: ["ocean", "sea", "海", "海洋"], id: "photo-1505142468610-359e7d316be0", credit: "Unsplash 示例：海面" },
  { tags: ["mountain", "山"], id: "photo-1464822759023-fed622ff2c3b", credit: "Unsplash 示例：山" },
  { tags: ["city", "城市"], id: "photo-1449824913935-59a10b8d2000", credit: "Unsplash 示例：城市" },
  { tags: ["desert", "沙漠"], id: "photo-1509316785289-025f5b846b35", credit: "Unsplash 示例：沙漠" },
];

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
};

export function sampleWallpaper(keyword) {
  const query = keyword.trim().toLowerCase();
  const matched = SAMPLES.find((photo) => photo.tags.some((tag) => query.includes(tag)));
  const photo = matched ?? SAMPLES[hashKeyword(query) % SAMPLES.length];
  return {
    url: `https://images.unsplash.com/${photo.id}?auto=format&fit=crop&w=1800&q=80`,
    credit: photo.credit,
    source: "sample",
  };
}

function hashKeyword(value) {
  let hash = 0;
  for (const char of value) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash;
}

export async function resolveWallpaper(keyword) {
  const query = keyword.trim().slice(0, 80);
  if (!query) return { error: "请输入关键词" };

  const key = process.env.UNSPLASH_ACCESS_KEY;
  if (!key) return sampleWallpaper(query);

  const endpoint = new URL("https://api.unsplash.com/photos/random");
  endpoint.searchParams.set("query", query);
  endpoint.searchParams.set("orientation", "landscape");
  endpoint.searchParams.set("content_filter", "high");

  const response = await fetch(endpoint, {
    headers: {
      Authorization: `Client-ID ${key}`,
      "Accept-Version": "v1",
    },
  });
  if (!response.ok) return sampleWallpaper(query);

  const photo = await response.json();
  const image = photo?.urls?.regular || photo?.urls?.full;
  if (!image) return sampleWallpaper(query);
  const name = photo?.user?.name || "Unsplash";
  return {
    url: image,
    credit: `Photo by ${name} on Unsplash`,
    source: "unsplash",
  };
}

export async function handleWallpaperRequest(req, res) {
  const url = new URL(req.url ?? "/", "http://127.0.0.1");
  if (url.pathname !== "/api/wallpaper") return false;
  if (req.method !== "GET") {
    res.writeHead(405, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: "只接受查询" }));
    return true;
  }

  try {
    const result = await resolveWallpaper(url.searchParams.get("q") ?? "");
    const status = "error" in result ? 400 : 200;
    res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(result));
  } catch {
    const fallback = sampleWallpaper(url.searchParams.get("q") ?? "nature");
    res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(fallback));
  }
  return true;
}

async function serveStatic(req, res) {
  const url = new URL(req.url ?? "/", "http://127.0.0.1");
  const relative = url.pathname === "/" ? "/index.html" : url.pathname;
  const file = normalize(join(dist, relative));
  if (!file.startsWith(dist)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }
  try {
    const body = await readFile(file);
    res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
    res.end(body);
  } catch {
    const body = await readFile(join(dist, "index.html"));
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(body);
  }
}

const startedDirectly = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (startedDirectly) {
  const port = Number(process.env.PORT || 43173);
  createServer(async (req, res) => {
    if (await handleWallpaperRequest(req, res)) return;
    await serveStatic(req, res);
  }).listen(port, "127.0.0.1");
}
