import { Notice, Platform, Plugin, requestUrl } from "obsidian";
import { isHttpImageUrl, isSafeWallpaperUrl, sampleWallpaper } from "./wallpaper/catalog";
import { GlassEngine, type GlassOptics } from "./glass/engine";
import { CHROME_SELECTOR, LENS_SELECTOR } from "./glass/surfaces";
import {
  prefersReducedTransparency,
  supportsBackdropRefraction,
} from "./glass/support";
import {
  DEFAULT_SETTINGS,
  RimGlassSettingTab,
  type RimGlassSettings,
} from "./settings";

export default class RimGlassPlugin extends Plugin {
  settings: RimGlassSettings = { ...DEFAULT_SETTINGS };
  readonly isMac = Platform.isMacOS;
  private engines = new Map<Document, GlassEngine>();
  private observers = new Map<Document, MutationObserver>();
  private painted = new Set<Document>();
  private scanTimer = 0;
  private opticsKey = "";
  private wallpaperRequest = 0;
  private fetchingWallpaper = false;

  async onload(): Promise<void> {
    await this.loadSettings();
    this.addSettingTab(new RimGlassSettingTab(this.app, this));

    this.addCommand({
      id: "toggle",
      name: "开关玻璃主题",
      callback: async () => {
        this.settings.enabled = !this.settings.enabled;
        await this.persist();
        new Notice(this.settings.enabled ? "玻璃主题已打开" : "玻璃主题已关闭");
      },
    });

    this.addCommand({
      id: "next-wallpaper",
      name: "换一张背景",
      callback: async () => {
        if (this.settings.wallpaperSource !== "keyword") {
          new Notice("先把背景来源设为 Unsplash 关键词");
          return;
        }
        await this.applyKeywordWallpaper();
      },
    });

    this.registerEvent(
      this.app.workspace.on("window-open", (_workspaceWindow, win) => {
        this.watchDocument(win.document);
        this.scheduleScan();
      }),
    );
    this.registerEvent(
      this.app.workspace.on("window-close", (_workspaceWindow, win) => {
        this.unwatchDocument(win.document);
      }),
    );
    this.registerEvent(this.app.workspace.on("layout-change", () => this.scheduleScan()));

    const media = window.matchMedia("(prefers-reduced-transparency: reduce)");
    const onMedia = () => this.apply();
    media.addEventListener("change", onMedia);
    this.register(() => media.removeEventListener("change", onMedia));

    this.app.workspace.onLayoutReady(() => {
      this.apply();
      if (
        this.settings.wallpaperSource === "keyword" &&
        this.settings.wallpaperKeyword.trim() &&
        !this.settings.wallpaperUrl
      ) {
        void this.applyKeywordWallpaper();
      }
    });
  }

  onunload(): void {
    window.clearTimeout(this.scanTimer);
    this.teardown();
    this.clearBodyClasses(document);
  }

  async persist(): Promise<void> {
    await this.saveData(this.settings);
    this.apply();
  }

  private async loadSettings(): Promise<void> {
    const stored = (await this.loadData()) as Partial<RimGlassSettings> | null;
    this.settings = { ...DEFAULT_SETTINGS, ...stored };
  }

  private apply(): void {
    const active = this.settings.enabled && this.isMac;
    this.paintDocument(document, active);
    for (const doc of this.engines.keys()) {
      if (doc !== document) this.paintDocument(doc, active);
    }
    if (!active) {
      this.teardown();
      return;
    }
    this.watchDocument(document);
    this.scan();
  }

  private paintDocument(doc: Document, active: boolean): void {
    const body = doc.body;
    if (!body) return;
    this.painted.add(doc);
    const reduce =
      this.settings.followSystem && prefersReducedTransparency();
    body.classList.toggle("rim-glass-on", active && !reduce);
    body.classList.toggle("rim-glass-panels", active && !reduce && this.settings.panels);
    body.classList.toggle("rim-glass-lenses", active && !reduce && this.settings.lenses);
    body.classList.toggle("rim-glass-clear", this.settings.variant === "clear");
    body.classList.toggle("rim-glass-solid", active && reduce);
    body.style.setProperty("--rim-glass-tint", String(this.tintValue()));
    body.style.setProperty("--rim-glass-note-opacity", String(this.settings.noteOpacity));
    body.style.setProperty("--rim-glass-wallpaper-opacity", String(this.settings.wallpaperOpacity));
    body.style.setProperty("--rim-glass-wallpaper-dim", String(this.settings.wallpaperDim));
    const wallpaper = active && !reduce ? this.wallpaperUrl() : "";
    body.classList.toggle("rim-glass-wallpaper", Boolean(wallpaper));
    if (wallpaper && isSafeWallpaperUrl(wallpaper)) {
      body.style.setProperty("--rim-glass-wallpaper", `url("${wallpaper}")`);
    }
    else body.style.removeProperty("--rim-glass-wallpaper");
  }

