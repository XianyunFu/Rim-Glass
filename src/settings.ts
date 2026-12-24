import { App, Notice, PluginSettingTab, Setting } from "obsidian";
import type RimGlassPlugin from "./main";
import { t, type Language } from "./i18n";
import { normalizeImageUrl } from "./wallpaper/catalog";

export type GlassVariant = "regular" | "clear";
export type WallpaperSource = "none" | "local" | "url" | "keyword";
export type AppearanceMode = "system" | "light" | "dark";

export interface RimGlassSettings {
  enabled: boolean;
  language: Language;
  appearance: AppearanceMode;
  variant: GlassVariant;
  refraction: number;
  bevel: number;
  blur: number;
  dispersion: number;
  tint: number;
  lightTransparency: number;
  panels: boolean;
  lenses: boolean;
  followSystem: boolean;
  wallpaperSource: WallpaperSource;
  wallpaperUrl: string;
  wallpaperKeyword: string;
  wallpaperFile: string;
  wallpaperCredit: string;
  wallpaperOpacity: number;
  wallpaperDim: number;
  maskStrength: number;
  wallpaperLuminance: number;
  wallpaperLuminanceKey: string;
  noteOpacity: number;
  unsplashKey: string;
}

export const DEFAULT_SETTINGS: RimGlassSettings = {
  enabled: true,
  language: "zh",
  appearance: "system",
  variant: "regular",
  refraction: 22,
  bevel: 18,
  blur: 6,
  dispersion: 0.55,
  tint: 0.42,
  lightTransparency: 0.82,
  panels: true,
  lenses: true,
  followSystem: true,
  wallpaperSource: "none",
  wallpaperUrl: "",
  wallpaperKeyword: "",
  wallpaperFile: "",
  wallpaperCredit: "",
  wallpaperOpacity: 1,
  wallpaperDim: 0.12,
  maskStrength: 0.42,
  wallpaperLuminance: -1,
  wallpaperLuminanceKey: "",
  noteOpacity: 0.58,
  unsplashKey: "",
};

export class RimGlassSettingTab extends PluginSettingTab {
  plugin: RimGlassPlugin;
  private appliedKeyword = "";
  private redrawing = false;

  constructor(app: App, plugin: RimGlassPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  update(): void {
    super.update();
    if (this.redrawing) return;
    this.redrawing = true;
    try {
      this.display();
    } finally {
      this.redrawing = false;
    }
  }

  display(): void {
    const { containerEl } = this;
    const lang = this.plugin.settings.language;
    containerEl.empty();
    if (this.plugin.settings.wallpaperUrl) {
      this.appliedKeyword = this.plugin.settings.wallpaperKeyword.trim();
    }

    containerEl.createEl("p", {
      cls: "rim-glass-settings-lead",
      text: t(lang, "lead"),
    });

    if (!this.plugin.isMac) {
      containerEl.createEl("p", {
        cls: "rim-glass-settings-lead",
        text: t(lang, "macOnly"),
      });
    }

    new Setting(containerEl)
      .setName(t(lang, "language"))
      .setDesc(t(lang, "languageDesc"))
      .addDropdown((dropdown) =>
        dropdown
          .addOption("zh", t(lang, "chinese"))
          .addOption("en", t(lang, "english"))
          .setValue(this.plugin.settings.language)
          .onChange(async (value) => {
            this.plugin.settings.language = value === "en" ? "en" : "zh";
            await this.plugin.persist();
            this.plugin.refreshCommands();
            this.update();
          }),
      );

    new Setting(containerEl)
      .setName(t(lang, "appearance"))
      .setDesc(t(lang, "appearanceDesc"))
      .addDropdown((dropdown) =>
        dropdown
          .addOption("system", t(lang, "appearanceSystem"))
          .addOption("light", t(lang, "appearanceLight"))
          .addOption("dark", t(lang, "appearanceDark"))
          .setValue(this.plugin.settings.appearance)
          .onChange(async (value) => {
            this.plugin.settings.appearance = asAppearance(value);
            await this.plugin.persist();
          }),
      );

    new Setting(containerEl).setName(t(lang, "glassHeading")).setHeading();

    new Setting(containerEl)
      .setName(t(lang, "enable"))
      .setDesc(t(lang, "enableDesc"))
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.enabled).onChange(async (value) => {
          this.plugin.settings.enabled = value;
          await this.plugin.persist();
        }),
      );

    new Setting(containerEl)
      .setName(t(lang, "variant"))
      .setDesc(t(lang, "variantDesc"))
      .addDropdown((dropdown) =>
        dropdown
          .addOption("regular", t(lang, "regular"))
          .addOption("clear", t(lang, "clear"))
          .setValue(this.plugin.settings.variant)
          .onChange(async (value) => {
            this.plugin.settings.variant = value === "clear" ? "clear" : "regular";
            await this.plugin.persist();
          }),
      );

