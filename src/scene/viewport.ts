/**
 * Screen space taken by HUD bars, written by the HUD and read by the camera,
 * so the table always sits in the visible gap. Plain mutable values (no React
 * state) because the camera reads them every frame.
 */
export const viewport = {
  topPx: 0,
  dockPx: 0,
  menuDockPx: 0,
  /** Width covered by a side panel on the right (menus on wide screens). */
  sidePx: 0,
};
