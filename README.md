# Rim Glass

Rim Glass 是一款给 Mac 桌面端 Obsidian 用的开源插件。它让命令面板、菜单、弹窗这些悬浮层真正折射背后的内容，而不是只做一层毛玻璃。

笔记正文、编辑器和阅读视图不加折射。侧栏只做轻染色。这样长时间阅读时，字不会跟着玻璃一起晃。

## 玻璃放在哪里

| 位置 | 效果 |
| --- | --- |
| 命令面板、快速切换、建议列表 | 边缘折射、轻微色散、边缘高光 |
| 右键菜单、弹窗、提示、页面预览 | 同上 |
| 左右侧栏、功能栏、状态栏 | 只降低底色，不折射 |
| 笔记正文、编辑区 | 保持原样 |

插件不改 Obsidian 窗口是否透明，也不安装原生模块。如果要透出桌面，请在 Obsidian 的外观设置里打开系统自带的半透明窗口。那一层是 macOS 磨砂，折射由本插件加在悬浮层上。

## 安装

需要 macOS 和 Obsidian 桌面端 1.13.0 或更新版本。

1. 下载或构建本仓库，确认其中有 `manifest.json`、`main.js` 和 `styles.css`。
2. 把这三个文件放进仓库的插件目录：

```text
<vault>/.obsidian/plugins/rim-glass/
  manifest.json
  main.js
  styles.css
```

3. 打开 Obsidian → 设置 → 第三方插件，启用 Rim Glass。
4. 打开命令面板。面板边缘应能看到背后文字被掰弯。

也可以用 BRAT 从 GitHub 安装。本插件目前不依赖特定主题。

## 本地开发

```bash
npm install
npm run build
npm run preview
```

`npm run preview` 会打开同一套透镜的对照页，地址是本机的预览服务。关掉“液态折射”后，只剩模糊，用来确认弯折来自折射而不是毛玻璃。

开发插件时：

```bash
npm run dev
```

把仓库链到测试库的 `.obsidian/plugins/rim-glass`，不要在主力库里直接改插件。

## 设置

- 常规 / 清透
- 折射强度、边缘宽度、模糊、色散、染色
- 是否处理悬浮层
- 是否给侧栏轻染色
- 是否跟随系统的“降低透明度”
- 背景图片：本地上传、图片地址，或 Unsplash 关键词
- 背景透明度、背景压暗、笔记底色

系统打开降低透明度时，悬浮层回到实色。

按关键词向 Unsplash 取图时，插件会访问 `api.unsplash.com`。没有 Access Key 时，改用内置的示例图，不联网搜索。图片地址和示例图会从对应的图片网站加载。

## 做不到的事

- 不能把苹果系统的原生 Liquid Glass 控件嵌进 Obsidian。
- 第一版只在 macOS 上启用。
- 不处理手机版 Obsidian。

## 许可

MIT