    this.addSlider(containerEl, t(lang, "refraction"), t(lang, "refractionDesc"), "refraction", 0, 40, 1);
    this.addSlider(containerEl, t(lang, "bevel"), t(lang, "bevelDesc"), "bevel", 8, 36, 1);
    this.addSlider(containerEl, t(lang, "blur"), t(lang, "blurDesc"), "blur", 0, 24, 1);
    this.addSlider(containerEl, t(lang, "dispersion"), t(lang, "dispersionDesc"), "dispersion", 0, 1, 0.05);
    this.addSlider(containerEl, t(lang, "tint"), t(lang, "tintDesc"), "tint", 0.1, 0.8, 0.02);
    this.addSlider(containerEl, t(lang, "lightTransparency"), t(lang, "lightTransparencyDesc"), "lightTransparency", 0.55, 0.92, 0.01);

    new Setting(containerEl)
      .setName(t(lang, "lenses"))
      .setDesc(t(lang, "lensesDesc"))
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.lenses).onChange(async (value) => {
          this.plugin.settings.lenses = value;
          await this.plugin.persist();
        }),
      );

    new Setting(containerEl)
      .setName(t(lang, "panels"))
      .setDesc(t(lang, "panelsDesc"))
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.panels).onChange(async (value) => {
          this.plugin.settings.panels = value;
          await this.plugin.persist();
        }),
      );

    new Setting(containerEl).setName(t(lang, "wallpaperHeading")).setHeading();

    new Setting(containerEl)
      .setName(t(lang, "wallpaperSource"))
      .setDesc(t(lang, "wallpaperSourceDesc"))
      .addDropdown((dropdown) =>
        dropdown
          .addOption("none", t(lang, "sourceNone"))
          .addOption("local", t(lang, "sourceLocal"))
          .addOption("url", t(lang, "sourceUrl"))
          .addOption("keyword", t(lang, "sourceKeyword"))
          .setValue(this.plugin.settings.wallpaperSource)
          .onChange(async (value) => {
            this.plugin.settings.wallpaperSource = asSource(value);
            await this.plugin.persist();
            if (
              this.plugin.settings.wallpaperSource === "keyword" &&
              this.plugin.settings.wallpaperKeyword.trim()
            ) {
              await this.plugin.applyKeywordWallpaper();
            }
            this.update();
          }),
      );

    if (this.plugin.settings.wallpaperSource === "local") {
      new Setting(containerEl)
        .setName(t(lang, "upload"))
        .setDesc(this.plugin.settings.wallpaperFile ? t(lang, "uploadSaved") : t(lang, "uploadHint"))
        .addButton((button) =>
          button.setButtonText(t(lang, "chooseImage")).onClick(() => this.pickLocalImage()),
        );
    }

    if (this.plugin.settings.wallpaperSource === "url") {
      new Setting(containerEl)
        .setName(t(lang, "imageUrl"))
        .setDesc(t(lang, "imageUrlDesc"))
        .addText((text) => {
          const saved = this.plugin.settings.wallpaperSource === "url"
            ? this.plugin.settings.wallpaperUrl
            : "";
          text
            .setPlaceholder("")
            .setValue(saved);
          let applying = false;
          const applyDraft = async () => {
            if (applying) return;
            const draft = normalizeImageUrl(text.inputEl.value);
            if (!draft || draft === this.plugin.settings.wallpaperUrl) return;
            applying = true;
            const ok = await this.plugin.applyImageUrl(draft);
            applying = false;
            if (ok) text.setValue(draft);
          };
          text.inputEl.addEventListener("keydown", (event) => {
            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "a") {
              event.stopPropagation();
              text.inputEl.select();
              return;
            }
            if (event.key !== "Enter") return;
            event.preventDefault();
            void applyDraft();
          });
          text.inputEl.addEventListener("blur", () => {
            void applyDraft();
          });
          text.inputEl.dataset.rimGlassUrl = "1";
        })
        .addButton((button) =>
          button.setButtonText(t(lang, "applyUrl")).onClick(async () => {
            const input = containerEl.querySelector<HTMLInputElement>('input[data-rim-glass-url="1"]');
            if (!input) return;
            const draft = normalizeImageUrl(input.value);
            if (!draft) return;
            const ok = await this.plugin.applyImageUrl(draft);
            if (ok) input.value = draft;
          }),
        );
    }

    if (this.plugin.settings.wallpaperSource === "keyword") {
      new Setting(containerEl)
        .setName(t(lang, "keyword"))
        .setDesc(t(lang, "keywordDesc"))
        .addText((text) => {
          text
            .setPlaceholder("space")
            .setValue(this.plugin.settings.wallpaperKeyword)
            .onChange(async (value) => {
              this.plugin.settings.wallpaperKeyword = value.trim();
              await this.plugin.saveData(this.plugin.settings);
            });
          text.inputEl.addEventListener("keydown", (event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            void this.refreshKeyword();
          });
          text.inputEl.addEventListener("blur", () => {
            const keyword = this.plugin.settings.wallpaperKeyword.trim();
            if (!keyword || keyword === this.appliedKeyword) return;
            void this.refreshKeyword();
          });
        })
        .addButton((button) =>
          button
            .setButtonText(t(lang, "nextPhoto"))
            .setTooltip(t(lang, "nextPhotoTip"))
            .onClick(async () => {
              await this.refreshKeyword();
            }),
        )
        .addExtraButton((button) =>
          button
            .setIcon("refresh-cw")
            .setTooltip(t(lang, "nextPhoto"))
            .onClick(async () => {
              await this.refreshKeyword();
            }),
        );

      new Setting(containerEl)
        .setName(t(lang, "unsplashKey"))
        .setDesc(t(lang, "unsplashKeyDesc"))
        .addText((text) => {
          text.inputEl.type = "password";
          text
            .setPlaceholder(t(lang, "optional"))
            .setValue(this.plugin.settings.unsplashKey)
            .onChange(async (value) => {
              this.plugin.settings.unsplashKey = value.trim();
              await this.plugin.saveData(this.plugin.settings);
            });
          text.inputEl.addEventListener("blur", () => {
            if (!this.plugin.settings.unsplashKey) return;
            if (!this.plugin.settings.wallpaperKeyword.trim()) return;
            void this.refreshKeyword();
          });
        });

      containerEl.createEl("p", {
        cls: "rim-glass-settings-lead",
        text: t(lang, "unsplashQuota"),
      });
      if (this.plugin.wallpaperError) {
        containerEl.createEl("p", {
          cls: "rim-glass-settings-lead",
          text: this.plugin.wallpaperError,
        });
      }
    }

    const credit = this.plugin.displayCredit();
    if (credit) {
      containerEl.createEl("p", {
        cls: "rim-glass-settings-lead",
        text: credit,
      });
    }

    this.addSlider(containerEl, t(lang, "wallpaperOpacity"), t(lang, "wallpaperOpacityDesc"), "wallpaperOpacity", 0.15, 1, 0.01);
    this.addSlider(containerEl, t(lang, "wallpaperDim"), t(lang, "wallpaperDimDesc"), "wallpaperDim", 0, 0.8, 0.01);
    this.addSlider(containerEl, t(lang, "maskStrength"), t(lang, "maskStrengthDesc"), "maskStrength", 0, 0.8, 0.01);
    this.addSlider(containerEl, t(lang, "noteOpacity"), t(lang, "noteOpacityDesc"), "noteOpacity", 0.35, 1, 0.01);

    new Setting(containerEl)
      .setName(t(lang, "reset"))
      .setDesc(t(lang, "resetDesc"))
      .addButton((button) =>
        button.setButtonText(t(lang, "reset")).onClick(async () => {
          const { unsplashKey, language, appearance } = this.plugin.settings;
          this.plugin.settings = { ...DEFAULT_SETTINGS, unsplashKey, language, appearance };
          await this.plugin.persist();
          this.update();
        }),
      );

    new Setting(containerEl)
      .setName(t(lang, "followSystem"))
      .setDesc(t(lang, "followSystemDesc"))
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.followSystem).onChange(async (value) => {
          this.plugin.settings.followSystem = value;
          await this.plugin.persist();
        }),
      );
  }

  private addSlider(
    containerEl: HTMLElement,
    name: string,
    desc: string,
    key: "refraction" | "bevel" | "blur" | "dispersion" | "tint" | "lightTransparency" | "wallpaperOpacity" | "wallpaperDim" | "maskStrength" | "noteOpacity",
    min: number,
    max: number,
    step: number,
  ): void {
    new Setting(containerEl)
      .setName(name)
      .setDesc(desc)
      .addSlider((slider) =>
        slider
          .setLimits(min, max, step)
          .setValue(this.plugin.settings[key])
          .onChange(async (value) => {
            this.plugin.settings[key] = value;
            await this.plugin.persist();
          }),
      );
  }

  private async refreshKeyword(): Promise<void> {
    const changed = await this.plugin.applyKeywordWallpaper();
    if (changed) this.appliedKeyword = this.plugin.settings.wallpaperKeyword.trim();
    this.update();
  }

  private pickLocalImage(): void {
    const input = createEl("input");
    input.type = "file";
    input.accept = "image/jpeg,image/png,image/webp";
    input.addEventListener("change", () => {
      void (async () => {
        const file = input.files?.[0];
        if (!file) return;
        await this.plugin.saveLocalWallpaper(file);
        this.update();
      })();
    });
    input.click();
  }
}

function asSource(value: string): RimGlassSettings["wallpaperSource"] {
  if (value === "local" || value === "url" || value === "keyword") return value;
  return "none";
}

function asAppearance(value: string): AppearanceMode {
  if (value === "light" || value === "dark") return value;
  return "system";
}
