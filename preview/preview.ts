import { GlassEngine } from "../src/glass/engine";
import { supportsBackdropRefraction } from "../src/glass/support";
import type { WallpaperPhoto } from "../src/wallpaper/catalog";
import { wallpaperFromFile, wallpaperFromKeyword, wallpaperFromUrl } from "./wallpaper";

const palette = document.querySelector<HTMLElement>("#palette");
const menu = document.querySelector<HTMLElement>("#menu");
const stage = document.querySelector<HTMLElement>("#stage");
const status = document.querySelector<HTMLElement>("#status");
const credit = document.querySelector<HTMLElement>("#credit");
const lensOn = document.querySelector<HTMLInputElement>("#lens-on");
const paletteOn = document.querySelector<HTMLInputElement>("#palette-on");
const menuOn = document.querySelector<HTMLInputElement>("#menu-on");
const refraction = document.querySelector<HTMLInputElement>("#refraction");
const blur = document.querySelector<HTMLInputElement>("#blur");
const tint = document.querySelector<HTMLInputElement>("#tint");
const noteOpacity = document.querySelector<HTMLInputElement>("#note-opacity");
const wallpaperFile = document.querySelector<HTMLInputElement>("#wallpaper-file");
const wallpaperUrl = document.querySelector<HTMLInputElement>("#wallpaper-url");
const wallpaperKeyword = document.querySelector<HTMLInputElement>("#wallpaper-keyword");
const wallpaperOpacity = document.querySelector<HTMLInputElement>("#wallpaper-opacity");
const wallpaperDim = document.querySelector<HTMLInputElement>("#wallpaper-dim");
const urlApply = document.querySelector<HTMLButtonElement>("#wallpaper-url-apply");
const keywordApply = document.querySelector<HTMLButtonElement>("#wallpaper-keyword-apply");
const wallpaperClear = document.querySelector<HTMLButtonElement>("#wallpaper-clear");

if (
  !palette || !menu || !stage || !status || !credit || !lensOn || !paletteOn || !menuOn ||
  !refraction || !blur || !tint || !noteOpacity || !wallpaperFile || !wallpaperUrl ||
  !wallpaperKeyword || !wallpaperOpacity || !wallpaperDim || !urlApply || !keywordApply || !wallpaperClear
) {
  throw new Error("Preview markup is incomplete");
}

const paletteEl = palette;
const menuEl = menu;
const stageEl = stage;
const statusEl = status;
const creditEl = credit;
const lensToggle = lensOn;
const paletteToggle = paletteOn;
const menuToggle = menuOn;
const refractionInput = refraction;
const blurInput = blur;
const tintInput = tint;
const noteOpacityInput = noteOpacity;
const fileInput = wallpaperFile;
const urlInput = wallpaperUrl;
const keywordInput = wallpaperKeyword;
const opacityInput = wallpaperOpacity;
const dimInput = wallpaperDim;

stageEl.append(paletteEl, menuEl);

const engine = new GlassEngine(
  document,
  {
    refraction: 32,
    bevel: 18,
    blur: 3,
    dispersion: 0.55,
    saturate: 1.25,
    tint: 0.42,
  },
  supportsBackdropRefraction(),
);

function paintWallpaper(photo: WallpaperPhoto | null): void {
  if (!photo) {
    stageEl.classList.remove("has-wallpaper");
    stageEl.style.removeProperty("--wallpaper-image");
    creditEl.textContent = "";
    return;
  }
  stageEl.classList.add("has-wallpaper");
  stageEl.style.setProperty("--wallpaper-image", `url("${photo.url}")`);
  creditEl.textContent = photo.source === "sample"
    ? `${photo.credit}。填入 Unsplash Access Key 后，关键词会改走实时搜索。`
    : photo.credit;
}

function sync(): void {
  const refract = lensToggle.checked && supportsBackdropRefraction();
  const tintValue = Number(tintInput.value) / 100;
  engine.setOptics(
    {
      refraction: Number(refractionInput.value),
      bevel: 18,
      blur: Number(blurInput.value),
      dispersion: 0.55,
      saturate: 1.25,
      tint: tintValue,
    },
    refract,
  );
  paletteEl.style.background = `rgb(16 20 28 / ${tintValue})`;
  stageEl.style.setProperty("--note-opacity", String(Number(noteOpacityInput.value) / 100));
  stageEl.style.setProperty("--wallpaper-opacity", String(Number(opacityInput.value) / 100));
  stageEl.style.setProperty("--wallpaper-dim", String(Number(dimInput.value) / 100));

  paletteEl.hidden = !paletteToggle.checked;
  menuEl.hidden = !menuToggle.checked;

  if (paletteToggle.checked) engine.attach(paletteEl);
  else engine.detach(paletteEl);
  if (menuToggle.checked) engine.attach(menuEl);
  else engine.detach(menuEl);

  const filter = getComputedStyle(paletteEl).backdropFilter;
  if (!supportsBackdropRefraction()) {
    statusEl.textContent = "当前浏览器不能折射背景，只能看到模糊。请用 Chromium 打开。";
  } else if (!lensToggle.checked) {
    statusEl.textContent = `毛玻璃对照：${filter}`;
  } else {
    statusEl.textContent = `液态折射：${filter}`;
  }
}

async function applyKeyword(): Promise<void> {
  try {
    paintWallpaper(await wallpaperFromKeyword(keywordInput.value));
  } catch (error) {
    creditEl.textContent = error instanceof Error ? error.message : "关键词取图失败";
  }
}

for (const input of [lensToggle, paletteToggle, menuToggle, refractionInput, blurInput, tintInput, noteOpacityInput, opacityInput, dimInput]) {
  input.addEventListener("input", sync);
}

fileInput.addEventListener("change", () => {
  void (async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    try {
      paintWallpaper(await wallpaperFromFile(file));
    } catch (error) {
      creditEl.textContent = error instanceof Error ? error.message : "图片读取失败";
    }
  })();
});

urlApply.addEventListener("click", () => {
  try {
    paintWallpaper(wallpaperFromUrl(urlInput.value));
  } catch (error) {
    creditEl.textContent = error instanceof Error ? error.message : "地址无效";
  }
});

keywordApply.addEventListener("click", () => {
  void applyKeyword();
});

wallpaperClear.addEventListener("click", () => paintWallpaper(null));

const params = new URLSearchParams(location.search);
const initialKeyword = params.get("keyword");
if (initialKeyword) {
  keywordInput.value = initialKeyword;
  void applyKeyword();
}

sync();
