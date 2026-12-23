import { isHttpImageUrl, sampleWallpaper, type WallpaperPhoto } from "../src/wallpaper/catalog";

export async function wallpaperFromKeyword(keyword: string): Promise<WallpaperPhoto> {
  const query = keyword.trim();
  if (!query) throw new Error("请输入关键词");
  try {
    const response = await fetch(`/api/wallpaper?q=${encodeURIComponent(query)}`);
    if (response.ok) {
      const photo = (await response.json()) as WallpaperPhoto;
      if (photo?.url) return photo;
    }
  } catch {
    // Static hosting has no wallpaper API. The sample set still works.
  }
  return sampleWallpaper(query);
}

export function wallpaperFromUrl(value: string): WallpaperPhoto {
  const url = value.trim();
  if (!isHttpImageUrl(url)) throw new Error("请输入 http 或 https 图片地址");
  return { url, credit: "来自图片地址", source: "unsplash" };
}

export function wallpaperFromFile(file: File): Promise<WallpaperPhoto> {
  if (file.size > 8 * 1024 * 1024) return Promise.reject(new Error("图片超过 8 MB"));
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("图片读取失败"));
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        reject(new Error("图片读取失败"));
        return;
      }
      resolve({ url: reader.result, credit: file.name, source: "sample" });
    };
    reader.readAsDataURL(file);
  });
}
