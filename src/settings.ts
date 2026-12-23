import { App, Notice, PluginSettingTab, Setting } from "obsidian";
import type RimGlassPlugin from "./main";

export type GlassVariant = "regular" | "clear";
export type WallpaperSource = "none" | "local" | "url" | "keyword";

export interface RimGlassSettings {
  enabled: boolean;
  variant: GlassVariant;
  refraction: number;
  bevel: number;
  blur: number;
  dispersion: number;
  tint: number;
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
  noteOpacity: number;
  unsplashKey: string;
}

export const DEFAULT_SETTINGS: RimGlassSettings = {
  enabled: true,
  variant: "regular",
  refraction: 22,
  bevel: 18,
  blur: 6,
  dispersion: 0.55,
  tint: 0.42,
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
  noteOpacity: 0.58,
  unsplashKey: "",
};

export class RimGlassSettingTab extends PluginSettingTab {
  plugin: RimGlassPlugin;
  private appliedKeyword = "";

  constructor(app: App, plugin: RimGlassPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    if (this.plugin.settings.wallpaperUrl) {
      this.appliedKeyword = this.plugin.settings.wallpaperKeyword.trim();
    }

    containerEl.createEl("p", {
      cls: "rim-glass-settings-lead",
      text: "启用后，Obsidian 整窗换成玻璃主题：背后铺上背景，侧栏、标签栏、笔记区和命令面板都变成透出背景的玻璃。笔记文字本身不折射，滚动和输入保持清楚。",
    });

    if (!this.plugin.isMac) {
      containerEl.createEl("p", {
        cls: "rim-glass-settings-lead",
        text: "当前系统不是 macOS。这一版只在 Mac 桌面端启用效果。",
      });
    }

    new Setting(containerEl).setName("玻璃").setHeading();

    new Setting(containerEl)
      .setName("启用 Rim Glass")
      .setDesc("关闭后，界面回到当前主题的原样。")
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.enabled).onChange(async (value) => {
          this.plugin.settings.enabled = value;
          await this.plugin.persist();
        }),
      );

    new Setting(containerEl)
      .setName("玻璃样式")
      .setDesc("常规更易读。清透会降低染色，让背后的内容更明显。")
      .addDropdown((dropdown) =>
        dropdown
          .addOption("regular", "常规")
          .addOption("clear", "清透")
          .setValue(this.plugin.settings.variant)
          .onChange(async (value) => {
            this.plugin.settings.variant = value === "clear" ? "clear" : "regular";
            await this.plugin.persist();
          }),
      );

    this.addSlider(containerEl, "折射强度", "边缘把背后内容掰弯的幅度，单位是像素。", "refraction", 0, 40, 1);
    this.addSlider(containerEl, "边缘宽度", "折射从边缘向内延伸的距离。", "bevel", 8, 36, 1);
    this.addSlider(containerEl, "模糊", "折射之外的轻微磨砂。", "blur", 0, 24, 1);
    this.addSlider(containerEl, "色散", "边缘红蓝分离的程度。", "dispersion", 0, 1, 0.05);
    this.addSlider(containerEl, "染色", "玻璃表面的底色浓度。", "tint", 0.1, 0.8, 0.02);

    new Setting(containerEl)
      .setName("悬浮层折射")
      .setDesc("给侧栏、笔记区、命令面板、菜单和弹窗的边缘加折射。")
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.lenses).onChange(async (value) => {
          this.plugin.settings.lenses = value;
          await this.plugin.persist();
        }),
      );

    new Setting(containerEl)
      .setName("侧栏轻染色")
      .setDesc("左右侧栏、功能栏和状态栏做成玻璃面板。")
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.panels).onChange(async (value) => {
          this.plugin.settings.panels = value;
          await this.plugin.persist();
        }),
      );

    new Setting(containerEl).setName("背景图片").setHeading();

    new Setting(containerEl)
      .setName("背景来源")
      .setDesc("不选图片时，插件用自带的彩色背景。选了图片后，玻璃会透出这张图。")
      .addDropdown((dropdown) =>
        dropdown
          .addOption("none", "不使用")
          .addOption("local", "本地图片")
          .addOption("url", "图片地址")
          .addOption("keyword", "Unsplash 关键词")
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
            this.display();
          }),
      );

    if (this.plugin.settings.wallpaperSource === "local") {
      new Setting(containerEl)
        .setName("上传本地图片")
        .setDesc(this.plugin.settings.wallpaperFile ? "已保存一张本地图片。" : "支持 JPG、PNG、WebP，最大 8 MB。")
        .addButton((button) =>
          button.setButtonText("选择图片").onClick(() => this.pickLocalImage()),
        );
    }

    if (this.plugin.settings.wallpaperSource === "url") {
      new Setting(containerEl)
        .setName("图片地址")
        .setDesc("粘贴 https 图片地址，例如 Unsplash 的 images.unsplash.com 链接。填好后按回车。")
        .addText((text) => {
          text
            .setPlaceholder("https://images.unsplash.com/...")
            .setValue(this.plugin.settings.wallpaperUrl)
            .onChange(async (value) => {
              this.plugin.settings.wallpaperUrl = value.trim();
              this.plugin.settings.wallpaperCredit = "";
              await this.plugin.saveData(this.plugin.settings);
            });
          const applyUrl = async () => {
            const value = this.plugin.settings.wallpaperUrl.trim();
            if (!value) {
              await this.plugin.persist();
              return;
            }
            if (!value.startsWith("https://")) {
              new Notice("请使用 https 图片地址");
              return;
            }
            this.plugin.settings.wallpaperCredit = "来自图片地址";
            await this.plugin.persist();
          };
          text.inputEl.addEventListener("keydown", (event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            void applyUrl();
          });
          text.inputEl.addEventListener("blur", () => {
            void applyUrl();
          });
        });
    }

    if (this.plugin.settings.wallpaperSource === "keyword") {
      new Setting(containerEl)
        .setName("关键词")
        .setDesc("例如 nature、space、ocean。输入后按回车，或点右侧按钮，背景会换成这个词下的一张图。")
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
            .setButtonText("换一张")
            .setTooltip("换一张同关键词的图片")
            .onClick(async () => {
              await this.refreshKeyword();
            }),
        )
        .addExtraButton((button) =>
          button
            .setIcon("refresh-cw")
            .setTooltip("换一张")
            .onClick(async () => {
              await this.refreshKeyword();
            }),
        );

      new Setting(containerEl)
        .setName("Unsplash Access Key")
        .setDesc("可选。在 unsplash.com/developers 创建应用后复制 Access Key。只存在本机插件设置里。")
        .addText((text) => {
          text.inputEl.type = "password";
          text
            .setPlaceholder("可选")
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
    }

    if (this.plugin.settings.wallpaperCredit) {
      containerEl.createEl("p", {
        cls: "rim-glass-settings-lead",
        text: this.plugin.settings.wallpaperCredit,
      });
    }

    this.addSlider(containerEl, "背景透明度", "背景图本身的可见程度。", "wallpaperOpacity", 0.15, 1, 0.01);
    this.addSlider(containerEl, "背景压暗", "在背景图上叠一层暗色，方便看字。", "wallpaperDim", 0, 0.8, 0.01);
    this.addSlider(containerEl, "笔记底色", "数值越低，笔记后面的背景图越明显。", "noteOpacity", 0.35, 1, 0.01);

    new Setting(containerEl)
      .setName("恢复默认")
      .setDesc("把玻璃和背景选项恢复成初始值。已保存的 Unsplash Access Key 会保留。")
      .addButton((button) =>
        button.setButtonText("恢复默认").onClick(async () => {
          const key = this.plugin.settings.unsplashKey;
          this.plugin.settings = { ...DEFAULT_SETTINGS, unsplashKey: key };
          await this.plugin.persist();
          this.display();
        }),
      );

    new Setting(containerEl)
      .setName("跟随系统辅助功能")
      .setDesc("系统打开“降低透明度”时，改用实色表面。")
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
    key: "refraction" | "bevel" | "blur" | "dispersion" | "tint" | "wallpaperOpacity" | "wallpaperDim" | "noteOpacity",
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
          .setDynamicTooltip()
          .onChange(async (value) => {
            this.plugin.settings[key] = value;
            await this.plugin.persist();
          }),
      );
  }

  private async refreshKeyword(): Promise<void> {
    const changed = await this.plugin.applyKeywordWallpaper();
    if (!changed) return;
    this.appliedKeyword = this.plugin.settings.wallpaperKeyword.trim();
    this.display();
  }

  private pickLocalImage(): void {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/jpeg,image/png,image/webp";
    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      if (!file) return;
      await this.plugin.saveLocalWallpaper(file);
      this.display();
    });
    input.click();
  }
}

function asSource(value: string): RimGlassSettings["wallpaperSource"] {
  if (value === "local" || value === "url" || value === "keyword") return value;
  return "none";
}