  private wallpaperUrl(): string {
    if (this.settings.wallpaperSource === "url" && isHttpImageUrl(this.settings.wallpaperUrl)) {
      return this.settings.wallpaperUrl;
    }
    if (
      (this.settings.wallpaperSource === "local" || this.settings.wallpaperSource === "keyword") &&
      isSafeWallpaperUrl(this.settings.wallpaperUrl)
    ) {
      return this.settings.wallpaperUrl;
    }
    return "";
  }

  async saveLocalWallpaper(file: File): Promise<void> {
    if (file.size > 8 * 1024 * 1024) {
      new Notice("图片超过 8 MB");
      return;
    }
    if (file.type !== "image/jpeg" && file.type !== "image/png" && file.type !== "image/webp") {
      new Notice("只支持 JPG、PNG 或 WebP");
      return;
    }
    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const path = `${this.app.vault.configDir}/plugins/${this.manifest.id}/wallpaper.${ext}`;
    await this.app.vault.adapter.writeBinary(path, await file.arrayBuffer());
    this.settings.wallpaperSource = "local";
    this.settings.wallpaperFile = path;
    this.settings.wallpaperUrl = `${this.app.vault.adapter.getResourcePath(path)}?t=${Date.now()}`;
    this.settings.wallpaperCredit = file.name;
    await this.persist();
  }

  async applyKeywordWallpaper(): Promise<boolean> {
    const keyword = this.settings.wallpaperKeyword.trim();
    if (!keyword) {
      new Notice("请先输入关键词");
      return false;
    }
    if (this.fetchingWallpaper) return false;

    const ticket = ++this.wallpaperRequest;
    this.fetchingWallpaper = true;
    new Notice("正在取图");

    let photo = sampleWallpaper(keyword, this.settings.wallpaperUrl);
    try {
      if (this.settings.unsplashKey) {
        try {
          photo = await this.fetchUnsplashPhoto(keyword);
        } catch (error) {
          const status = errorStatus(error);
          if (status === 401 || status === 403) {
            new Notice("Unsplash Access Key 无效，背景没有更换");
            return false;
          }
          new Notice("Unsplash 暂时没有返回图片，已改用示例图");
        }
      }
    } finally {
      this.fetchingWallpaper = false;
    }

    if (ticket !== this.wallpaperRequest) return false;

    this.settings.wallpaperSource = "keyword";
    this.settings.wallpaperUrl = photo.url;
    this.settings.wallpaperCredit = photo.credit;
    await this.persist();
    if (photo.source === "sample" && !this.settings.unsplashKey) {
      new Notice("当前使用示例图。填入 Unsplash Access Key 后可按关键词实时取图。");
    }
    return true;
  }

  private async fetchUnsplashPhoto(keyword: string) {
    let photo = sampleWallpaper(keyword);
    for (let attempt = 0; attempt < 3; attempt++) {
      const response = await requestUrl({
        url: `https://api.unsplash.com/photos/random?query=${encodeURIComponent(keyword)}&orientation=landscape&content_filter=high`,
        headers: {
          Authorization: `Client-ID ${this.settings.unsplashKey}`,
          "Accept-Version": "v1",
        },
      });
      const image = response.json?.urls?.regular || response.json?.urls?.full;
      if (typeof image !== "string") throw new Error("Unsplash response missing image");
      const name = response.json?.user?.name || "Unsplash";
      photo = { url: image, credit: `Photo by ${name} on Unsplash`, source: "unsplash" as const };
      const download = response.json?.links?.download_location;
      if (typeof download === "string" && download.startsWith("https://api.unsplash.com/")) {
        void requestUrl({
          url: download,
          headers: {
            Authorization: `Client-ID ${this.settings.unsplashKey}`,
            "Accept-Version": "v1",
          },
        }).catch(() => undefined);
      }
      if (image !== this.settings.wallpaperUrl) return photo;
    }
    return photo;
  }

