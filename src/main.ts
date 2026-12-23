import { Notice, Platform, Plugin } from "obsidian";
import { GlassEngine, type GlassOptics } from "./glass/engine";
import { LENS_SELECTOR } from "./glass/surfaces";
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
  private scanTimer = 0;
  private opticsKey = "";

  async onload(): Promise<void> {
    await this.loadSettings();
    this.addSettingTab(new RimGlassSettingTab(this.app, this));

    this.addCommand({
      id: "toggle-rim-glass",
      name: "开关 Rim Glass",
      callback: async () => {
        this.settings.enabled = !this.settings.enabled;
        await this.persist();
        new Notice(this.settings.enabled ? "Rim Glass 已打开" : "Rim Glass 已关闭");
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

    this.app.workspace.onLayoutReady(() => this.apply());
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
    const reduce =
      this.settings.followSystem && prefersReducedTransparency();
    body.classList.toggle("rim-glass-on", active && !reduce);
    body.classList.toggle("rim-glass-panels", active && !reduce && this.settings.panels);
    body.classList.toggle("rim-glass-lenses", active && !reduce && this.settings.lenses);
    body.classList.toggle("rim-glass-clear", this.settings.variant === "clear");
    body.classList.toggle("rim-glass-solid", active && reduce);
    body.style.setProperty("--rim-glass-tint", String(this.tintValue()));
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
    this.clearBodyClasses(document);
  }

  private clearBodyClasses(doc: Document): void {
    doc.body?.classList.remove(
      "rim-glass-on",
      "rim-glass-panels",
      "rim-glass-lenses",
      "rim-glass-clear",
      "rim-glass-solid",
    );
    doc.body?.style.removeProperty("--rim-glass-tint");
  }
}
