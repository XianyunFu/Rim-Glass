<div align="center">

# 🪟 Rim Glass

**Turn Obsidian into a pane of glass.**

A glass theme plugin for Obsidian on macOS — a backdrop fills the window,
and sidebars, notes, the command palette and menus become glass panels
with real refraction along their edges.

![version](https://img.shields.io/badge/version-0.1.14-blue)
![platform](https://img.shields.io/badge/platform-macOS-lightgrey)
![obsidian](https://img.shields.io/badge/Obsidian-%E2%89%A51.13.0-purple)
![license](https://img.shields.io/badge/license-MIT-green)

[简体中文](README.zh-CN.md) · **English**

![Rim Glass — real edge refraction for Obsidian](assets/showcase.jpg)

</div>

> 💡 Note text itself is never refracted. While scrolling and typing, words stay crisp — the glass is for your eyes, not a distraction for your text.

---

[What changed in 0.1.14](CHANGELOG.md)

## 💎 Why Rim Glass?

Most glass themes blur what's behind a panel. Rim Glass **bends** it.

- 🔭 **Real edge refraction** — panels act like thick glass: content behind bends at the rim, with a faint rainbow fringe, instead of plain frosted blur
- 🪟 **A window, not a wallpaper** — type a keyword, get a fresh backdrop from Unsplash. Ocean today, nebula tonight; the scenery is never built in
- 🎨 **No theme required** — works on top of your current theme; panels are measured live, so any theme works
- 🌗 **Light and dark** — glass adapts to both appearances
- 📝 **Text stays crisp** — refraction lives on panel edges only; your writing is never distorted

![Command palette in dark mode, sakura backdrop](assets/command-palette-dark-sakura.jpg)

*The command palette's edge bends the text behind it — with a faint rainbow fringe.*

---

## ✨ Where the glass goes

| Surface | Effect |
| --- | --- |
| 🖼️ Window backdrop | Type a keyword to fetch from Unsplash, or use your own image |
| 🗂️ Sidebars, ribbon, status bar, title bar | Glass panels with edge refraction |
| 📝 Note area | Translucent glass; the backdrop shows through |
| ⌘ Command palette, quick switcher, menus, modals, tooltips | Edge refraction, subtle chromatic dispersion, edge highlights |

### 🌗 Light and dark, same window

One backdrop, two moods — switch anytime. The glass adapts: clearer in light mode, deeper in dark.

![Light and dark, same window](assets/light-dark.jpg)

### 🖼️ Change the backdrop, change the mood

Backdrops aren't built in. Type a keyword and Unsplash fetches the scenery — ocean today, nebula tonight — or bring your own photo from your library. Every shot below came from typing a different word.

> 🔑 Keyword search needs your own free [Unsplash Access Key](https://unsplash.com/developers) (takes a minute to apply). Without one, keywords fall back to built-in sample photos. Pasting an image URL or uploading a local photo needs no key at all.

![Any backdrop you can name](assets/backdrops.jpg)

![Four moods, one window](assets/showcase-grid2.jpg)

*Four moods, one window — same glass, different light.*

The plugin does not change window transparency and installs no native modules. To see your desktop through the window, enable macOS's built-in translucent window in Appearance settings. That layer is macOS frosted glass; this plugin adds refraction along panel edges.

---

## 🚀 Installation

Requires **macOS** and Obsidian desktop **1.13.0** or newer.

1. Prepare `manifest.json`, `main.js` and `styles.css` — build from source, or use the release assets for your version.
2. Put the three files in your vault's plugin folder:

```text
<vault>/.obsidian/plugins/rim-glass/
  manifest.json
  main.js
  styles.css
```

3. Open **Settings → Community plugins** and enable Rim Glass.
4. Reload. The whole window should become glass panels over the backdrop; the command palette's edge should visibly bend what's behind it. 🔍

The plugin does not depend on any particular theme. Before submitting to the community directory, it needs a public GitHub repository and a release whose tag matches the version in `manifest.json`.

---

## 🎛️ Settings

![Glass settings](assets/settings-glass-promo.jpg)

![Backdrop settings](assets/settings-backdrop-promo2.jpg)

- 🌐 Language: English or 中文
- 🌗 Appearance: dark, light, or follow the system. Light mode uses clearer glass so the backdrop shows through, with a wider rim refraction and a brighter edge highlight. Light transparency is a slider, and the default is the clear value
- 🌗 Regular / Crystal modes
- 🔭 Refraction strength, edge width, blur, dispersion, tint
- 🪟 Whether to process floating layers
- 🎨 Optional light tint for sidebars
- ♿ Follow the system's "Reduce transparency" setting
- 🖼️ Backdrop image: local upload, image URL, or Unsplash keyword. Press Enter after typing a keyword to fetch; "Next backdrop" or the rotate button swaps in another photo for the same keyword
- ⌘ Run "Next backdrop" from the command palette
- 🌫️ Backdrop opacity, backdrop dimming, mask strength, note background. After a photo loads, Rim Glass measures its average brightness and lays an inverse translucent mask so text stays readable. Title and sidebar text get a slight shadow; note body text does not
- ↩️ Reset to defaults. Language, appearance, and a saved Unsplash Access Key are kept

When the system enables Reduce Transparency, surfaces return to solid colours.

---

## 🔒 Network and privacy

The plugin **collects no usage data** and has no account system.

It only goes online when you choose a backdrop image:

- 🔑 With an Unsplash Access Key, keyword search talks to `api.unsplash.com` to find photos and register the view. The Access Key lives only in your local plugin settings and is never sent anywhere else.
- ⏳ Unsplash Demo (free) allows 50 requests per hour. If you go over, it resets automatically the next hour. Apply for Production to raise the limit. A failed request keeps the current backdrop.
- 🚫 Without an Access Key, keywords fall back to built-in sample images; nothing is searched on Unsplash.
- 🌐 Sample images, image URLs you paste, and photos returned by Unsplash load from their respective image hosts.

Locally uploaded images are stored in the plugin folder inside your vault.

---

## 🧭 What it can't do

- 🍎 It cannot embed Apple's native Liquid Glass controls into the window.
- 🖥️ The first version enables itself on macOS only.
- 📱 No mobile support.

---

## 🛠️ Local development

```bash
npm install
npm run build
npm run preview
```

`npm run preview` opens a comparison page using the same lens. Turn refraction off and only blur remains — proof the bending comes from refraction, not frosted glass.

While developing the plugin:

```bash
npm run dev
```

Put build output in a test vault's plugin folder; don't edit the files your main vault is actively using.

---

## 🙏 Credits

The refraction engine is an original implementation (rounded-rectangle distance field → displacement map → SVG `feDisplacementMap`). During development, [Tahoe Glass](https://github.com/krishnanefx/obsidian-tahoe-glass) and [samasante/liquid-glass](https://github.com/samasante/liquid-glass) showed that real refraction in Obsidian is feasible — thanks to both projects. Backdrop photos come from [Unsplash](https://unsplash.com).

---

## ☕ Support

If Rim Glass made your notes prettier, you can [buy me a coffee on Afdian](https://afdian.com/a/rimglass). Any amount, no subscription — thank you.

---

<div align="center">

## 📄 License

MIT

*Made with 🪟 on a Mac in Kunming*

</div>
