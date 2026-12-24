import { Notice, Platform, Plugin, requestUrl } from "obsidian";
import { cssWallpaperUrl, isHttpImageUrl, isSafeWallpaperUrl, normalizeImageUrl, sampleWallpaper } from "./wallpaper/catalog";
import { contrastMask } from "./wallpaper/luminance";
import { prepareWallpaper } from "./wallpaper/prepare";
import { GlassEngine, type GlassOptics } from "./glass/engine";
import { CHROME_SELECTOR, LENS_SELECTOR } from "./glass/surfaces";
import {
  prefersReducedTransparency,
  supportsBackdropRefraction,
} from "./glass/support";
import { detectLanguage, t, type Language, type MessageKey } from "./i18n";
import {
  DEFAULT_SETTINGS,
  RimGlassSettingTab,
  type AppearanceMode,
  type RimGlassSettings,
} from "./settings";

type Scheme = "light" | "dark";

interface ThemeBackup {
  light: boolean;
  dark: boolean;
}

export default class RimGlassPlugin extends Plugin {
  settings: RimGlassSettings = { ...DEFAULT_SETTINGS };
  readonly isMac = Platform.isMacOS;
  private engines = new Map<Document, GlassEngine>();
  private observers = new Map<Document, MutationObserver>();
  private painted = new Set<Document>();
  private themeBackup = new Map<Document, ThemeBackup>();
  private scanTimer = 0;
  private scanQueued = false;
  private resizeTimer = 0;
  private opticsKey = "";
  private wallpaperRequest = 0;
  private luminanceRequest = 0;
  private luminancePending = "";
  private preparedWallpaperKey = "";
  private preparedWallpaperUrl = "";
  private preparedObjectUrl = "";
  private lastGoodWallpaper: { source: RimGlassSettings["wallpaperSource"]; url: string; credit: string; file: string } | null = null;
  private fetchingWallpaper = false;
  wallpaperError = "";
  private applyingScheme = false;
  private savedThemeConfig: string | null = null;

  async onload(): Promise<void> {
    await this.loadSettings();
    this.addSettingTab(new RimGlassSettingTab(this.app, this));
    this.refreshCommands();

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
    this.registerEvent(this.app.workspace.on("css-change", () => this.apply()));
    this.registerDomEvent(window, "resize", () => this.scheduleResizeScan());

    const media = window.matchMedia("(prefers-reduced-transparency: reduce)");
    const onMedia = () => this.apply();
    media.addEventListener("change", onMedia);
    this.register(() => media.removeEventListener("change", onMedia));

    const schemeMedia = window.matchMedia("(prefers-color-scheme: dark)");
    const onScheme = () => {
      if (this.settings.appearance === "system") this.apply();
    };
    schemeMedia.addEventListener("change", onScheme);
    this.register(() => schemeMedia.removeEventListener("change", onScheme));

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
    window.clearTimeout(this.resizeTimer);
    this.releasePreparedWallpaper();
    this.teardown();
    this.clearBodyClasses(document);
    this.restoreTheme(document);
  }

  text(key: MessageKey): string {
    return t(this.settings.language, key);
  }

  refreshCommands(): void {
    this.removeCommand("toggle");
    this.removeCommand("next-wallpaper");
    this.addCommand({
      id: "toggle",
      name: this.text("commandToggle"),
      callback: async () => {
        this.settings.enabled = !this.settings.enabled;
        await this.persist();
        new Notice(this.settings.enabled ? this.text("noticeOn") : this.text("noticeOff"));
      },
    });
    this.addCommand({
      id: "next-wallpaper",
      name: this.text("commandNext"),
      callback: async () => {
        if (this.settings.wallpaperSource !== "keyword") {
          new Notice(this.text("noticeNeedKeywordSource"));
          return;
        }
        await this.applyKeywordWallpaper();
      },
    });
  }

  displayCredit(): string {
    if (this.settings.wallpaperSource === "url" && this.settings.wallpaperUrl) {
      return this.text("creditUrl");
    }
    return this.settings.wallpaperCredit;
  }

  async persist(): Promise<void> {
    await this.saveData(this.settings);
    this.apply();
  }