  private tintValue(): number {
    if (this.settings.variant === "clear") return Math.min(this.settings.tint, 0.28);
    return this.settings.tint;
  }

  private optics(): GlassOptics {
    const clear = this.settings.variant === "clear";
    return {
      refraction: this.settings.refraction,
      bevel: this.settings.bevel,
      blur: clear ? Math.min(this.settings.blur, 6) : this.settings.blur,
      dispersion: this.settings.dispersion,
      saturate: clear ? 1.35 : 1.2,
      tint: this.tintValue(),
    };
  }

  private watchDocument(doc: Document): void {
    if (this.observers.has(doc) || !doc.body) return;
    const observer = new MutationObserver(() => this.scheduleScan());
    observer.observe(doc.body, { childList: true, subtree: true });
    this.observers.set(doc, observer);
    this.paintDocument(doc, this.settings.enabled && this.isMac);
  }

  private unwatchDocument(doc: Document): void {
    this.observers.get(doc)?.disconnect();
    this.observers.delete(doc);
    this.engines.get(doc)?.destroy();
    this.engines.delete(doc);
    this.clearBodyClasses(doc);
  }

  private scheduleScan(): void {
    window.clearTimeout(this.scanTimer);
    this.scanTimer = window.setTimeout(() => this.scan(), 40);
  }

  private scan(): void {
    if (!this.settings.enabled || !this.isMac || !this.settings.lenses) {
      for (const engine of this.engines.values()) engine.destroy();
      this.engines.clear();
      return;
    }
    if (this.settings.followSystem && prefersReducedTransparency()) return;

    const refract = supportsBackdropRefraction();
    const optics = this.optics();
    const opticsKey = JSON.stringify({ optics, refract });
    const opticsChanged = opticsKey !== this.opticsKey;
    this.opticsKey = opticsKey;

    for (const doc of this.observers.keys()) {
      let engine = this.engines.get(doc);
      if (!engine) {
        engine = new GlassEngine(doc, optics, refract);
        this.engines.set(doc, engine);
      } else if (opticsChanged) {
        engine.setOptics(optics, refract);
      }
      this.syncLenses(doc, engine);
    }
  }

  private syncLenses(doc: Document, engine: GlassEngine): void {
    const found = new Set<HTMLElement>();
    doc.querySelectorAll<HTMLElement>(LENS_SELECTOR).forEach((el) => {
      if (el.closest(".markdown-source-view, .markdown-preview-view, .cm-editor")) return;
      if (el.matches(CHROME_SELECTOR) && el.parentElement?.closest(CHROME_SELECTOR)) return;
      found.add(el);
      engine.attach(el);
    });
    doc.querySelectorAll<HTMLElement>(".rim-glass-lens, .rim-glass-frost").forEach((el) => {
      if (!found.has(el)) engine.detach(el);
    });
  }

  private teardown(): void {
    for (const observer of this.observers.values()) observer.disconnect();
    this.observers.clear();
    for (const engine of this.engines.values()) engine.destroy();
    this.engines.clear();
    for (const doc of this.painted) this.clearBodyClasses(doc);
    this.painted.clear();
    this.clearBodyClasses(document);
  }

  private clearBodyClasses(doc: Document): void {
    this.painted.delete(doc);
    doc.body?.classList.remove(
      "rim-glass-on",
      "rim-glass-panels",
      "rim-glass-lenses",
      "rim-glass-clear",
      "rim-glass-solid",
      "rim-glass-wallpaper",
    );
    doc.body?.style.removeProperty("--rim-glass-tint");
    doc.body?.style.removeProperty("--rim-glass-wallpaper");
    doc.body?.style.removeProperty("--rim-glass-note-opacity");
    doc.body?.style.removeProperty("--rim-glass-wallpaper-opacity");
    doc.body?.style.removeProperty("--rim-glass-wallpaper-dim");
  }
}

function errorStatus(error: unknown): number {
  if (typeof error === "object" && error && "status" in error) {
    const status = (error as { status?: unknown }).status;
    if (typeof status === "number") return status;
  }
  return 0;
}
