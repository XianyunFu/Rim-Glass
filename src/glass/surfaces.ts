/**
 * Glass surfaces for the workspace theme.
 *
 * Chrome frames get refraction at the rim. The note stays inside a glass pane
 * so the wallpaper behind the window is visible, while the text itself is not
 * passed through the displacement filter.
 */
export const LENS_SELECTOR = [
  ".prompt",
  ".modal",
  ".menu",
  ".suggestion-container",
  ".notice",
  ".popover.hover-popover",
  ".workspace-ribbon",
  ".status-bar",
  ".titlebar",
  ".workspace-split.mod-left-split",
  ".workspace-split.mod-right-split",
  ".workspace-split.mod-root",
].join(", ");

export const CHROME_SELECTOR = [
  ".workspace-split.mod-left-split",
  ".workspace-split.mod-right-split",
  ".workspace-split.mod-root",
].join(", ");

export const PANEL_SELECTOR = [
  ".workspace-split.mod-left-split",
  ".workspace-split.mod-right-split",
  ".workspace-ribbon",
  ".status-bar",
].join(", ");