  private async loadSettings(): Promise<void> {
    const stored = (await this.loadData()) as Partial<RimGlassSettings> | null;
    this.settings = {
      ...DEFAULT_SETTINGS,
      language: detectLanguage(),
      ...stored,
    };
    this.settings.language = this.settings.language === "en" ? "en" : "zh";
    this.settings.appearance = asAppearance(this.settings.appearance);
    this.settings.maskStrength = clamp(this.settings.maskStrength, 0, 0.8, DEFAULT_SETTINGS.maskStrength);
    if (!Number.isFinite(this.settings.wallpaperLuminance)) this.settings.wallpaperLuminance = -1;
  }

  private apply(): void {
    if (this.applyingScheme) return;
    const active = this.settings.enabled && this.isMac;
    this.paintDocument(document, active);
    for (const doc of this.engines.keys()) {
      if (doc !== document) this.paintDocument(doc, active);
    }
    for (const doc of this.observers.keys()) {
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
    const scheme = this.resolvedScheme();
    if (active) {
      this.applyScheme(doc, scheme);
      if (doc === document) this.syncObsidianTheme(scheme);
    } else {
      this.restoreTheme(doc);
      if (doc === document) this.syncObsidianTheme("restore");
    }

    const light = scheme === "light";
    body.classList.toggle("rim-glass-on", active && !reduce);
    body.classList.toggle("rim-glass-panels", active && !reduce && this.settings.panels);
    body.classList.toggle("rim-glass-lenses", active && !reduce && this.settings.lenses);
    body.classList.toggle("rim-glass-clear", this.settings.variant === "clear");
    body.classList.toggle("rim-glass-solid", active && reduce);
    body.classList.toggle("rim-glass-light", active && light);
    body.classList.toggle("rim-glass-dark", active && !light);
    body.style.setProperty("--rim-glass-tint", String(this.tintValue(light)));
    body.style.setProperty("--rim-glass-note-opacity", String(this.noteOpacity(light)));
    body.style.setProperty("--rim-glass-wallpaper-opacity", String(this.settings.wallpaperOpacity));
    body.style.setProperty("--rim-glass-wallpaper-dim", String(this.settings.wallpaperDim));
    const wallpaper = active && !reduce ? this.wallpaperUrl() : "";
    const prepared = wallpaper && this.preparedWallpaperKey === wallpaper && this.preparedWallpaperUrl
      ? this.preparedWallpaperUrl
      : "";
    const display = prepared
      || (wallpaper?.startsWith("https://") ? this.preparedWallpaperUrl : "")
      || (wallpaper && !wallpaper.startsWith("https://") ? wallpaper : "");
    body.classList.toggle("rim-glass-wallpaper", Boolean(display));
    if (display && isSafeWallpaperUrl(display)) {
      body.style.setProperty("--rim-glass-wallpaper", cssWallpaperUrl(display));
      const luminance = this.settings.wallpaperLuminanceKey === wallpaper
        ? this.settings.wallpaperLuminance
        : null;
      body.style.setProperty(
        "--rim-glass-mask",
        contrastMask(luminance !== null && luminance >= 0 ? luminance : null, light, this.settings.maskStrength),
      );
      if (doc === document && wallpaper) this.ensurePreparedWallpaper(wallpaper);
    } else {
      body.style.removeProperty("--rim-glass-wallpaper");
      body.style.removeProperty("--rim-glass-mask");
      if (doc === document) this.releasePreparedWallpaper();
    }
  }

  private ensurePreparedWallpaper(wallpaper: string): void {
    if (this.preparedWallpaperKey === wallpaper && this.preparedWallpaperUrl) return;
    if (this.luminancePending === wallpaper) return;
    this.luminancePending = wallpaper;
    void this.refreshPreparedWallpaper(wallpaper);
  }

  private async refreshPreparedWallpaper(wallpaper: string): Promise<void> {
    const ticket = ++this.luminanceRequest;
    let prepared;
    try {
      prepared = await prepareWallpaper(wallpaper, () => this.readLocalWallpaper());
    } catch {
      prepared = { ok: false, displayUrl: "", objectUrl: "", luminance: null };
    }
    if (ticket !== this.luminanceRequest) {
      if (prepared.objectUrl) URL.revokeObjectURL(prepared.objectUrl);
      return;
    }
    this.luminancePending = "";
    if (this.wallpaperUrl() !== wallpaper) {
      if (prepared.objectUrl) URL.revokeObjectURL(prepared.objectUrl);
      return;
    }
    if (!prepared.ok) {
      new Notice(this.text("noticeNotImage"));
      await this.restoreLastGoodWallpaper();
      return;
    }
    this.releasePreparedWallpaper();
    this.preparedWallpaperKey = wallpaper;
    this.preparedWallpaperUrl = prepared.displayUrl;
    this.preparedObjectUrl = prepared.objectUrl;
    this.settings.wallpaperLuminance = prepared.luminance ?? -1;
    this.settings.wallpaperLuminanceKey = wallpaper;
    this.rememberGoodWallpaper();
    await this.saveData(this.settings);
    this.apply();
  }

  async applyImageUrl(raw: string): Promise<boolean> {
    const url = normalizeImageUrl(raw);
    if (!url) return false;
    if (!isHttpImageUrl(url)) {
      new Notice(this.text("noticeHttps"));
      return false;
    }
    if (this.fetchingWallpaper) return false;
    this.fetchingWallpaper = true;
    try {
      return await this.loadImageUrl(url);
    } finally {
      this.fetchingWallpaper = false;
    }
  }

  private async loadImageUrl(url: string): Promise<boolean> {
    if (this.settings.wallpaperSource === "url" && this.settings.wallpaperUrl === url && this.preparedWallpaperKey === url) {
      return true;
    }
    const prepared = await prepareWallpaper(url);
    if (!prepared.ok) {
      new Notice(this.text("noticeNotImage"));
      return false;
    }
    this.releasePreparedWallpaper();
    this.preparedWallpaperKey = url;
    this.preparedWallpaperUrl = prepared.displayUrl;
    this.preparedObjectUrl = prepared.objectUrl;
    this.settings.wallpaperSource = "url";
    this.settings.wallpaperUrl = url;
    this.settings.wallpaperCredit = this.text("creditUrl");
    this.settings.wallpaperLuminance = prepared.luminance ?? -1;
    this.settings.wallpaperLuminanceKey = url;
    this.rememberGoodWallpaper();
    await this.persist();
    return true;
  }

  private rememberGoodWallpaper(): void {
    this.lastGoodWallpaper = {
      source: this.settings.wallpaperSource,
      url: this.settings.wallpaperUrl,
      credit: this.settings.wallpaperCredit,
      file: this.settings.wallpaperFile,
    };
  }

  private async restoreLastGoodWallpaper(): Promise<void> {
    const last = this.lastGoodWallpaper;
    if (!last) {
      this.apply();
      return;
    }
    this.settings.wallpaperSource = last.source;
    this.settings.wallpaperUrl = last.url;
    this.settings.wallpaperCredit = last.credit;
    this.settings.wallpaperFile = last.file;
    await this.saveData(this.settings);
    this.apply();
  }

  private releasePreparedWallpaper(): void {
    if (this.preparedObjectUrl) URL.revokeObjectURL(this.preparedObjectUrl);
    this.preparedObjectUrl = "";
    this.preparedWallpaperUrl = "";
    this.preparedWallpaperKey = "";
  }

  private async readLocalWallpaper(): Promise<ArrayBuffer | null> {
    if (this.settings.wallpaperSource !== "local" || !this.settings.wallpaperFile) return null;
    try {
      return await this.app.vault.adapter.readBinary(this.settings.wallpaperFile);
    } catch {
      return null;
    }
  }

  private resolvedScheme(): Scheme {
    if (this.settings.appearance === "light") return "light";
    if (this.settings.appearance === "dark") return "dark";
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  private applyScheme(doc: Document, scheme: Scheme): void {
    const body = doc.body;
    if (!body) return;
    if (!this.themeBackup.has(doc)) {
      this.themeBackup.set(doc, {
        light: body.classList.contains("theme-light"),
        dark: body.classList.contains("theme-dark"),
      });
    }
    const light = scheme === "light";
    if (body.classList.contains("theme-light") === light && body.classList.contains("theme-dark") === !light) {
      return;
    }
    this.applyingScheme = true;
    body.classList.toggle("theme-light", light);
    body.classList.toggle("theme-dark", !light);
    this.applyingScheme = false;
  }

  private syncObsidianTheme(scheme: Scheme | "restore"): void {
    const vault = this.app.vault as typeof this.app.vault & {
      getConfig?: (key: string) => unknown;
      setConfig?: (key: string, value: unknown) => void;
    };
    if (typeof vault.setConfig !== "function") return;
    try {
      if (scheme === "restore") {
        if (this.savedThemeConfig !== null) vault.setConfig("theme", this.savedThemeConfig);
        this.savedThemeConfig = null;
        return;
      }
      if (this.savedThemeConfig === null && typeof vault.getConfig === "function") {
        const current = vault.getConfig("theme");
        this.savedThemeConfig = typeof current === "string" ? current : "";
      }
      const next = this.settings.appearance === "system"
        ? "system"
        : scheme === "light" ? "moonstone" : "obsidian";
      if (vault.getConfig?.("theme") === next) return;
      vault.setConfig("theme", next);
    } catch {
      // Older app builds may not expose the appearance config. Body classes still switch.
    }
  }

  private restoreTheme(doc: Document): void {
    const body = doc.body;
    const backup = this.themeBackup.get(doc);
    if (!body || !backup) return;
    this.applyingScheme = true;
    body.classList.toggle("theme-light", backup.light);
    body.classList.toggle("theme-dark", backup.dark);
    this.applyingScheme = false;
    this.themeBackup.delete(doc);
  }

  private wallpaperUrl(): string {
    if (this.settings.wallpaperSource === "url" && isHttpImageUrl(this.settings.wallpaperUrl)) {
      return normalizeImageUrl(this.settings.wallpaperUrl);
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
      new Notice(this.text("noticeTooBig"));
      return;
    }
    if (file.type !== "image/jpeg" && file.type !== "image/png" && file.type !== "image/webp") {
      new Notice(this.text("noticeBadType"));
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
      new Notice(this.text("noticeNeedKeyword"));
      return false;
    }
    if (this.fetchingWallpaper) return false;

    const ticket = ++this.wallpaperRequest;
    this.fetchingWallpaper = true;
    new Notice(this.text("noticeFetching"));

    let photo = sampleWallpaper(keyword, this.settings.wallpaperUrl, this.settings.language);
    try {
      if (this.settings.unsplashKey) {
        try {
          photo = await this.fetchUnsplashPhoto(keyword);
        } catch (error) {
          const status = errorStatus(error);
          if (status === 403) this.wallpaperError = this.text("noticeQuota");
          else if (status === 401) this.wallpaperError = this.text("noticeBadKey");
          else this.wallpaperError = this.text("noticeUnsplashFallback");
          return false;
        }
      }
    } finally {
      this.fetchingWallpaper = false;
    }

    if (ticket !== this.wallpaperRequest) return false;

    this.wallpaperError = "";
    this.settings.wallpaperSource = "keyword";
    this.settings.wallpaperUrl = photo.url;
    this.settings.wallpaperCredit = photo.credit;
    await this.persist();
    if (photo.source === "sample" && !this.settings.unsplashKey) {
      new Notice(this.text("noticeSample"));
    }
    return true;
  }

  private async fetchUnsplashPhoto(keyword: string) {
    let photo = sampleWallpaper(keyword, "", this.settings.language);
    for (let attempt = 0; attempt < 3; attempt++) {
      const response = await requestUrl({
        url: `https://api.unsplash.com/photos/random?query=${encodeURIComponent(keyword)}&orientation=landscape&content_filter=high`,
        headers: {
          Authorization: `Client-ID ${this.settings.unsplashKey}`,
          "Accept-Version": "v1",
        },
      });
      const payload = unsplashPayload(response.json);
      const image = payload.regular || payload.full;
      if (!image) throw new Error("Unsplash response missing image");
      const name = payload.userName || "Unsplash";
      photo = { url: image, credit: `Photo by ${name} on Unsplash`, source: "unsplash" as const };
      const download = payload.download;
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

  private tintValue(light = this.resolvedScheme() === "light"): number {
    const base = this.settings.variant === "clear"
      ? Math.min(this.settings.tint, 0.28)
      : this.settings.tint;
    if (!light) return base;
    const transparency = Math.min(0.92, Math.max(0.55, this.settings.lightTransparency));
    const fill = 1 - transparency;
    if (this.settings.variant === "clear") return Math.max(0.1, fill * 0.75);
    return fill;
  }

  private noteOpacity(light: boolean): number {
    if (!light) return this.settings.noteOpacity;
    return Math.min(0.82, Math.max(0.56, this.tintValue(true) + 0.4));
  }

  private optics(): GlassOptics {
    const clear = this.settings.variant === "clear";
    const light = this.resolvedScheme() === "light";
    return {
      refraction: light ? Math.min(40, this.settings.refraction + 12) : this.settings.refraction,
      bevel: light ? Math.min(36, this.settings.bevel + 16) : this.settings.bevel,
      blur: clear ? Math.min(this.settings.blur, 6) : this.settings.blur,
      dispersion: light ? this.settings.dispersion * 0.45 : this.settings.dispersion,
      saturate: light ? (clear ? 1.12 : 1.06) : clear ? 1.35 : 1.2,
      tint: this.tintValue(light),
    };
  }

  private watchDocument(doc: Document): void {
    if (this.observers.has(doc) || !doc.body) return;
    const observer = new MutationObserver((records) => {
      if (records.some(mutationNeedsScan)) this.scheduleScan();
    });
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
    this.restoreTheme(doc);
  }

  private scheduleScan(): void {
    if (this.scanQueued) return;
    this.scanQueued = true;
    this.scanTimer = window.setTimeout(() => {
      this.scanQueued = false;
      this.scanTimer = 0;
      this.scan();
    }, 100);
  }

  private scheduleResizeScan(): void {
    window.clearTimeout(this.resizeTimer);
    this.resizeTimer = window.setTimeout(() => {
      this.resizeTimer = 0;
      this.scan();
    }, 100);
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
    window.clearTimeout(this.resizeTimer);
    this.resizeTimer = 0;
    this.releasePreparedWallpaper();
    for (const observer of this.observers.values()) observer.disconnect();
    this.observers.clear();
    for (const engine of this.engines.values()) engine.destroy();
    this.engines.clear();
    for (const doc of this.painted) {
      this.clearBodyClasses(doc);
      this.restoreTheme(doc);
    }
    this.painted.clear();
    this.clearBodyClasses(document);
    this.restoreTheme(document);
    this.syncObsidianTheme("restore");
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
      "rim-glass-light",
      "rim-glass-dark",
    );
    doc.body?.style.removeProperty("--rim-glass-tint");
    doc.body?.style.removeProperty("--rim-glass-wallpaper");
    doc.body?.style.removeProperty("--rim-glass-note-opacity");
    doc.body?.style.removeProperty("--rim-glass-wallpaper-opacity");
    doc.body?.style.removeProperty("--rim-glass-wallpaper-dim");
    doc.body?.style.removeProperty("--rim-glass-mask");
  }
}

function clamp(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function errorStatus(error: unknown): number {
  if (typeof error === "object" && error && "status" in error) {
    const status = (error as { status?: unknown }).status;
    if (typeof status === "number") return status;
  }
  return 0;
}

function asAppearance(value: string): AppearanceMode {
  if (value === "light" || value === "dark") return value;
  return "system";
}

function unsplashPayload(value: unknown): {
  regular: string;
  full: string;
  userName: string;
  download: string;
} {
  const root = asRecord(value);
  const urls = asRecord(root?.urls);
  const user = asRecord(root?.user);
  const links = asRecord(root?.links);
  return {
    regular: typeof urls?.regular === "string" ? urls.regular : "",
    full: typeof urls?.full === "string" ? urls.full : "",
    userName: typeof user?.name === "string" ? user.name : "",
    download: typeof links?.download_location === "string" ? links.download_location : "",
  };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const record: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) record[key] = entry;
  return record;
}

function mutationNeedsScan(record: MutationRecord): boolean {
  const target = record.target.instanceOf(Element) ? record.target : record.target.parentElement;
  if (target?.closest(".cm-editor, .markdown-source-view, .markdown-preview-view, .markdown-reading-view")) {
    return false;
  }
  return true;
}

export type { Language };
