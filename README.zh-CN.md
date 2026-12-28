<div align="center">

# 🪟 Rim Glass

**把 Obsidian 变成一块玻璃。**

Mac 桌面端玻璃主题插件 —— 窗口背后铺上背景，
侧栏、笔记区、命令面板和菜单变成透出背景的玻璃，边缘带真实折射。

![version](https://img.shields.io/badge/version-0.1.14-blue)
![platform](https://img.shields.io/badge/platform-macOS-lightgrey)
![obsidian](https://img.shields.io/badge/Obsidian-%E2%89%A51.13.0-purple)
![license](https://img.shields.io/badge/license-MIT-green)

**简体中文** · [English](README.md)

![Rim Glass — 真折射玻璃](assets/showcase.jpg)

</div>

> 💡 笔记文字本身不加折射。滚动和输入时，字保持清楚 —— 玻璃是给眼睛的，不是给文字添乱的。

---

[0.1.14 更新日志](CHANGELOG.md)

## 💎 为什么是 Rim Glass？

大多数玻璃主题只是把面板背后的内容**模糊**掉。Rim Glass 把它**掰弯**。

- 🔭 **真·边缘折射** —— 面板像厚玻璃一样，背后的内容在边缘弯折，还带一道淡淡的彩虹边，而不是普通的毛玻璃
- 🪟 **一扇窗，不是一张壁纸** —— 输入关键词，从 Unsplash 实时取图。今天是海洋，今晚是星云；风景从不内置
- 🎨 **不绑主题** —— 叠在你现在的主题上就能用；面板尺寸现场测量，什么主题都适配
- 🌗 **浅色深色都行** —— 玻璃随外观自适应
- 📝 **文字保持清楚** —— 折射只发生在面板边缘，你的写作永远不被扭曲

![深色模式命令面板，樱花背景](assets/command-palette-dark-sakura.jpg)

*命令面板边缘：背后的文字被掰弯了，还拉出了一道彩虹边。*

---

## ✨ 玻璃放在哪里

| 位置 | 效果 |
| --- | --- |
| 🖼️ 整窗背景 | 输入关键词从 Unsplash 取图，也可以换成自己的图片 |
| 🗂️ 左右侧栏、功能栏、状态栏、标题栏 | 玻璃面板，边缘折射 |
| 📝 笔记区 | 半透明玻璃，背后的背景能透出来 |
| ⌘ 命令面板、快速切换、菜单、弹窗、提示 | 边缘折射、轻微色散、边缘高光 |

### 🌗 深色浅色，同一扇窗

同一张背景，两种心情，随时切换。玻璃会自己适应：浅色更清透，深色更深邃。

![深色浅色，同一扇窗](assets/light-dark.jpg)

### 🖼️ 换一张背景，换一种心情

背景不是内置的。输入一个关键词，Unsplash 就把风景取来——今天海洋，今晚星云——也可以用你自己图库里的照片。下面每张图，都是打一个词换来的。

> 🔑 关键词取图需要你自己的免费 [Unsplash Access Key](https://unsplash.com/developers)（申请只要一分钟）。没有 Key 时，关键词会改用内置示例图。粘贴图片地址或上传本地照片，则完全不需要 Key。

![任何你能说出名字的背景](assets/backdrops.jpg)

![四种心情，同一扇窗](assets/showcase-grid2.jpg)

*四种心情，同一扇窗——同一块玻璃，不同的光。*

插件不改窗口是否透明，也不安装原生模块。如果要透出桌面，请在外观设置里打开系统自带的半透明窗口。那一层是 macOS 磨砂，折射由本插件加在面板边缘。

---

## 🚀 安装

需要 **macOS**，以及桌面端 **1.13.0** 或更新版本。

1. 准备 `manifest.json`、`main.js` 和 `styles.css`。可以从源码构建，或使用对应版本的发行附件。
2. 把这三个文件放进库的插件目录：

```text
<vault>/.obsidian/plugins/rim-glass/
  manifest.json
  main.js
  styles.css
```

3. 打开 **设置 → 第三方插件**，启用 Rim Glass。
4. 重新加载。整窗应变成玻璃面板，背后能看到背景；命令面板边缘应能看到背后内容被掰弯。🔍

本插件目前不依赖特定主题。上架社区目录之前，需要先有公开的 GitHub 仓库，以及标签与 `manifest.json` 版本号一致的发行版。

---

## 🎛️ 设置

![玻璃设置](assets/settings-glass-promo.jpg)

![背景设置](assets/settings-backdrop-promo2.jpg)

- 🌐 语言：中文或 English
- 🌗 外观：深色、浅色，或跟随系统。浅色模式的玻璃更透，背景细节能透出来，折射带更宽，边缘高光也更亮。浅色透明度可以滑动调节，默认是清透值
- 🌗 常规 / 清透两种模式
- 🔭 折射强度、边缘宽度、模糊、色散、染色
- 🪟 是否处理悬浮层
- 🎨 是否给侧栏轻染色
- ♿ 是否跟随系统的「降低透明度」
- 🖼️ 背景图片：本地上传、图片地址，或 Unsplash 关键词。关键词输入后按回车取图，点「换一张」或旋转按钮会换成同一关键词下的另一张图
- ⌘ 命令面板里可以运行「换一张背景」
- 🌫️ 背景透明度、背景压暗、蒙版强度、笔记底色。背景图取回后会检测平均亮度，再垫一层反色半透明蒙版，方便看字。标题和侧栏文字有轻微阴影，正文不加
- ↩️ 恢复默认。语言、外观和已保存的 Unsplash Access Key 会保留

系统打开降低透明度时，表面回到实色。

---

## 🔒 网络和隐私

插件**不收集使用数据**，也没有账号系统。

只有在你选择背景图时才会联网：

- 🔑 填写了 Unsplash Access Key 并按关键词取图时，插件访问 `api.unsplash.com`，用来搜索图片并登记这次展示。Access Key 只存在本机的插件设置里，不会发到其他服务器。
- ⏳ Unsplash 免费档（Demo）每小时 50 次请求，超额后等下一小时自动恢复；申请 Production 档可提高额度。请求失败时会保留当前背景。
- 🚫 没有 Access Key 时，关键词改用内置示例图，不向 Unsplash 搜索。
- 🌐 示例图、你粘贴的图片地址，以及 Unsplash 返回的图片，会从对应的图片网站加载。

本地上传的图片保存在当前库的插件目录里。

---

## 🧭 做不到的事

- 🍎 不能把苹果系统的原生 Liquid Glass 控件嵌进窗口。
- 🖥️ 第一版只在 macOS 上启用。
- 📱 不处理手机版。

---

## 🛠️ 本地开发

```bash
npm install
npm run build
npm run preview
```

`npm run preview` 会打开同一套透镜的对照页。关掉折射后，只剩模糊，用来确认弯折来自折射而不是毛玻璃。

开发插件时：

```bash
npm run dev
```

把构建结果放到测试库的插件目录，不要在主力库里直接改正在使用的文件。

---

## 🙏 致谢

折射引擎为独立实现（圆角矩形距离场 → 位移图 → SVG `feDisplacementMap`）。开发期间，[Tahoe Glass](https://github.com/krishnanefx/obsidian-tahoe-glass) 与 [samasante/liquid-glass](https://github.com/samasante/liquid-glass) 证明了在 Obsidian 里做真折射可行，感谢这两个项目。背景图片来自 [Unsplash](https://unsplash.com)。

---

## ☕ 支持

如果 Rim Glass 让你的笔记变漂亮了，可以在[爱发电请我喝杯咖啡](https://afdian.com/a/rimglass)。金额随意，不用订阅，谢谢你。

---

<div align="center">

## 📄 许可

MIT

*Made with 🪟 on a Mac in Kunming*

</div>
