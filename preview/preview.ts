import { GlassEngine } from "../src/glass/engine";
import { supportsBackdropRefraction } from "../src/glass/support";

const palette = document.querySelector<HTMLElement>("#palette");
const menu = document.querySelector<HTMLElement>("#menu");
const stage = document.querySelector<HTMLElement>("#stage");
const status = document.querySelector<HTMLElement>("#status");
const lensOn = document.querySelector<HTMLInputElement>("#lens-on");
const paletteOn = document.querySelector<HTMLInputElement>("#palette-on");
const menuOn = document.querySelector<HTMLInputElement>("#menu-on");
const refraction = document.querySelector<HTMLInputElement>("#refraction");
const blur = document.querySelector<HTMLInputElement>("#blur");

if (!palette || !menu || !stage || !status || !lensOn || !paletteOn || !menuOn || !refraction || !blur) {
  throw new Error("Preview markup is incomplete");
}

const paletteEl = palette;
const menuEl = menu;
const statusEl = status;
const lensToggle = lensOn;
const paletteToggle = paletteOn;
const menuToggle = menuOn;
const refractionInput = refraction;
const blurInput = blur;

stage.append(paletteEl, menuEl);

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

function sync(): void {
  const refract = lensToggle.checked && supportsBackdropRefraction();
  engine.setOptics(
    {
      refraction: Number(refractionInput.value),
      bevel: 18,
      blur: Number(blurInput.value),
      dispersion: 0.55,
      saturate: 1.25,
      tint: 0.42,
    },
    refract,
  );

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

for (const input of [lensToggle, paletteToggle, menuToggle, refractionInput, blurInput]) {
  input.addEventListener("input", sync);
}

sync();
