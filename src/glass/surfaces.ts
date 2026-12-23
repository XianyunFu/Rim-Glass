/**
 * Where the glass goes.
 *
 * Refraction is limited to floating chrome. These surfaces sit above the note,
 * so a bent rim is visible, and they are small enough to stay cheap.
 * The scrolling note, sidebars, and status bar are intentionally absent.
 */
export const LENS_SELECTOR = [
  ".prompt",
  ".modal",
  ".menu",
  ".suggestion-container",
  ".notice",
  ".popover.hover-popover",
].join(", ");

export const PANEL_SELECTOR = [
  ".workspace-split.mod-left-split",
  ".workspace-split.mod-right-split",
  ".workspace-split.mod-horizontal.mod-left-split",
  ".workspace-ribbon",
  ".status-bar",
].join(", ");
