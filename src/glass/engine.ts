import {
  displacementScale,
  fillDisplacementMap,
  mapToDataUrl,
} from "./displacement";

const SVG_NS = "http://www.w3.org/2000/svg";
const MAX_LENSES = 24;

export interface GlassOptics {
  refraction: number;
  bevel: number;
  blur: number;
  dispersion: number;
  saturate: number;
  tint: number;
}

interface LensRecord {
  id: string;
  filter: SVGFilterElement;
  image: SVGFEImageElement;
  maps: SVGFEDisplacementMapElement[];
  observer: ResizeObserver;
  resizeTimer: number;
  key: string;
}

const RESIZE_DEBOUNCE_MS = 100;

let lensSerial = 0;

export class GlassEngine {
  private readonly doc: Document;
  private readonly svg: SVGSVGElement;
  private readonly defs: SVGDefsElement;
  private readonly lenses = new Map<HTMLElement, LensRecord>();
  private readonly cache = new Map<string, string>();
  private optics: GlassOptics;
  private refract: boolean;

  constructor(doc: Document, optics: GlassOptics, refract: boolean) {
    this.doc = doc;
    this.optics = optics;
    this.refract = refract;
    this.svg = doc.createElementNS(SVG_NS, "svg");
    this.svg.setAttribute("class", "rim-glass-defs");
    this.svg.setAttribute("aria-hidden", "true");
    this.svg.setAttribute("width", "0");
    this.svg.setAttribute("height", "0");
    this.defs = doc.createElementNS(SVG_NS, "defs");
    this.svg.appendChild(this.defs);
    doc.body.appendChild(this.svg);
  }

  setOptics(optics: GlassOptics, refract: boolean): void {
    this.optics = optics;
    this.refract = refract;
    for (const [el, record] of this.lenses) {
      record.key = "";
      this.refresh(el);
    }
  }

  sync(found: Set<HTMLElement>): void {
    // Removed popups are no longer discoverable by querying the document.
    for (const el of this.lenses.keys()) {
      if (!found.has(el)) this.detach(el);
    }
    this.doc.querySelectorAll<HTMLElement>(".rim-glass-frost").forEach((el) => {
      if (!found.has(el)) this.detach(el);
    });
    for (const el of found) this.attach(el);
  }

  attach(el: HTMLElement): void {
    if (this.lenses.has(el)) {
      this.refresh(el);
      return;
    }
    if (this.lenses.size >= MAX_LENSES) {
      el.classList.add("rim-glass-frost");
      return;
    }

    const id = `rim-glass-lens-${++lensSerial}`;
    const filter = this.doc.createElementNS(SVG_NS, "filter");
    filter.setAttribute("id", id);
    filter.setAttribute("x", "-8%");
    filter.setAttribute("y", "-8%");
    filter.setAttribute("width", "116%");
    filter.setAttribute("height", "116%");
    filter.setAttribute("color-interpolation-filters", "sRGB");

    const image = this.doc.createElementNS(SVG_NS, "feImage");
    image.setAttribute("result", "map");
    image.setAttribute("preserveAspectRatio", "none");
    image.setAttribute("x", "0");
    image.setAttribute("y", "0");
    image.setAttribute("width", "100%");
    image.setAttribute("height", "100%");

    const soft = this.doc.createElementNS(SVG_NS, "feGaussianBlur");
    soft.setAttribute("in", "SourceGraphic");
    soft.setAttribute("stdDeviation", "0.45");
    soft.setAttribute("result", "soft");

    const maps = [0, 1, 2].map((index) => {
      const node = this.doc.createElementNS(SVG_NS, "feDisplacementMap");
      node.setAttribute("in", "soft");
      node.setAttribute("in2", "map");
      node.setAttribute("xChannelSelector", "R");
      node.setAttribute("yChannelSelector", "G");
      node.setAttribute("result", `shift${index}`);
      return node;
    });

    const channels = [
      ["shift0", "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0", "red"],
      ["shift1", "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0", "green"],
      ["shift2", "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0", "blue"],
    ] as const;

    filter.append(image, soft, ...maps);
    for (const [input, values, result] of channels) {
      const matrix = this.doc.createElementNS(SVG_NS, "feColorMatrix");
      matrix.setAttribute("in", input);
      matrix.setAttribute("type", "matrix");
      matrix.setAttribute("values", values);
      matrix.setAttribute("result", result);
      filter.appendChild(matrix);
    }

    const rg = this.doc.createElementNS(SVG_NS, "feComposite");
    rg.setAttribute("in", "red");
    rg.setAttribute("in2", "green");
    rg.setAttribute("operator", "arithmetic");
    rg.setAttribute("k2", "1");
    rg.setAttribute("k3", "1");
    rg.setAttribute("result", "rg");

    const rgb = this.doc.createElementNS(SVG_NS, "feComposite");
    rgb.setAttribute("in", "rg");
    rgb.setAttribute("in2", "blue");
    rgb.setAttribute("operator", "arithmetic");
    rgb.setAttribute("k2", "1");
    rgb.setAttribute("k3", "1");

    filter.append(rg, rgb);
    this.defs.appendChild(filter);

    const observer = new ResizeObserver(() => this.scheduleRefresh(el));
    observer.observe(el);

    this.lenses.set(el, { id, filter, image, maps, observer, resizeTimer: 0, key: "" });
    el.classList.remove("rim-glass-frost");
    el.classList.add("rim-glass-lens");
    el.dataset.rimGlass = id;
    this.refresh(el);
  }

