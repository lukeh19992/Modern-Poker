import * as THREE from 'three';
import { create } from 'zustand';
import { ICON_ART, SUIT_ART, SUIT_COLOR, type Shape } from '../art/paths';
import { RANK_LABEL, rankOf, suitNameOf } from '../engine/cards';

const W = 256;
const H = 366;
const DISPLAY_FONT = '"Lilita One", "Arial Black", Impact, sans-serif';

/** Bumps when web fonts finish loading so card textures re-render with the right font. */
export const useFontVersion = create<{ v: number }>(() => ({ v: 0 }));

let fontsHooked = false;
export function watchFonts(): void {
  if (fontsHooked || typeof document === 'undefined' || !document.fonts) return;
  fontsHooked = true;
  document.fonts
    .load(`64px ${DISPLAY_FONT}`)
    .catch(() => undefined)
    .then(() => document.fonts.ready)
    .then(() => {
      for (const t of cache.values()) t.dispose();
      cache.clear();
      if (backTex) {
        backTex.dispose();
        backTex = null;
      }
      useFontVersion.setState((s) => ({ v: s.v + 1 }));
    })
    .catch(() => undefined);
}

export function drawShapes(g: CanvasRenderingContext2D, shapes: Shape[], x: number, y: number, size: number): void {
  g.save();
  g.translate(x, y);
  g.scale(size / 100, size / 100);
  for (const s of shapes) {
    const p = new Path2D(s.d);
    g.globalAlpha = s.opacity ?? 1;
    if (s.fill) {
      g.fillStyle = s.fill;
      g.fill(p);
    }
    if (s.stroke) {
      g.strokeStyle = s.stroke;
      g.lineWidth = s.width ?? 4;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.stroke(p);
    }
  }
  g.restore();
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function canvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  return [c, c.getContext('2d')!];
}

function finish(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

const cache = new Map<number, THREE.CanvasTexture>();
let backTex: THREE.CanvasTexture | null = null;

export function cardTexture(card: number): THREE.CanvasTexture {
  let t = cache.get(card);
  if (t) return t;
  const [c, g] = canvas();
  const suit = suitNameOf(card);
  const color = SUIT_COLOR[suit];
  const rank = RANK_LABEL[rankOf(card)];

  roundRect(g, 3, 3, W - 6, H - 6, 26);
  g.fillStyle = '#fffaf0';
  g.fill();
  g.lineWidth = 5;
  g.strokeStyle = '#d8c7a6';
  g.stroke();

  g.fillStyle = color;
  g.textBaseline = 'alphabetic';
  g.font = `${rank === '10' ? 70 : 82}px ${DISPLAY_FONT}`;
  g.textAlign = 'left';
  g.fillText(rank, 20, 84);
  drawShapes(g, SUIT_ART[suit], 22, 96, 50);

  drawShapes(g, SUIT_ART[suit], W / 2 - 74, H / 2 - 40, 148);

  g.save();
  g.translate(W, H);
  g.rotate(Math.PI);
  g.font = `${rank === '10' ? 56 : 64}px ${DISPLAY_FONT}`;
  g.fillText(rank, 22, 70);
  g.restore();

  t = finish(c);
  cache.set(card, t);
  return t;
}

export function backTexture(): THREE.CanvasTexture {
  if (backTex) return backTex;
  const [c, g] = canvas();
  roundRect(g, 3, 3, W - 6, H - 6, 26);
  g.fillStyle = '#2d5bd0';
  g.fill();
  g.lineWidth = 5;
  g.strokeStyle = '#1b3d99';
  g.stroke();
  g.save();
  roundRect(g, 18, 18, W - 36, H - 36, 18);
  g.clip();
  g.strokeStyle = 'rgba(255,255,255,0.14)';
  g.lineWidth = 6;
  for (let i = -H; i < W + H; i += 30) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i + H, H);
    g.stroke();
    g.beginPath();
    g.moveTo(i + H, 0);
    g.lineTo(i, H);
    g.stroke();
  }
  g.restore();
  roundRect(g, 18, 18, W - 36, H - 36, 18);
  g.lineWidth = 7;
  g.strokeStyle = '#f5c542';
  g.stroke();
  drawShapes(g, ICON_ART.coin, W / 2 - 62, H / 2 - 62, 124);
  backTex = finish(c);
  return backTex;
}

/** The dealer button texture. */
let dealerTex: THREE.CanvasTexture | null = null;
export function dealerTexture(): THREE.CanvasTexture {
  if (dealerTex) return dealerTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(64, 64, 62, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#1f2937';
  g.font = `bold 78px ${DISPLAY_FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('D', 64, 70);
  dealerTex = new THREE.CanvasTexture(c);
  dealerTex.colorSpace = THREE.SRGBColorSpace;
  return dealerTex;
}
