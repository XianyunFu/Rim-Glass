/** Pixel math for a rounded-rectangle liquid-glass lens. */

export interface LensMap {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

const NEUTRAL = 128;

export function roundedRectSdf(
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): number {
  const halfW = width / 2;
  const halfH = height / 2;
  const r = Math.max(0, Math.min(radius, halfW, halfH));
  const px = Math.abs(x - halfW) - (halfW - r);
  const py = Math.abs(y - halfH) - (halfH - r);
  const ox = Math.max(px, 0);
  const oy = Math.max(py, 0);
  return Math.hypot(ox, oy) + Math.min(Math.max(px, py), 0) - r;
}

function outwardNormal(
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): { nx: number; ny: number } {
  const dx =
    roundedRectSdf(x + 1, y, width, height, radius) -
    roundedRectSdf(x - 1, y, width, height, radius);
  const dy =
    roundedRectSdf(x, y + 1, width, height, radius) -
    roundedRectSdf(x, y - 1, width, height, radius);
  const length = Math.hypot(dx, dy) || 1;
  return { nx: dx / length, ny: dy / length };
}

/**
 * Convex rim profile. 1 at the outer edge, 0 where the flat middle begins.
 * The square keeps the bend concentrated on the rim.
 */
export function rimStrength(inset: number, bevel: number): number {
  if (inset <= 0 || inset >= bevel || bevel <= 0) return 0;
  const t = 1 - inset / bevel;
  return t * t;
}

/**
 * Build an RGBA displacement map.
 * R and G store X/Y offsets. 128 means no shift.
 * Offsets point inward, so the rim samples the backdrop from inside the lens.
 * B stores rim height for the edge highlight.
 */
export function fillDisplacementMap(
  width: number,
  height: number,
  radius: number,
  bevel: number,
): LensMap {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  const data = new Uint8ClampedArray(w * h * 4);
  const rim = Math.max(1, Math.min(bevel, Math.min(w, h) / 2));

  // Outside the corner and bevel bands the entire interior is neutral.
  // Read the packed pixel in native byte order.
  const pixels = new Uint32Array(data.buffer);
  data.set([NEUTRAL, NEUTRAL, 0, 255]);
  pixels.fill(pixels[0]!);
  const band = Math.ceil(Math.max(radius, rim));

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (x === band && y >= band && y < h - band && band < w - band) {
        x = w - band;
      }
      const sx = x + 0.5;
      const sy = y + 0.5;
      const inset = -roundedRectSdf(sx, sy, w, h, radius);
      const i = (y * w + x) * 4;
      let red = NEUTRAL;
      let green = NEUTRAL;
      let blue = 0;

      if (inset > 0 && inset < rim) {
        const { nx, ny } = outwardNormal(sx, sy, w, h, radius);
        const strength = rimStrength(inset, rim);
        red = NEUTRAL - nx * strength * 127;
        green = NEUTRAL - ny * strength * 127;
        blue = Math.round(strength * 255);
      } else if (inset >= rim) {
        blue = 0;
      }

      data[i] = red;
      data[i + 1] = green;
      data[i + 2] = blue;
      data[i + 3] = 255;
    }
  }

  return { width: w, height: h, data };
}

export function mapToDataUrl(map: LensMap): string {
  const canvas = createEl("canvas");
  canvas.width = map.width;
  canvas.height = map.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is unavailable");
  const image = ctx.createImageData(map.width, map.height);
  image.data.set(map.data);
  ctx.putImageData(image, 0, 0);
  return canvas.toDataURL("image/png");
}

/** feDisplacementMap scale that yields about `pixels` of peak rim shift. */
export function displacementScale(pixels: number): number {
  return Math.max(0, pixels) * 2;
}
