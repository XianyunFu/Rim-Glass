interface NavigatorBrand {
  brand: string;
}

interface NavigatorWithBrands extends Navigator {
  userAgentData?: { brands?: NavigatorBrand[] };
}

export function supportsBackdropRefraction(): boolean {
  const brands = (navigator as NavigatorWithBrands).userAgentData?.brands;
  if (brands?.some((brand) => /Chromium|Google Chrome|Microsoft Edge/i.test(brand.brand))) {
    return true;
  }
  return /Chrome|Chromium|Edg\//.test(navigator.userAgent);
}

export function prefersReducedTransparency(): boolean {
  return window.matchMedia("(prefers-reduced-transparency: reduce)").matches;
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
