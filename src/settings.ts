import { App, PluginSettingTab, Setting } from "obsidian";
import type RimGlassPlugin from "./main";

export type GlassVariant = "regular" | "clear";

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
};

export class RimGlassSettingTab extends PluginSettingTab {
  plugin: RimGlassPlugin;

  constructor(app: App, plugin: RimGlassPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    containerEl.createEl("p", {
      cls: "rim-glass-settings-lead",
      text: "玻璃只放在悬浮层上：命令面板、菜单、建议列表、弹窗、提示和页面预览。侧栏只做轻染色。笔记正文不加折射，滚动和输入保持原样。",
    });

    if (!this.plugin.isMac) {
      containerEl.createEl("p", {
        cls: "rim-glass-settings-lead",
        text: "当前系统不是 macOS。这一版只在 Mac 桌面端启用效果。",
      });
    }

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
      .setDesc("命令面板、菜单、弹窗和提示。")
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.lenses).onChange(async (value) => {
          this.plugin.settings.lenses = value;
          await this.plugin.persist();
        }),
      );

    new Setting(containerEl)
      .setName("侧栏轻染色")
      .setDesc("左右侧栏、功能栏和状态栏只降低底色，不做折射。")
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.panels).onChange(async (value) => {
          this.plugin.settings.panels = value;
          await this.plugin.persist();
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
    key: "refraction" | "bevel" | "blur" | "dispersion" | "tint",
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
}
