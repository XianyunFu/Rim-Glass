import { Platform } from "obsidian";

export function supportsBackdropRefraction(): boolean {
  // Obsidian's Mac desktop app is Chromium, which can apply SVG displacement in backdrop-filter.
  return Platform.isMacOS && Platform.isDesktopApp;
}

export function prefersReducedTransparency(): boolean {
  return window.matchMedia("(prefers-reduced-transparency: reduce)").matches;
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