  detach(el: HTMLElement): void {
    const record = this.lenses.get(el);
    el.classList.remove("rim-glass-lens", "rim-glass-frost");
    el.style.removeProperty("--rim-glass-filter");
    delete el.dataset.rimGlass;
    if (!record) return;
    record.observer.disconnect();
    this.doc.defaultView?.clearTimeout(record.resizeTimer);
    record.filter.remove();
    this.lenses.delete(el);
  }

  destroy(): void {
    for (const el of [...this.lenses.keys()]) this.detach(el);
    this.doc.querySelectorAll(".rim-glass-frost").forEach((node) => {
      node.classList.remove("rim-glass-frost");
    });
    this.svg.remove();
    this.cache.clear();
  }

  private scheduleRefresh(el: HTMLElement): void {
    const record = this.lenses.get(el);
    if (!record) return;
    const win = this.doc.defaultView ?? window;
    win.clearTimeout(record.resizeTimer);
    record.resizeTimer = win.setTimeout(() => {
      record.resizeTimer = 0;
      this.refresh(el);
    }, RESIZE_DEBOUNCE_MS);
  }

  private refresh(el: HTMLElement): void {
    const record = this.lenses.get(el);
    if (!record) return;

    const rect = el.getBoundingClientRect();
    const width = Math.round(rect.width);
    const height = Math.round(rect.height);
    if (width < 8 || height < 8) return;

    const radius = readRadius(el, width, height);
    const bevel = Math.max(6, Math.min(this.optics.bevel, Math.min(width, height) / 2));
    const key = `${width}x${height}x${radius.toFixed(1)}x${bevel.toFixed(1)}`;

    if (record.key === key) return;
    let url = this.cache.get(key);
    if (!url) {
      url = mapToDataUrl(fillDisplacementMap(width, height, radius, bevel));
      if (this.cache.size >= MAX_LENSES) {
        const oldest = this.cache.keys().next().value;
        if (oldest !== undefined) this.cache.delete(oldest);
      }
      this.cache.set(key, url);
    }
    record.image.setAttribute("href", url);
    record.key = key;

    const base = displacementScale(this.optics.refraction);
    const spread = this.optics.dispersion * 0.18;
    const scales = [base * (1 + spread), base, base * (1 - spread)];
    record.maps.forEach((node, index) => {
      node.setAttribute("scale", String(scales[index] ?? base));
    });

    const blur = Math.max(0, this.optics.blur);
    const saturate = this.optics.saturate;
    const filter = this.refract
      ? `url(#${record.id}) blur(${blur}px) saturate(${saturate})`
      : `blur(${Math.max(blur, 16)}px) saturate(${saturate})`;
    el.style.setProperty("--rim-glass-filter", filter);
    el.style.setProperty("--rim-glass-tint", String(this.optics.tint));
  }
}

function readRadius(el: HTMLElement, width: number, height: number): number {
  const raw = getComputedStyle(el).borderTopLeftRadius;
  const parsed = Number.parseFloat(raw);
  if (!Number.isFinite(parsed)) return 12;
  return Math.max(0, Math.min(parsed, width / 2, height / 2));
}
