/** Browser preview stand-in. The plugin itself imports Obsidian's real Platform and createEl. */
export const Platform = {
  isMacOS: true,
  isDesktopApp: true,
};

export function createEl<K extends keyof HTMLElementTagNameMap>(tag: K): HTMLElementTagNameMap[K] {
  return document.createElement(tag);
}
